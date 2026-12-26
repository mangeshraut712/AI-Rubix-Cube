import { Suspense, lazy, startTransition, useCallback, useEffect, useRef, useState } from "react";
import { Toaster, toast } from "react-hot-toast";
import {
  FiActivity,
  FiArrowRight,
  FiBarChart2,
  FiCamera,
  FiCommand,
  FiDownload,
  FiHelpCircle,
  FiMessageSquare,
  FiMic,
  FiMoon,
  FiPlay,
  FiRefreshCw,
  FiSettings,
  FiSun,
  FiZap
} from "react-icons/fi";
import { NavLink, useLoaderData, useNavigate } from "react-router-dom";

import {
  BrandWordmark,
  ClockMarker,
  DetailMetric,
  QuickActionButton
} from "./components/AppShellPrimitives.jsx";
import Practice from "./components/Practice.jsx";
import { prepareDrill } from "./utils/practice";
import CubeViewer from "./components/CubeViewer.jsx";
import { SCRAMBLE_MOVES, SESSION_PROMPTS, VOICE_MOVE_COMMANDS } from "./content/appContent.js";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useVoiceCommands } from "./hooks/useVoiceCommands";
import { useCubeStore } from "./store/cubeStore";
import { createSolvedCubeState } from "./utils/cubeColors";
import { applyMoveToState, applyScrambleToState } from "./utils/cubeLogic";
import { FALLBACK_RUNTIME_INFO } from "./utils/runtimeApi.js";
import { syncDocumentTheme } from "./utils/theme.js";

const LiveSession = lazy(() => import("./components/LiveSession.jsx"));
const MultiplayerLobby = lazy(() => import("./components/MultiplayerLobby.jsx"));
const Settings = lazy(() => import("./components/Settings.jsx"));
const Statistics = lazy(() => import("./components/Statistics.jsx"));
const StatusBar = lazy(() => import("./components/StatusBar.jsx"));
const Tutorial = lazy(() => import("./components/Tutorial.jsx"));
const TutorOverlay = lazy(() => import("./components/TutorOverlay.jsx"));

// Match UserTextMessageSchema in backend/src/server.js.
const MAX_USER_TEXT_CHARS = 1200;

function normalizeTranscriptText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDuration(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = Math.floor(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function PanelFallback({
  eyebrow = "Loading",
  title = "Preparing the workspace surface.",
  className = "surface-panel p-5"
}) {
  return (
    <div className={className}>
      <div className="surface-kicker">{eyebrow}</div>
      <div className="mt-2 text-sm text-slate-500 dark:text-slate-400">{title}</div>
      <div className="mt-4 space-y-3">
        <div className="h-11 rounded-2xl bg-slate-200/80 dark:bg-white/10" />
        <div className="h-11 rounded-2xl bg-slate-200/60 dark:bg-white/5" />
        <div className="h-11 rounded-2xl bg-slate-200/40 dark:bg-white/5" />
      </div>
    </div>
  );
}

function ModalFallback() {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/30 px-4 backdrop-blur-md">
      <PanelFallback
        eyebrow="Loading panel"
        title="Preparing the next workspace surface."
        className="surface-panel w-full max-w-lg p-6"
      />
    </div>
  );
}

function AppNavigation() {
  const items = [
    { to: "/", label: "Practice", end: true },
    { to: "/part-1/live", label: "Live tutor" },
    { to: "/part-1/multiplayer", label: "Multiplayer" }
  ];

  return (
    <nav className="flex flex-wrap gap-2">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `surface-chip ${isActive ? "border-[color:rgba(66,133,244,0.28)] text-slate-950 dark:text-white" : ""}`
          }
        >
          {item.label}
        </NavLink>
      ))}
      <NavLink
        to="/part-2"
        className={({ isActive }) =>
          `surface-chip ${isActive ? "border-[color:rgba(66,133,244,0.28)] text-slate-950 dark:text-white" : ""}`
        }
      >
        2×2 lab
      </NavLink>
    </nav>
  );
}

