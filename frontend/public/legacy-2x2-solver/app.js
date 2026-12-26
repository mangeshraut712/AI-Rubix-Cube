// ===== CLASSIC 2x2 APPLICATION - 2026 REFRESH =====
// Shared cube-core powers scramble generation, validation, rendering, and solving.

let cubeEngine;
const {
  SOLVED_STATE,
  applyMove: applyCubeMove,
  generateScramble,
  isSolved,
  resetState,
  validateState
} = window.CubeCore2x2;

let state = SOLVED_STATE;
let speed = 300;
let scrambleHistory = [];
let currentSolution = [];
let resetGeneration = 0;
let busy = false;
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const THEME_STORAGE_KEY = "cubey-theme";
const THEME_COLORS = {
  light: "#f8fafc",
  dark: "#020817"
};

// Move descriptions for hints
const MOVE_DESCRIPTIONS = {
  U: "Top face clockwise",
  "U'": "Top face counter-clockwise",
  R: "Right face clockwise",
  "R'": "Right face counter-clockwise",
  F: "Front face clockwise",
  "F'": "Front face counter-clockwise",
  D: "Bottom face clockwise",
  "D'": "Bottom face counter-clockwise",
  L: "Left face clockwise",
  "L'": "Left face counter-clockwise",
  B: "Back face clockwise",
  "B'": "Back face counter-clockwise"
};

function getPreferredTheme() {
  try {
    const explicitTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (explicitTheme === "dark" || explicitTheme === "light") {
      return explicitTheme;
    }
  } catch (_error) {
    return document.documentElement.classList.contains("dark") ? "dark" : "light";
  }

  if (document.documentElement.classList.contains("dark")) {
    return "dark";
  }

  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }

  return "light";
}

function applyTheme(theme, persist = false) {
  const normalizedTheme = theme === "dark" ? "dark" : "light";
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const toggleLabel = document.getElementById("themeToggleLabel");
  const toggleIcon = document.getElementById("themeToggleIcon");
  const toggleButton = document.getElementById("themeToggleBtn");

  root.classList.toggle("dark", normalizedTheme === "dark");
  root.dataset.theme = normalizedTheme;
  root.style.colorScheme = normalizedTheme;

  if (meta) {
    meta.setAttribute("content", THEME_COLORS[normalizedTheme]);
  }

  if (toggleLabel) {
    toggleLabel.textContent = normalizedTheme === "dark" ? "Light" : "Dark";
  }

  if (toggleIcon) {
    toggleIcon.textContent = normalizedTheme === "dark" ? "☀️" : "🌙";
  }

  if (toggleButton) {
    toggleButton.title = normalizedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme";
    toggleButton.setAttribute("aria-label", toggleButton.title);
  }

  if (!persist) {
    return;
  }

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, normalizedTheme);
  } catch (_error) {
    // Ignore storage write failures.
  }
}

function toggleTheme() {
  const nextTheme = getPreferredTheme() === "dark" ? "light" : "dark";
  applyTheme(nextTheme, true);
}

