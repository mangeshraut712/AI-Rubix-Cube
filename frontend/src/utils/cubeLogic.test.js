import { describe, expect, it } from "vitest";

import { createSolvedCubeState } from "./cubeColors";
import { applyMoveToState, applyScrambleToState } from "./cubeLogic";

function inverseMove(move) {
  if (move.endsWith("2")) {
    return move;
  }

  return move.endsWith("'") ? move[0] : `${move}'`;
}

function applySequence(moves) {
  return applyMoveToState(createSolvedCubeState(), moves.join(" "));
}

describe("cubeLogic", () => {
  it("returns to solved state after a move followed by its inverse", () => {
    const moves = ["U", "R", "F", "D", "L", "B", "U2", "R2", "F2"];

    for (const move of moves) {
      const state = applyMoveToState(createSolvedCubeState(), `${move} ${inverseMove(move)}`);
      expect(state).toEqual(createSolvedCubeState());
    }
  });

  it("returns to solved state after a sequence and its inverse sequence", () => {
    const sequence = ["R", "U", "R'", "U'", "F2", "L", "D'"];
    const inverseSequence = [...sequence].reverse().map(inverseMove);

    const state = applyMoveToState(
      createSolvedCubeState(),
      [...sequence, ...inverseSequence].join(" ")
    );

    expect(state).toEqual(createSolvedCubeState());
  });

  it("preserves all 54 stickers after a representative sequence", () => {
    const state = applySequence(["R", "U", "R'", "U'", "F2"]);
    const stickers = Object.values(state).flatMap((face) => face.flat());

    expect(stickers).toHaveLength(54);
    expect(stickers.filter((item) => item === "U")).toHaveLength(9);
    expect(stickers.filter((item) => item === "R")).toHaveLength(9);
    expect(stickers.filter((item) => item === "F")).toHaveLength(9);
    expect(stickers.filter((item) => item === "D")).toHaveLength(9);
    expect(stickers.filter((item) => item === "L")).toHaveLength(9);
    expect(stickers.filter((item) => item === "B")).toHaveLength(9);
  });

  it.each([{ moves: Array(20).fill("U") }, { moves: Array(10).fill(["F", "F'"]).flat() }])(
    "changes the final turn if all sampled scramble moves cancel",
    ({ moves }) => {
      const solved = createSolvedCubeState();
      const replacement = moves.at(-1) === "U" ? "R" : "U";
      const result = applyScrambleToState(solved, moves);
      expect(result).not.toEqual(solved);
      expect(result).toEqual(applySequence([...moves.slice(0, -1), replacement]));
      expect(solved).toEqual(createSolvedCubeState());
    }
  );

  it.each([{ moves: undefined }, { moves: null }, { moves: [] }])(
    "clones the solved cube for a missing or empty scramble",
    ({ moves }) => {
      const solved = createSolvedCubeState();
      const result = applyScrambleToState(solved, moves);
      expect(result).toEqual(solved);
      expect(result).not.toBe(solved);
      expect(result.U[0]).not.toBe(solved.U[0]);
    }
  );

  it.each(["u", " U "])(
    "changes a cancelling final turn regardless of case or surrounding whitespace",
    (lastMove) => {
      const solved = createSolvedCubeState();
      const moves = ["U'", lastMove];
      const result = applyScrambleToState(solved, moves);
      expect(result).not.toEqual(solved);
      expect(result).toEqual(applySequence(["U'", "R"]));
      expect(solved).toEqual(createSolvedCubeState());
    }
  );

  it("keeps a sampled scramble unchanged when it is already unsolved", () => {
    const moves = Array(19).fill("U").concat("R'");
    const solved = createSolvedCubeState();
    expect(applyScrambleToState(solved, moves)).toEqual(applySequence(moves));
  });

  it("throws on invalid move notation", () => {
    expect(() => applyMoveToState(createSolvedCubeState(), "X")).toThrow(/Invalid move token/);
  });
});
