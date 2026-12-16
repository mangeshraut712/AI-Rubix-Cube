import { FACE_ORDER, createSolvedCubeState } from "./cubeColors";
import { applyMovesToState } from "./cubeLogic";

export const drills = [
  { name: "First turns", moves: ["R", "U", "R'"] },
  { name: "Right trigger", moves: ["R", "U", "R'", "U'"] },
  { name: "Front trigger", moves: ["F", "R", "U", "R'", "U'", "F'"] },
  { name: "Sune", moves: ["R", "U", "R'", "U", "R", "U2", "R'"] }
];

export function isSolved(state) {
  return FACE_ORDER.every((face) =>
    state[face].every((row) => row.every((sticker) => sticker === face))
  );
}

export function invertMoves(moves) {
  return moves
    .slice()
    .reverse()
    .map((move) => (move.endsWith("2") ? move : move.endsWith("'") ? move[0] : move + "'"));
}

// Start one algorithm away from solved so every drill has a verifiable finish.
export function prepareDrill(drill) {
  return applyMovesToState(createSolvedCubeState(), invertMoves(drill.moves));
}

export function getProgress(drill, history) {
  const completed = history.findIndex(({ move }, index) => move !== drill.moves[index]);
  const step = completed < 0 ? history.length : completed;
  return { step, undo: history.length - step, next: drill.moves[step] };
}