document.addEventListener("DOMContentLoaded", () => {
  applyTheme(getPreferredTheme());
  try {
    cubeEngine = new CubeEngine("cubeCanvas");
  } catch {
    document.getElementById("cubeCanvas").hidden = true;
    document.getElementById("renderNotice").hidden = false;
    cubeEngine = { renderState() {} };
  }
  state = validateState(state) ? state : resetState();
  cubeEngine.renderState(state);

  // Button listeners
  document.getElementById("scrambleBtn").addEventListener("click", doScramble);
  document.getElementById("solveBtn").addEventListener("click", doSolve);
  document.getElementById("resetBtn").addEventListener("click", doReset);
  document.getElementById("themeToggleBtn").addEventListener("click", toggleTheme);

  // Slider listeners
  document.getElementById("scrambleLength").addEventListener("input", (e) => {
    document.getElementById("scrambleLengthValue").textContent = e.target.value;
  });

  document.getElementById("speed").addEventListener("input", (e) => {
    speed = parseInt(e.target.value);
    document.getElementById("speedValue").textContent = e.target.value + "ms";
  });

  // Manual move buttons
  document.querySelectorAll(".move-btn").forEach((btn) => {
    btn.addEventListener("click", () => doMove(btn.dataset.move));
  });

  const help = document.getElementById("helpModal");
  const helpButton = document.getElementById("helpBtn");
  const closeButton = document.getElementById("closeHelpBtn");
  const background = document.querySelectorAll("body > header, body > main");

  function setHelpOpen(open) {
    help.classList.toggle("visible", open);
    for (const section of background) section.inert = open;
    const target = open ? closeButton : helpButton;
    target.focus({ preventScroll: true });
  }

  helpButton.addEventListener("click", () => setHelpOpen(true));
  closeButton.addEventListener("click", () => setHelpOpen(false));
  help.addEventListener("click", (e) => {
    if (e.target === help) setHelpOpen(false);
  });

  window.addEventListener("storage", (event) => {
    if (event.key === THEME_STORAGE_KEY || event.key === "cube-store") {
      applyTheme(getPreferredTheme());
    }
  });

  updateUI();

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (help.classList.contains("visible")) {
      if (e.key === "Escape") {
        setHelpOpen(false);
      } else if (e.key === "Tab") {
        const controls = Array.from(help.querySelectorAll(
          "a[href], button, input, select, textarea, [tabindex], [contenteditable=true]"
        )).filter((item) =>
          item.tabIndex >= 0 && !item.matches(":disabled") &&
          !item.closest("[inert]") && item.getClientRects().length > 0 &&
          getComputedStyle(item).visibility === "visible"
        );
        // Leave interior navigation to the browser. Only wrap at a boundary.
        const first = controls[0];
        const last = controls[controls.length - 1];
        // A pointer click on the title can leave focus on the document body.
        const active = document.activeElement;
        if (first && (!help.contains(active) || active === (e.shiftKey ? first : last))) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
      return;
    }
    if (e.key.startsWith("Arrow") && !cubeEngine.camera) return;
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A") {
      return;
    }

    switch (e.key.toLowerCase()) {
      case " ":
        e.preventDefault();
        doScramble();
        break;
      case "enter":
        e.preventDefault();
        doSolve();
        break;
      case "r":
        if (e.ctrlKey || e.metaKey) return;
        doReset();
        break;
      case "h":
      case "?":
        setHelpOpen(true);
        break;
      case "arrowleft":
        cubeEngine.camera.position.x -= 0.5;
        break;
      case "arrowright":
        cubeEngine.camera.position.x += 0.5;
        break;
      case "arrowup":
        cubeEngine.camera.position.y += 0.5;
        break;
      case "arrowdown":
        cubeEngine.camera.position.y -= 0.5;
        break;
    }
  });
});

async function doScramble() {
  if (busy) return;
  const generation = resetGeneration;
  const len = parseInt(document.getElementById("scrambleLength").value);

  state = resetState();
  scrambleHistory = generateScramble(len);
  currentSolution = [];

  document.getElementById("scrambleDisplay").textContent = scrambleHistory.join(" ");
  document.getElementById("solutionDisplay").textContent = "—";
  clearStats();
  resetSolutionStrip();
  hideMoveOverlay();

  setStatus("🔀 Scrambling...", "info");
  showProgress(true);

  for (let i = 0; i < scrambleHistory.length; i++) {
    state = applyCubeMove(scrambleHistory[i], state);
    cubeEngine.renderState(state);
    updateUI();
    updateProgress(((i + 1) / scrambleHistory.length) * 100);
    if (!reducedMotion()) await sleep(50);
    if (generation !== resetGeneration) return;
  }

  showProgress(false);
  setStatus("✅ Scrambled! Ready to solve.", "success");
}

