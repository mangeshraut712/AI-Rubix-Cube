/**
 * Comprehensive keyboard shortcuts hook
 * 2026: Modern keyboard handling with better accessibility
 */
import { useEffect, useCallback, useRef } from "react";
import { useCubeStore } from "../store/cubeStore";
import { FACE_ORDER } from "../utils/cubeColors";

const MOVE_KEYS = {
  u: "U",
  "Shift+u": "U'",
  r: "R",
  "Shift+r": "R'",
  f: "F",
  "Shift+f": "F'",
  d: "D",
  "Shift+d": "D'",
  l: "L",
  "Shift+l": "L'",
  b: "B",
  "Shift+b": "B'"
};

export function useKeyboardShortcuts({
  onMove,
  onScramble,
  onSolve,
  onReset,
  onUndo,
  onRedo,
  onHint,
  onToggleChallenge,
  onToggleDarkMode,
  onToggleSettings,
  onStartSession,
  onEndSession
}) {
  const store = useCubeStore();
  const pendingDoubleRef = useRef(false);

  // Invalidate synchronously, even if several store updates precede the next render.
  useEffect(() => {
    return useCubeStore.subscribe((next, previous) => {
      if (!pendingDoubleRef.current) return;

      // A reset can replace history without changing stickers. Conversely a session
      // can send new stickers without changing history, or echo faces in any order.
      if (
        next.moveHistory !== previous.moveHistory ||
        next.redoStack !== previous.redoStack ||
        (next.cubeState !== previous.cubeState &&
          FACE_ORDER.some(
            (face) => JSON.stringify(next.cubeState[face]) !== JSON.stringify(previous.cubeState[face])
          ))
      ) {
        pendingDoubleRef.current = false;
      }
    });
  }, []);

  const handleKeyDown = useCallback(
    (event) => {
      const tag = event.target?.tagName;
      // Keep face keys working after a click on the practice pad. Space and Enter
      // still activate the focused button, and dialogs always own their keyboard.
      const padShortcut =
        tag === "BUTTON" &&
        event.target.closest("[data-practice-keys]") &&
        (/^[udlrfb2]$/i.test(event.key) ||
          ((event.ctrlKey || event.metaKey) && /^[zy]$/i.test(event.key)));
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (tag === "BUTTON" && !padShortcut) ||
        tag === "A" ||
        event.target?.isContentEditable ||
        (typeof document !== "undefined" && document.querySelector("[role='dialog']"))
      ) {
        pendingDoubleRef.current = false;
        return;
      }

      const key = event.key.toLowerCase();
      const modifier = event.shiftKey ? "Shift+" : "";
      const combo = modifier + key;
      // Ctrl/Cmd/Alt + a face letter is a browser shortcut (reload, find, ...), not a cube move.
      const hasCommandModifier = event.ctrlKey || event.metaKey || event.altKey;

      if (event.key === "2" && !event.ctrlKey && !event.metaKey && !event.altKey) {
        pendingDoubleRef.current = true;
        event.preventDefault();
        return;
      }

      if (pendingDoubleRef.current && !hasCommandModifier && /^[udlrfb]$/.test(key) && onMove) {
        pendingDoubleRef.current = false;
        event.preventDefault();
        onMove(`${key.toUpperCase()}2`);
        return;
      }

      pendingDoubleRef.current = false;

      // Theme toggle must not steal the D' cube move.
      if (key === "t" && event.shiftKey && !event.ctrlKey && !event.metaKey && onToggleDarkMode) {
        event.preventDefault();
        onToggleDarkMode();
        return;
      }

      // Cube moves
      if (MOVE_KEYS[combo] && !hasCommandModifier && onMove) {
        event.preventDefault();
        onMove(MOVE_KEYS[combo]);
        return;
      }

      // Handle other shortcuts
      switch (key) {
        // Session control
        case " ":
          event.preventDefault();
          if (store.sessionActive) {
            onEndSession?.();
          } else {
            onStartSession?.();
          }
          break;

        // Scramble and solve
        case "s":
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            if (event.shiftKey) {
              onScramble?.();
            } else {
              onSolve?.();
            }
          }
          break;

        // Reset
        case "escape":
          if (!store.sessionActive) {
            event.preventDefault();
            onReset?.();
          }
          break;

        // Undo/Redo
        case "z":
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            if (event.shiftKey) {
              onRedo?.();
            } else {
              onUndo?.();
            }
          }
          break;

        case "y":
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            onRedo?.();
          }
          break;

        // Hint
        case "h":
          if (!event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            onHint?.();
          }
          break;

        // Challenge mode
        case "c":
          if (event.shiftKey && !hasCommandModifier) {
            event.preventDefault();
            onToggleChallenge?.();
          }
          break;

        // Settings
        case ",":
          if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            onToggleSettings?.();
          }
          break;

        // Help
        case "?":
          event.preventDefault();
          // Could open help modal
          break;

        // Camera angles
        case "arrowup":
          if (event.shiftKey) {
            event.preventDefault();
            // Rotate camera up
          }
          break;

        case "arrowdown":
          if (event.shiftKey) {
            event.preventDefault();
            // Rotate camera down
          }
          break;

        case "arrowleft":
          if (event.shiftKey) {
            event.preventDefault();
            // Rotate camera left
          }
          break;

        case "arrowright":
          if (event.shiftKey) {
            event.preventDefault();
            // Rotate camera right
          }
          break;

        default:
          break;
      }
    },
    [
      onMove,
      onScramble,
      onSolve,
      onReset,
      onUndo,
      onRedo,
      onHint,
      onToggleChallenge,
      onToggleDarkMode,
      onToggleSettings,
      onStartSession,
      onEndSession,
      store.sessionActive
    ]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  return {
    shortcuts: {
      moves: MOVE_KEYS,
      session: {
        Space: "Start/End session",
        Esc: "Reset cube"
      },
      edit: {
        "Ctrl+Z": "Undo",
        "Ctrl+Shift+Z": "Redo",
        "Ctrl+Y": "Redo"
      },
      features: {
        "Shift+C": "Toggle challenge mode",
        "Shift+T": "Toggle theme",
        H: "Request hint",
        "Ctrl+,": "Settings"
      }
    }
  };
}

export default useKeyboardShortcuts;