export default function App({ routeView = "home" }) {
  const sessionRef = useRef(null);
  const navigate = useNavigate();
  const runtimeInfo = useLoaderData() ?? FALLBACK_RUNTIME_INFO;
  const isLocalEnvironment =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const {
    cubeState,
    moveHistory,
    sessionActive: storeSessionActive,
    isDarkMode,
    settings,
    setCubeState,
    applyMove,
    loadCubeState,
    undoMove,
    redoMove,
    resetCube,
    setSessionActive,
    setActiveMove,
    setHintText,
    setLatestInstruction,
    toggleDarkMode,
    recordSessionComplete
  } = useCubeStore();

  const coachAvailable = runtimeInfo.connectionState === "online" && runtimeInfo.live.enabled;
  const showLiveWorkspace = routeView === "live" || storeSessionActive;
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [micLevel, setMicLevel] = useState(0);
  const [isTutorSpeaking, setIsTutorSpeaking] = useState(false);
  const [latestInstruction, setLatestInstructionLocal] = useState("");
  const [transcript, setTranscript] = useState([]);
  const [hintText, setHintTextLocal] = useState("");
  const [challengeMode, setChallengeMode] = useState(false);
  const [challengeMessage, setChallengeMessage] = useState("");
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [errorText, setErrorText] = useState("");
  const [startTimestamp, setStartTimestamp] = useState(null);
  const [isThinking, setIsThinking] = useState(false);
  const [autoSolving, setAutoSolving] = useState(false);
  const [sessionMoveHistory, setSessionMoveHistory] = useState([]);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showStatistics, setShowStatistics] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showMultiplayer, setShowMultiplayer] = useState(false);
  const [activeMove, setActiveMoveLocal] = useState("");
  const [drill, setDrill] = useState(null);
  const [promptInput, setPromptInput] = useState("");

  const moveQueueRef = useRef([]);
  const moveAnimTimerRef = useRef(null);

  const syncSessionCubeState = useCallback(
    (nextState, reason) => {
      if (!storeSessionActive) {
        return;
      }

      sessionRef.current?.syncCubeState?.(nextState, reason);
    },
    [storeSessionActive]
  );

  useEffect(() => {
    setShowMultiplayer(routeView === "multiplayer");
  }, [routeView]);

  useEffect(() => {
    syncDocumentTheme(isDarkMode ? "dark" : "light", settings.highContrast);
  }, [isDarkMode, settings.highContrast]);

  useEffect(
    () => () => {
      if (moveAnimTimerRef.current) {
        clearTimeout(moveAnimTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    if (!storeSessionActive || !startTimestamp) {
      return undefined;
    }

    const interval = window.setInterval(() => {
      setTimerSeconds(Math.floor((Date.now() - startTimestamp) / 1000));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [storeSessionActive, startTimestamp]);

  const triggerHapticFeedback = useCallback(
    (duration = 50) => {
      if (
        !settings.hapticsEnabled ||
        typeof window === "undefined" ||
        typeof navigator.vibrate !== "function"
      ) {
        return;
      }
      navigator.vibrate(duration);
    },
    [settings.hapticsEnabled]
  );

  const handleMove = useCallback(
    (move) => {
      if (!move || autoSolving) {
        return;
      }

      try {
        const nextState = applyMoveToState(cubeState, move);
        setActiveMoveLocal(move);
        setActiveMove(move);
        applyMove(move, "user", cubeState);
        setCubeState(nextState);
        setSessionMoveHistory((prev) => [
          ...prev,
          { move, source: "user", ts: new Date().toISOString() }
        ]);
        sessionRef.current?.reportMoveApplied?.(move);

        if (moveAnimTimerRef.current) {
          clearTimeout(moveAnimTimerRef.current);
        }
        moveAnimTimerRef.current = window.setTimeout(() => {
          moveAnimTimerRef.current = null;
          setActiveMoveLocal("");
        }, settings.animationSpeed || 420);

        triggerHapticFeedback();
      } catch (_error) {
        toast.error("Invalid move");
      }
    },
    [
      applyMove,
      autoSolving,
      cubeState,
      setActiveMove,
      setCubeState,
      settings.animationSpeed,
      triggerHapticFeedback
    ]
  );

  const handleUndo = useCallback(() => {
    const move = undoMove();
    if (move?.stateBefore) {
      setActiveMoveLocal("");
      setCubeState(move.stateBefore);
      syncSessionCubeState(move.stateBefore, "undo");
      if (showLiveWorkspace) toast.success("Undo");
    }
  }, [setCubeState, syncSessionCubeState, undoMove, showLiveWorkspace]);

  const handleRedo = useCallback(() => {
    const move = redoMove();
    if (move) {
      setActiveMoveLocal("");
      const nextState = applyMoveToState(move.stateBefore ?? cubeState, move.move);
      setCubeState(nextState);
      syncSessionCubeState(nextState, "redo");
      if (showLiveWorkspace) toast.success("Redo");
    }
  }, [cubeState, redoMove, setCubeState, syncSessionCubeState, showLiveWorkspace]);

  const loadPractice = useCallback(
    (nextDrill) => {
      setActiveMoveLocal("");
      setDrill(nextDrill);
      loadCubeState(prepareDrill(nextDrill));
      setSessionMoveHistory([]);
    },
    [loadCubeState]
  );

  const handleScramble = useCallback(() => {
    setActiveMoveLocal("");
    setDrill(null);
    const scramble = Array.from(
      { length: 20 },
      () => SCRAMBLE_MOVES[Math.floor(Math.random() * SCRAMBLE_MOVES.length)]
    );
    const currentState = applyScrambleToState(createSolvedCubeState(), scramble);
    loadCubeState(currentState);
    setSessionMoveHistory([]);
    syncSessionCubeState(currentState, "scramble");
    if (showLiveWorkspace) toast.success("Cube scrambled!");
  }, [loadCubeState, syncSessionCubeState, showLiveWorkspace]);

  const handleReset = useCallback(() => {
    setActiveMoveLocal("");
    setDrill(null);
    resetCube();
    setSessionMoveHistory([]);
    syncSessionCubeState(createSolvedCubeState(), "reset");
    if (showLiveWorkspace) toast.success("Cube reset");
  }, [resetCube, syncSessionCubeState, showLiveWorkspace]);

  useKeyboardShortcuts({
    onMove: handleMove,
    onScramble: handleScramble,
    onReset: handleReset,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onHint: () => sessionRef.current?.requestHint?.(),
    onToggleChallenge: toggleChallengeMode,
    onToggleDarkMode: toggleDarkMode,
    onToggleSettings: () => setShowSettings(true),
    onStartSession: () => !storeSessionActive && startSession(),
    onEndSession: () => storeSessionActive && endSession()
  });

  useVoiceCommands({
    onCommand: (command) => {
      if (command === "RESET") {
        handleReset();
      } else if (command === "SCRAMBLE") {
        handleScramble();
      } else if (command === "UNDO") {
        handleUndo();
      } else if (command === "REDO") {
        handleRedo();
      } else if (command === "HINT") {
        sessionRef.current?.requestHint?.();
      } else if (VOICE_MOVE_COMMANDS.has(command)) {
        handleMove(command);
      }
    },
    enabled: settings.voiceEnabled !== false && storeSessionActive
  });

  function resetSessionUiState() {
    setConnectionStatus("connecting");
    setActiveMoveLocal("");
    setMicLevel(0);
    setIsTutorSpeaking(false);
    setIsThinking(false);
    setLatestInstructionLocal("Cubey is mapping the cube and preparing the first instruction.");
    setLatestInstruction("Cubey is mapping the cube and preparing the first instruction.");
    setTranscript([]);
    setHintTextLocal("");
    setHintText("");
    setChallengeMode(false);
    setChallengeMessage("");
    setTimerSeconds(0);
    setErrorText("");
    setPromptInput("");
    setStartTimestamp(Date.now());
    setAutoSolving(false);
    setSessionMoveHistory([]);
    moveQueueRef.current = [];

    if (moveAnimTimerRef.current) {
      clearTimeout(moveAnimTimerRef.current);
      moveAnimTimerRef.current = null;
    }
  }

  function startSession() {
    if (!coachAvailable) {
      navigate("/part-1/live");
      return;
    }
    setDrill(null);
    resetSessionUiState();
    setSessionActive(true);
    navigate("/part-1/live");
  }

  async function endSession() {
    const sessionDuration = startTimestamp ? Math.floor((Date.now() - startTimestamp) / 1000) : 0;
    const completedMoveCount = sessionMoveHistory.length || moveHistory.length;

    await sessionRef.current?.endSession?.();
    setSessionActive(false);
    setConnectionStatus("disconnected");
    setIsTutorSpeaking(false);
    setPromptInput("");

    if (sessionDuration > 0) {
      recordSessionComplete(sessionDuration, completedMoveCount);
    }

    navigate("/");
    toast.success("Session ended");
  }

  async function retrySessionConnection() {
    setErrorText("");
    setConnectionStatus("connecting");
    await sessionRef.current?.retryConnection?.();
  }

  function handleTranscriptEntry(entry) {
    if (!entry?.text) {
      return;
    }

    startTransition(() => {
      setTranscript((prev) => {
        const last = prev[prev.length - 1];
        const isDuplicateCubeyLine =
          entry.speaker === "cubey" &&
          last?.speaker === "cubey" &&
          normalizeTranscriptText(last.text) === normalizeTranscriptText(entry.text);

        if (isDuplicateCubeyLine) {
          return prev;
        }
        return [...prev, entry];
      });

      if (entry.speaker === "cubey") {
        setLatestInstructionLocal(entry.text);
        setLatestInstruction(entry.text);
      }
    });
  }

  function enqueueMove(move) {
    if (!move) {
      return;
    }
    moveQueueRef.current.push(move);
    drainMoveQueue();
  }

  function drainMoveQueue() {
    if (moveAnimTimerRef.current || moveQueueRef.current.length === 0) {
      return;
    }

    const next = moveQueueRef.current.shift();
    setActiveMoveLocal(next);
    setActiveMove(next);

    moveAnimTimerRef.current = window.setTimeout(() => {
      moveAnimTimerRef.current = null;
      if (moveQueueRef.current.length > 0) {
        drainMoveQueue();
      } else {
        setActiveMoveLocal("");
      }
    }, settings.animationSpeed || 420);
  }

  function handleAutoSolve() {
    setAutoSolving(true);
    sessionRef.current?.autoSolve?.();
  }

  function downloadSessionRecord() {
    const exportMoveHistory = sessionMoveHistory.length ? sessionMoveHistory : moveHistory;
    const payload = {
      name: "Gemini Rubik's Tutor Session",
      generatedAt: new Date().toISOString(),
      durationSeconds: timerSeconds,
      moveHistory: exportMoveHistory,
      challengeMode,
      transcript
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `rubiks-session-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    anchor.click();
    URL.revokeObjectURL(url);

    toast.success("Session record downloaded");
  }

  function toggleChallengeMode() {
    const next = !challengeMode;
    setChallengeMode(next);
    sessionRef.current?.setChallengeMode?.(next);
    toast(next ? "Challenge mode enabled" : "Challenge mode disabled");
  }

  const trimmedPrompt = promptInput.trim();
  const promptTooLong = Array.from(trimmedPrompt).length > MAX_USER_TEXT_CHARS;

  function handlePromptSubmit(event) {
    event.preventDefault();
    if (trimmedPrompt && !promptTooLong && sessionRef.current?.sendUserText(trimmedPrompt)) {
      setPromptInput("");
    }
  }

  function handleCloseMultiplayer() {
    setShowMultiplayer(false);
    if (routeView === "multiplayer") {
      navigate(storeSessionActive ? "/part-1/live" : "/");
    }
  }

  const moveCount = sessionMoveHistory.length || moveHistory.length;
  const sessionReady = connectionStatus === "connected" || connectionStatus === "demo_mode";
  const connectionLabel =
    connectionStatus === "demo_mode"
      ? "Demo live"
      : connectionStatus === "connected"
        ? "Connected"
        : connectionStatus === "connecting"
          ? "Connecting"
          : "Offline";
  const runtimeStatusLabel =
    runtimeInfo.connectionState === "online"
      ? runtimeInfo.live.enabled
        ? "API online"
        : "API limited"
      : "API offline";
  const runtimeStatusTone =
    runtimeInfo.connectionState === "online"
      ? "border-[color:rgba(52,168,83,0.22)] bg-[rgba(52,168,83,0.12)] text-[#166534] dark:text-green-200"
      : "border-[color:rgba(234,67,53,0.22)] bg-[rgba(234,67,53,0.12)] text-[#b42318] dark:text-red-200";
  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            borderRadius: "20px",
            padding: "14px 18px",
            background: "rgba(255,255,255,0.9)",
            color: "#0f172a",
            border: "1px solid rgba(15,23,42,0.08)",
            boxShadow: "0 18px 40px rgba(15,23,42,0.14)"
          }
        }}
      />

      <Suspense fallback={<ModalFallback />}>
        {showTutorial ? (
          <Tutorial
            onClose={() => setShowTutorial(false)}
            onComplete={() => setShowTutorial(false)}
          />
        ) : null}
        {showStatistics ? <Statistics onClose={() => setShowStatistics(false)} /> : null}
        {showSettings ? <Settings onClose={() => setShowSettings(false)} /> : null}
        {showMultiplayer ? <MultiplayerLobby onClose={handleCloseMultiplayer} /> : null}
      </Suspense>

      {!showLiveWorkspace ? (
        <Practice
          activeMove={activeMove}
          onMove={handleMove}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onReset={handleReset}
          onScramble={handleScramble}
          drill={drill}
          onDrill={loadPractice}
          onTutorial={() => setShowTutorial(true)}
          onStatistics={() => setShowStatistics(true)}
          onSettings={() => setShowSettings(true)}
        />
      ) : (
        <main className="min-h-screen px-4 pb-10 pt-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1500px] space-y-6">
            <header className="surface-panel flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between lg:px-6">
              <div className="space-y-2">
                <div className="surface-kicker">Live session</div>
                <div className="flex flex-wrap items-end gap-3">
                  <h1 className="text-3xl font-semibold tracking-[-0.06em] text-slate-950 dark:text-white sm:text-4xl">
                    <BrandWordmark className="mr-2" />
                    coaching stage
                  </h1>
                  <div className="surface-chip">
                    <span className="h-2 w-2 rounded-full bg-[#4285F4]" />
                    {connectionLabel}
                  </div>
                </div>
                <p className="max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {coachAvailable || storeSessionActive
                    ? "Live coaching uses your camera and microphone."
                    : "Live coaching is unavailable. Open Practice for offline turns and guided drills, or retry the connection."}
                </p>
                <AppNavigation />
              </div>

              <div className="flex flex-wrap gap-2">
                <span className={`surface-chip ${runtimeStatusTone}`}>{runtimeStatusLabel}</span>
                {!storeSessionActive ? (
                  <button type="button" onClick={startSession} className="surface-button-primary">
                    <FiPlay className="h-4 w-4" />
                    {coachAvailable ? "Start session" : "Retry connection"}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setShowTutorial(true)}
                  className="surface-chip"
                >
                  <FiHelpCircle className="h-4 w-4" />
                  Tutorial
                </button>
                <button
                  type="button"
                  onClick={() => setShowStatistics(true)}
                  className="surface-chip"
                >
                  <FiBarChart2 className="h-4 w-4" />
                  Statistics
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="surface-chip"
                >
                  <FiSettings className="h-4 w-4" />
                  Settings
                </button>
                <button type="button" onClick={toggleDarkMode} className="surface-chip">
                  {isDarkMode ? <FiSun className="h-4 w-4" /> : <FiMoon className="h-4 w-4" />}
                  {isDarkMode ? "Light" : "Dark"}
                </button>
              </div>
            </header>

            <details className="px-4 text-sm text-slate-600 dark:text-slate-300">
              <summary className="cursor-pointer">Connection details</summary>
              <p className="mt-2">
                {runtimeInfo.live?.model || "Model unavailable"} · {runtimeInfo.routes?.length || 0}{" "}
                known routes · {runtimeInfo.websocket?.tutorPath || "/ws"} ·{" "}
                {runtimeInfo.websocket?.multiplayerPath || "/multiplayer"}
              </p>
            </details>
            {challengeMessage ? (
              <div className="surface-panel border-[color:rgba(52,168,83,0.24)] bg-[rgba(236,249,240,0.82)] px-5 py-4 text-sm text-[#1f6e35] dark:bg-[rgba(22,101,52,0.2)] dark:text-green-200">
                {challengeMessage}
              </div>
            ) : null}

            {errorText ? (
              <div className="surface-panel border-[color:rgba(234,67,53,0.24)] bg-[rgba(255,241,240,0.82)] px-5 py-4 text-sm text-[#8a2c21] dark:bg-[rgba(127,29,29,0.28)] dark:text-red-200">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>{errorText}</span>
                  {isLocalEnvironment ? (
                    <button type="button" onClick={retrySessionConnection} className="surface-chip">
                      <FiRefreshCw className="h-4 w-4" />
                      Retry backend
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            <section className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_400px]">
              <div className="space-y-6">
                <section className="surface-panel overflow-hidden p-4 sm:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="surface-kicker">Primary stage</div>
                      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.05em] text-slate-950 dark:text-white">
                        Follow the next turn.
                      </h2>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <div className="surface-chip">
                        <ClockMarker />
                        {formatDuration(timerSeconds)}
                      </div>
                      <div className="surface-chip">
                        <FiCommand className="h-4 w-4" />
                        {moveCount} moves
                      </div>
                      <div className="surface-chip">
                        <FiMic className="h-4 w-4" />
                        Mic {Math.round(Math.min(100, micLevel * 250))}%
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_290px]">
                    <div className="surface-panel surface-panel--muted relative min-h-[620px] overflow-hidden p-3">
                      <div className="absolute inset-x-0 top-0 h-48 bg-[radial-gradient(circle_at_top,rgba(66,133,244,0.22),transparent_60%)]" />
                      <div className="absolute bottom-[-80px] right-[-40px] h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(251,188,5,0.18),transparent_65%)] blur-2xl" />

                      <div className="relative z-10 h-full">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="surface-chip">
                            <span className="h-2 w-2 rounded-full bg-[#34A853]" />
                            3×3 cube
                          </div>
                          <div className="surface-chip">
                            <FiCamera className="h-4 w-4 text-[#4285F4]" />
                            Camera
                          </div>
                        </div>

                        <div className="h-[540px] overflow-hidden rounded-[32px] border border-white/70 bg-[radial-gradient(circle_at_top,rgba(66,133,244,0.12),transparent_52%),linear-gradient(180deg,rgba(255,255,255,0.96),rgba(243,247,255,0.92))] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-white/10 dark:bg-[radial-gradient(circle_at_top,rgba(66,133,244,0.16),transparent_46%),linear-gradient(180deg,rgba(15,23,42,0.88),rgba(2,6,23,0.96))]">
                          <CubeViewer cubeState={cubeState} activeMove={activeMove} />
                        </div>

                        <div className="pointer-events-none absolute right-4 top-16 h-[190px] w-[290px] max-w-[46%] rounded-[28px] border border-white/70 bg-[rgba(255,255,255,0.64)] p-2 shadow-[0_18px_40px_rgba(15,23,42,0.14)] backdrop-blur-2xl dark:border-white/10 dark:bg-[rgba(2,6,23,0.64)]">
                          <div className="pointer-events-auto h-full overflow-hidden rounded-[22px] border border-white/80 bg-white/30 dark:border-white/10 dark:bg-black/20">
                            <Suspense
                              fallback={
                                <PanelFallback
                                  eyebrow="Live session"
                                  title="Loading camera, mic, and tutor transport."
                                  className="flex h-full flex-col justify-center p-4"
                                />
                              }
                            >
                              <LiveSession
                                ref={sessionRef}
                                active={storeSessionActive}
                                onStatusChange={setConnectionStatus}
                                onMicLevel={setMicLevel}
                                onTutorSpeakingChange={setIsTutorSpeaking}
                                onTranscriptEntry={handleTranscriptEntry}
                                onInstruction={enqueueMove}
                                onCubeState={setCubeState}
                                onMoveHistory={setSessionMoveHistory}
                                onHint={(hint) => {
                                  setHintTextLocal(hint);
                                  setHintText(hint);
                                }}
                                onThinkingChange={setIsThinking}
                                onChallengeUpdate={(payload) => {
                                  setChallengeMessage(payload.message || "");
                                  if (payload.enabled) {
                                    setAutoSolving(false);
                                    setSessionMoveHistory([]);
                                    moveQueueRef.current = [];
                                  }
                                }}
                                onError={setErrorText}
                                onSolveComplete={() => setAutoSolving(false)}
                              />
                            </Suspense>
                          </div>
                        </div>
                      </div>
                    </div>

                    <aside className="space-y-4">
                      <DetailMetric
                        eyebrow="Current instruction"
                        label="Cubey says"
                        value={latestInstruction || "Show the cube to begin."}
                      />
                      <QuickActionButton
                        icon={FiHelpCircle}
                        label="Request a hint"
                        description="Ask for the next helpful move without leaving the flow."
                        onClick={() => sessionRef.current?.requestHint?.()}
                        tone="yellow"
                      />
                      <QuickActionButton
                        icon={FiActivity}
                        label={challengeMode ? "Challenge mode enabled" : "Challenge mode"}
                        description="Turn practice into a race against the tutor."
                        onClick={toggleChallengeMode}
                        tone={challengeMode ? "green" : "default"}
                      />
                      <QuickActionButton
                        icon={FiZap}
                        label="Solve preview"
                        description="See the tutor's predicted solution path before committing."
                        onClick={() => sessionRef.current?.solvePreview?.()}
                        tone="blue"
                      />
                      <QuickActionButton
                        icon={FiArrowRight}
                        label={autoSolving ? "Auto-solving…" : "Auto solve"}
                        description="Let Cubey take the current state to solved automatically."
                        onClick={handleAutoSolve}
                        tone="green"
                        disabled={autoSolving}
                      />
                      <QuickActionButton
                        icon={FiRefreshCw}
                        label="Scramble cube"
                        description="Start from a new mix of 20 turns."
                        onClick={handleScramble}
                      />
                      <QuickActionButton
                        icon={FiCommand}
                        label="Undo last move"
                        description="Keep the conversation going without losing your place."
                        onClick={handleUndo}
                        tone="default"
                      />
                    </aside>
                  </div>
                </section>

                <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
                  <div className="surface-panel px-5 py-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="surface-kicker">Command composer</div>
                        <h2 className="mt-2 text-2xl font-semibold tracking-[-0.05em] text-slate-950 dark:text-white">
                          Ask Cubey
                        </h2>
                      </div>
                      <div className="surface-chip">
                        <FiMessageSquare className="h-4 w-4 text-[#4285F4]" />
                        Text + voice together
                      </div>
                    </div>

                    <form onSubmit={handlePromptSubmit} className="mt-5 space-y-4">
                      <div className="search-composer">
                        <FiMessageSquare className="h-5 w-5 text-slate-400" />
                        <input
                          type="text"
                          value={promptInput}
                          aria-invalid={promptTooLong}
                          aria-describedby={promptTooLong ? "prompt-limit" : undefined}
                          onChange={(event) => setPromptInput(event.target.value)}
                          disabled={!sessionReady}
                          placeholder={
                            sessionReady
                              ? "Ask Cubey to explain the current state, speed up the algorithm, or coach your next move."
                              : "Wait for the connection, then talk or type to Cubey."
                          }
                          className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed dark:text-white dark:placeholder:text-slate-500"
                        />
                        <button
                          type="submit"
                          className="surface-button-primary"
                          disabled={!sessionReady || promptTooLong}
                        >
                          Send
                          <FiArrowRight className="h-4 w-4" />
                        </button>
                      </div>

                      {promptTooLong && (
                        <p id="prompt-limit" role="alert" className="text-sm text-rose-700">
                          Shorten your question to {MAX_USER_TEXT_CHARS} characters or fewer.
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {SESSION_PROMPTS.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => sessionRef.current?.sendUserText(prompt)}
                            disabled={!sessionReady}
                            className="surface-chip disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </form>
                  </div>

                  <Suspense
                    fallback={
                      <PanelFallback
                        eyebrow="System strip"
                        title="Loading connection and audio diagnostics."
                        className="surface-panel surface-panel--muted px-4 py-4"
                      />
                    }
                  >
                    <StatusBar
                      connectionStatus={connectionStatus}
                      micLevel={micLevel}
                      timerSeconds={timerSeconds}
                      moveCount={moveCount}
                      isTutorSpeaking={isTutorSpeaking}
                      isThinking={isThinking}
                    />
                  </Suspense>
                </section>
              </div>

              <Suspense
                fallback={
                  <PanelFallback
                    eyebrow="Tutor memory"
                    title="Loading transcript and answer memory."
                    className="surface-panel h-full min-h-[720px] p-5"
                  />
                }
              >
                <TutorOverlay
                  latestInstruction={latestInstruction}
                  hintText={hintText}
                  transcript={transcript}
                  connectionStatus={connectionStatus}
                  errorText={errorText}
                  isLocalEnvironment={isLocalEnvironment}
                />
              </Suspense>
            </section>

            <footer className="surface-panel flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={downloadSessionRecord}
                  className="surface-button-secondary"
                >
                  <FiDownload className="h-4 w-4" />
                  Download session JSON
                </button>
                <button type="button" onClick={handleReset} className="surface-button-secondary">
                  <FiRefreshCw className="h-4 w-4" />
                  Reset cube
                </button>
                <button type="button" onClick={handleRedo} className="surface-button-secondary">
                  <FiArrowRight className="h-4 w-4" />
                  Redo move
                </button>
              </div>

              <button type="button" onClick={endSession} className="surface-button-danger">
                End live session
              </button>
            </footer>
          </div>
        </main>
      )}
    </>
  );
}