async function doSolve() {
  if (busy) return;
  if (!validateState(state)) {
    state = resetState();
    cubeEngine.renderState(state);
    updateUI();
    setStatus("⚠️ Invalid cube state detected. Reset to a solved cube.", "error");
    return;
  }

  if (isSolved(state)) {
    setStatus("✅ Already solved!", "success");
    return;
  }

  const algo = document.getElementById("algorithm").value;
  const algoName = algo === "bfs" ? "BFS" : algo === "astar" ? "A*" : "IDA*";

  setStatus(`🔍 Solving with ${algoName}...`, "info");
  showProgress(true);
  hideMoveOverlay();

  const generation = resetGeneration;
  const reportProgress = (msg) => {
    if (generation === resetGeneration) setStatus(`🔍 ${msg}`, "info");
  };
  const t0 = Date.now();
  let result;

  try {
    if (algo === "bfs") {
      result = await solveBFS(state, reportProgress);
    } else if (algo === "astar") {
      result = await solveAStar(state, reportProgress);
    } else {
      result = await solveIDS(state, reportProgress);
    }
    if (generation !== resetGeneration) return;

    const time = ((Date.now() - t0) / 1000).toFixed(3);

    if (result.solution) {
      currentSolution = result.solution;

      document.getElementById("solutionDisplay").textContent =
        result.solution.length > 0 ? result.solution.join(" ") : "(Already solved)";
      document.getElementById("algoUsed").textContent = algoName;
      document.getElementById("moveCount").textContent = result.solution.length;
      document.getElementById("nodesExplored").textContent = result.nodesExplored.toLocaleString();
      document.getElementById("solveTime").textContent = time + "s";

      // Populate solution strip
      populateSolutionStrip(result.solution);

      if (result.solution.length > 0) {
        setStatus("🎯 Executing solution...", "info");

        for (let i = 0; i < result.solution.length; i++) {
          const move = result.solution[i];

          // Show current move in overlay
          showMoveOverlay(move, i, result.solution.length);

          // Highlight in solution strip
          highlightSolutionMove(i);

          // Apply move
          state = applyCubeMove(move, state);
          cubeEngine.renderState(state);
          updateUI();
          updateProgress(((i + 1) / result.solution.length) * 100);

          if (!reducedMotion()) await sleep(speed);
          if (generation !== resetGeneration) return;
        }

        hideMoveOverlay();
      }

      // Verify
      if (isSolved(state)) {
        setStatus(`🎉 Solved in ${result.solution.length} moves!`, "success");
        markAllSolutionMovesCompleted();
        createConfetti();
      } else {
        setStatus(`⚠️ Verification failed`, "error");
      }
    } else {
      setStatus(`❌ ${result.error}`, "error");
    }
  } catch (e) {
    if (generation !== resetGeneration) return;
    setStatus(`❌ Error: ${e.message}`, "error");
    console.error(e);
  }

  showProgress(false);
}

function doReset() {
  resetGeneration++;
  state = resetState();
  scrambleHistory = [];
  currentSolution = [];
  cubeEngine.renderState(state);

  document.getElementById("scrambleDisplay").textContent = "—";
  document.getElementById("solutionDisplay").textContent = "—";
  clearStats();
  resetSolutionStrip();
  hideMoveOverlay();
  showProgress(false);

  updateUI();
  setStatus("↺ Reset complete", "info");
}

async function doMove(move) {
  if (busy) return;
  state = applyCubeMove(move, state);
  cubeEngine.renderState(state);
  updateUI();
  setStatus(`Manual move: ${move}`, "info");
}

function updateUI() {
  if (!validateState(state)) {
    state = resetState();
  }

  document.getElementById("stateDisplay").textContent = state;

  const c = (index) => {
    const face = window.CubeCore2x2.FACE_ORDER[Math.floor(index / 4)];
    const ch = state[index];
    return `<span data-position="${face}${index % 4}" class="${ch}">${ch}</span>`;
  };
  document.getElementById("asciiCube").innerHTML = `      ${c(0)} ${c(1)}
      ${c(2)} ${c(3)}
 ${c(16)} ${c(17)}  ${c(8)} ${c(9)}  ${c(4)} ${c(5)}  ${c(20)} ${c(21)}
 ${c(18)} ${c(19)}  ${c(10)} ${c(11)}  ${c(6)} ${c(7)}  ${c(22)} ${c(23)}
      ${c(12)} ${c(13)}
      ${c(14)} ${c(15)}`;
}

function setStatus(msg, type) {
  const statusEl = document.getElementById("status");
  const iconEl = document.getElementById("statusIcon");
  const badgeEl = document.getElementById("statusBadge");

  statusEl.textContent = msg;
  badgeEl.classList.remove("success", "error");

  if (type === "success") {
    iconEl.textContent = "✨";
    badgeEl.classList.add("success");
  } else if (type === "error") {
    iconEl.textContent = "❌";
    badgeEl.classList.add("error");
  } else {
    iconEl.textContent = "⚡";
  }
}

function showProgress(show) {
  // Reset stays available to cancel a running scramble or solution.
  busy = show;
  document.querySelectorAll("#scrambleBtn, #solveBtn, .move-btn").forEach((button) => {
    button.disabled = show;
  });
  const container = document.getElementById("progressContainer");
  container.classList.toggle("visible", show);
}

function updateProgress(pct) {
  document.getElementById("progressFill").style.width = pct + "%";
}

