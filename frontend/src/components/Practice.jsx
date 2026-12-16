import { useRef, useState } from "react";
import {
  FiArrowRight,
  FiBarChart2,
  FiBookOpen,
  FiBox,
  FiCheck,
  FiCheckCircle,
  FiCommand,
  FiCornerUpLeft,
  FiCornerUpRight,
  FiCrosshair,
  FiGrid,
  FiMoon,
  FiRefreshCw,
  FiRotateCcw,
  FiRotateCw,
  FiSettings,
  FiShuffle,
  FiSun,
  FiTarget
} from "react-icons/fi";
import { NavLink } from "react-router-dom";
import { useCubeStore } from "../store/cubeStore";
import { FACE_TO_HEX } from "../utils/cubeColors";
import { drills, getProgress, isSolved } from "../utils/practice";
import CubeViewer from "./CubeViewer";
import CubeNet from "./CubeNet";
import "./practice.css";

const faces = { U: "Up", R: "Right", F: "Front", D: "Down", L: "Left", B: "Back" };
const turns = [
  { suffix: "", name: "Clockwise", icon: FiRotateCw },
  { suffix: "'", name: "Prime", icon: FiRotateCcw },
  { suffix: "2", name: "Double", icon: FiRefreshCw }
];

function Tool({ icon: Icon, label, ...props }) {
  return (
    <button title={label} aria-label={label} {...props}>
      <Icon />
    </button>
  );
}

function PracticeHeader({ onTutorial, onStatistics, onSettings }) {
  const { isDarkMode, toggleDarkMode } = useCubeStore();
  return (
    <header className="practice-header">
      <div className="practice-width">
        <NavLink to="/" className="practice-logo">
          <svg viewBox="0 0 36 38" width="34" height="36" aria-hidden="true">
            <path fill="#ffb31a" d="M18 1 34 10 18 19 2 10Z" />
            <path fill="#345eef" d="M1 12 17 21 17 37 1 28Z" />
            <path fill="#fa5749" d="M35 12 19 21 19 37 35 28Z" />
          </svg>
          Cubey
        </NavLink>
        <nav aria-label="Cube tools">
          <NavLink to="/" end>
            Practice
          </NavLink>
          <NavLink to="/part-1/live">Live tutor</NavLink>
          <NavLink to="/part-1/multiplayer">Multiplayer</NavLink>
          <NavLink to="/part-2">2×2 lab</NavLink>
        </nav>
        <div className="practice-tools">
          <button onClick={onTutorial} title="Tutorial" aria-label="Tutorial">
            <FiBookOpen />
            <span>Tutorial</span>
          </button>
          <Tool icon={FiBarChart2} label="Statistics" onClick={onStatistics} />
          <Tool icon={FiSettings} label="Settings" onClick={onSettings} />
          <Tool
            icon={isDarkMode ? FiSun : FiMoon}
            label={isDarkMode ? "Light mode" : "Dark mode"}
            onClick={toggleDarkMode}
          />
        </div>
      </div>
    </header>
  );
}

function Stage({ activeMove, onUndo, onRedo }) {
  const { cubeState, moveHistory, redoStack } = useCubeStore();
  const [net, setNet] = useState(false);
  const [flatOnly, setFlatOnly] = useState(false);
  const [view, setView] = useState(0);
  const solved = isSolved(cubeState);
  const flat = net || flatOnly;
  return (
    <section className="practice-stage" aria-label="Cube viewer">
      <div className="practice-scene">
        <div className="stage-top">
          <span className={solved ? "is-solved" : ""} role="status">
            {solved ? <FiCheckCircle /> : <FiBox />}
            {solved ? "Solved" : "In progress"}
          </span>
          {!flatOnly && (
            <div>
              <Tool
                label="3D view"
                icon={FiBox}
                aria-pressed={!net}
                onClick={() => setNet(false)}
              />
              <Tool
                label="Flat view"
                icon={FiGrid}
                aria-pressed={net}
                onClick={() => setNet(true)}
              />
            </div>
          )}
        </div>
        <div className="stage-content">
          {flat ? (
            <CubeNet cubeState={cubeState} />
          ) : (
            <CubeViewer
              cubeState={cubeState}
              activeMove={activeMove}
              resetView={view}
              onUnavailable={() => setFlatOnly(true)}
            />
          )}
        </div>
        <div className="stage-bottom">
          <span>
            {flat
              ? "All six faces · center letters mark each side"
              : "Drag to rotate · pinch or scroll to zoom"}
          </span>
          {!flat && (
            <Tool label="Recenter view" icon={FiCrosshair} onClick={() => setView(view + 1)} />
          )}
        </div>
      </div>
      <div className="move-strip">
        <strong>
          {moveHistory.length} {moveHistory.length === 1 ? "move" : "moves"}
        </strong>
        <div aria-live="polite" aria-label="Recent moves">
          {moveHistory
            .slice(-12)
            .reverse()
            .map(({ move, timestamp }, index) => (
              <kbd key={timestamp + "-" + index}>{move}</kbd>
            ))}
          {!moveHistory.length && <span>Turn a face to begin</span>}
        </div>
        <Tool label="Undo" icon={FiCornerUpLeft} onClick={onUndo} disabled={!moveHistory.length} />
        <Tool label="Redo" icon={FiCornerUpRight} onClick={onRedo} disabled={!redoStack.length} />
      </div>
    </section>
  );
}