function clearStats() {
  document.getElementById("algoUsed").textContent = "—";
  document.getElementById("moveCount").textContent = "—";
  document.getElementById("nodesExplored").textContent = "—";
  document.getElementById("solveTime").textContent = "—";
}

// ===== Current Move Overlay (inside cube viewport) =====
function showMoveOverlay(move, stepIndex, totalSteps) {
  const overlay = document.getElementById("moveOverlay");
  const stepNum = document.getElementById("currentStepNum");
  const moveName = document.getElementById("currentMoveName");
  const moveDesc = document.getElementById("currentMoveDesc");
  const progressText = document.getElementById("moveProgressText");

  stepNum.textContent = stepIndex + 1;
  moveName.textContent = move;
  moveDesc.textContent = MOVE_DESCRIPTIONS[move] || "Execute move";
  progressText.textContent = `Step ${stepIndex + 1} of ${totalSteps}`;

  overlay.classList.add("visible");
}

function hideMoveOverlay() {
  document.getElementById("moveOverlay").classList.remove("visible");
}

// ===== Solution Strip (below cube) =====
function resetSolutionStrip() {
  const movesContainer = document.getElementById("solutionMoves");
  const countEl = document.getElementById("solutionMoveCount");

  movesContainer.innerHTML =
    '<span class="solution-placeholder">Scramble the cube, then click Solve</span>';
  countEl.textContent = "";
}

function populateSolutionStrip(solution) {
  const movesContainer = document.getElementById("solutionMoves");
  const countEl = document.getElementById("solutionMoveCount");

  if (solution.length === 0) {
    movesContainer.innerHTML = '<span class="solution-placeholder">Already solved!</span>';
    countEl.textContent = "";
    return;
  }

  countEl.textContent = `${solution.length} moves`;

  let html = "";
  solution.forEach((move, index) => {
    html += `<span class="solution-move" id="sol-move-${index}">${move}</span>`;
  });
  movesContainer.innerHTML = html;
}

function highlightSolutionMove(index) {
  // Remove active from all
  document.querySelectorAll(".solution-move").forEach((el) => {
    el.classList.remove("active");
  });

  // Mark previous as completed
  for (let i = 0; i < index; i++) {
    const el = document.getElementById(`sol-move-${i}`);
    if (el) el.classList.add("completed");
  }

  // Highlight current
  const currentEl = document.getElementById(`sol-move-${index}`);
  if (currentEl) {
    currentEl.classList.add("active");
  }
}

function markAllSolutionMovesCompleted() {
  document.querySelectorAll(".solution-move").forEach((el) => {
    el.classList.remove("active");
    el.classList.add("completed");
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ===== Confetti Effect =====
function createConfetti() {
  if (reducedMotion()) return;
  const duration = 3000;
  const animationEnd = Date.now() + duration;
  const colors = ["#22c55e", "#3b82f6", "#f97316", "#eab308", "#ef4444", "#8b5cf6"];

  function randomInRange(min, max) {
    return Math.random() * (max - min) + min;
  }

  const interval = setInterval(() => {
    const timeLeft = animationEnd - Date.now();

    if (timeLeft <= 0) {
      return clearInterval(interval);
    }

    const particleCount = 4;

    for (let i = 0; i < particleCount; i++) {
      const confetti = document.createElement("div");
      confetti.style.position = "fixed";
      confetti.style.width = randomInRange(8, 14) + "px";
      confetti.style.height = randomInRange(8, 14) + "px";
      confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      confetti.style.left = randomInRange(0, window.innerWidth) + "px";
      confetti.style.top = "-20px";
      confetti.style.borderRadius = Math.random() > 0.5 ? "50%" : "2px";
      confetti.style.pointerEvents = "none";
      confetti.style.zIndex = "10000";
      confetti.style.opacity = "1";
      confetti.style.transition = "all 2.5s cubic-bezier(0.25, 0.46, 0.45, 0.94)";
      confetti.style.transform = `rotate(${randomInRange(0, 360)}deg)`;

      document.body.appendChild(confetti);

      requestAnimationFrame(() => {
        confetti.style.top = window.innerHeight + "px";
        confetti.style.left = parseFloat(confetti.style.left) + randomInRange(-150, 150) + "px";
        confetti.style.opacity = "0";
        confetti.style.transform = `rotate(${randomInRange(0, 720)}deg)`;
      });

      setTimeout(() => confetti.remove(), 2500);
    }
  }, 80);
}