function Controls({ onMove, next, drill, progress, solved, onUndo }) {
  const [modifier, setModifier] = useState("");
  return (
    <section className="practice-panel controls">
      <h2>Turn a face</h2>
      {drill && (
        <div className="mobile-step">
          <strong>
            {solved
              ? "Drill solved!"
              : progress.undo
                ? "Off sequence"
                : drill.name + " · " + (progress.step + 1) + " of " + drill.moves.length}
          </strong>
          {!solved &&
            (progress.undo ? (
              <button aria-label="Undo last turn" onClick={onUndo}>
                Undo <FiCornerUpLeft />
              </button>
            ) : (
              next && (
                <button aria-label={"Apply " + next} onClick={() => onMove(next)}>
                  Play {next} <FiArrowRight />
                </button>
              )
            ))}
        </div>
      )}
      <div className="turn-direction" role="group" aria-label="Turn direction">
        {turns.map(({ suffix, icon: Icon, name }) => (
          <button
            key={suffix}
            aria-pressed={modifier === suffix}
            data-next={!!next && next.slice(1) === suffix && modifier !== suffix}
            onClick={() => setModifier(suffix)}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      <div className="face-pad">
        {Object.entries(faces).map(([face, name]) => {
          const move = face + modifier;
          return (
            <button key={face} onClick={() => onMove(move)} data-next={next === move}>
              <i style={{ backgroundColor: FACE_TO_HEX[face] }} />
              <strong>{move}</strong>
              <span>{name}</span>
            </button>
          );
        })}
      </div>
      <p className="practice-key">
        <FiCommand /> Shift + face for prime · 2 then face for double
      </p>
    </section>
  );
}

function DrillPanel({ drill, onDrill, solved, progress, onMove, onUndo }) {
  const [choice, setChoice] = useState(() => Math.max(0, drills.indexOf(drill)));
  const selected = drills[choice];
  const active = selected === drill;
  const { step, undo, next } = progress;
  const description = next?.endsWith("'")
    ? "counterclockwise"
    : next?.endsWith("2")
      ? "180°"
      : "clockwise";
  return (
    <section className="practice-panel drills">
      <h2>
        <FiTarget />
        Guided drills
      </h2>
      <select
        aria-label="Choose a drill"
        value={choice}
        onChange={(event) => setChoice(Number(event.target.value))}
      >
        {drills.map(({ name, moves }, i) => (
          <option value={i} key={name}>
            {name} · {moves.length} moves
          </option>
        ))}
      </select>
      <div className="drill-sequence">
        {selected.moves.map((move, index) => (
          <kbd
            key={index}
            className={
              active && (solved || index < step)
                ? "complete"
                : active && index === step
                  ? "current"
                  : ""
            }
          >
            {move}
          </kbd>
        ))}
      </div>
      <p role="status">
        {!active
          ? "Start with a prepared cube and follow the turns to solve it."
          : solved
            ? "Solved! Try it again or choose another drill."
            : undo
              ? "Off sequence. Undo " +
                undo +
                (undo === 1 ? " move" : " moves") +
                " to get back on track."
              : next
                ? "Turn the " + faces[next[0]].toLowerCase() + " face " + description + "."
                : "Restart to load the starting position."}
      </p>
      <div className="drill-actions">
        {active && !solved && (undo > 0 || next) ? (
          <>
            <button onClick={undo ? onUndo : () => onMove(next)}>
              {undo ? (
                <>
                  Undo move <FiCornerUpLeft />
                </>
              ) : (
                <>
                  Play {next} <FiArrowRight />
                </>
              )}
            </button>
            <Tool label="Restart drill" icon={FiRefreshCw} onClick={() => onDrill(selected)} />
          </>
        ) : (
          <button onClick={() => onDrill(selected)}>
            {active ? "Repeat drill" : "Start drill"}
            {active && solved ? <FiCheck /> : <FiArrowRight />}
          </button>
        )}
      </div>
    </section>
  );
}

export default function Practice({ drill, onDrill, onScramble, onReset, onMove, ...props }) {
  const { cubeState, moveHistory } = useCubeStore();
  const layout = useRef(null);
  function startDrill(selected) {
    onDrill(selected);
    if (window.matchMedia("(max-width: 760px)").matches) {
      layout.current?.scrollIntoView({ block: "start" });
    }
  }
  const progress = drill ? getProgress(drill, moveHistory) : {};
  const solved = isSolved(cubeState);
  return (
    <div className="practice">
      <PracticeHeader {...props} />
      <main className="practice-width" data-practice-keys>
        <div className="practice-heading">
          <h1>3×3 practice</h1>
          <div>
            <button onClick={onReset} aria-label="Reset cube" title="Reset cube">
              <FiRefreshCw />
              <span>Reset</span>
            </button>
            <button onClick={onScramble}>
              <FiShuffle /> Scramble
            </button>
          </div>
        </div>
        <div className="practice-layout" ref={layout}>
          <Stage {...props} />
          <div className="practice-side">
            <Controls
              onMove={onMove}
              drill={drill}
              progress={progress}
              solved={solved}
              onUndo={props.onUndo}
              next={!solved && !progress.undo && progress.next}
            />
            <DrillPanel
              drill={drill}
              onDrill={startDrill}
              progress={progress}
              solved={solved}
              onMove={onMove}
              onUndo={props.onUndo}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
