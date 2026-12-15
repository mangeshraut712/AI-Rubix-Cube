import { describe, expect, it } from "vitest";

import { CubeState } from "../cubeStateManager.js";
import { CubeAnalyzer, PLL_CASES } from "./cubeAnalyzer.js";

function solvedSnapshot() {
  return new CubeState().getSnapshot();
}

describe("CubeAnalyzer", () => {
  it("keeps PLL move counts equal to the algorithm length", () => {
    for (const pllCase of PLL_CASES) {
      const tokens = pllCase.algorithm.split(/\s+/).filter(Boolean);
      expect({ id: pllCase.id, moveCount: pllCase.moveCount }).toEqual({
        id: pllCase.id,
        moveCount: tokens.length
      });
    }
  });

  it("stays on the cross when down-face edges are right but side colors are not", () => {
    const snapshot = solvedSnapshot();
    snapshot.F[2][1] = "R";
    snapshot.R[2][1] = "F";

    const analysis = new CubeAnalyzer().analyzeState(snapshot);

    expect(analysis.phase).toBe("cross");
  });

  it("reports a solved cube as solved", () => {
    const analysis = new CubeAnalyzer().analyzeState(solvedSnapshot());
    expect(analysis.phase).toBe("solved");
  });

  it("does not recommend an OLL algorithm for a partial pattern match", () => {
    const snapshot = solvedSnapshot();
    const pattern = ["0", "1", "0", "1", "0", "1", "0", "1"];
    let index = 0;

    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        if (row === 1 && col === 1) {
          continue;
        }
        snapshot.U[row][col] = pattern[index] === "1" ? "U" : "F";
        index += 1;
      }
    }

    const analysis = new CubeAnalyzer().analyzeState(snapshot);

    expect(analysis.phase).toBe("oll");
    expect(analysis.ollCase.id).toBe(0);
    expect(analysis.ollCase.algorithm).toMatch(/two-look OLL/i);
  });

  it.each(["U", "U2", "U'"])("does not recommend H after a solved cube turns %s", (turn) => {
    const snapshot = new CubeState().applyMove(turn).getSnapshot();
    const analysis = new CubeAnalyzer().analyzeState(snapshot);
    expect(analysis.phase).toBe("pll");
    expect(analysis.pllCase.id).not.toBe("H");
  });

  it.each([
    ["B", "L", "F", "R", true],
    ["R", "F", "L", "B", false],
    ["L", "B", "R", "F", false]
  ])("checks edge destinations for %s %s %s %s", (front, right, back, left, isH) => {
    const snapshot = solvedSnapshot();
    [snapshot.F[0][1], snapshot.R[0][1], snapshot.B[0][1], snapshot.L[0][1]] = [
      front, right, back, left
    ];
    const analysis = new CubeAnalyzer().analyzeState(snapshot);
    expect(analysis.pllCase.id === "H").toBe(isH);
  });

  it("matches an all-oriented last layer exactly", () => {
    const snapshot = solvedSnapshot();
    snapshot.F[0][1] = "R";
    snapshot.R[0][1] = "F";

    const analysis = new CubeAnalyzer().analyzeState(snapshot);

    expect(analysis.phase).toBe("pll");
    expect(analysis.ollCase).toBeNull();
  });
});

describe("CubeAnalyzer solve statistics", () => {
  it("averages time over timed solves only", () => {
    const analyzer = new CubeAnalyzer();
    analyzer.recordSolve({ time: null, moves: 40 });
    const stats = analyzer.recordSolve({ time: 10, moves: 40 });

    expect(stats.averageTime).toBe(10);
    expect(stats.totalSolves).toBe(2);
  });

  it("averages moves over solves that report a move count", () => {
    const analyzer = new CubeAnalyzer();
    analyzer.recordSolve({ time: 12 });
    const stats = analyzer.recordSolve({ time: 8, moves: 30 });

    expect(stats.averageMoves).toBe(30);
    expect(stats.averageTime).toBe(10);
  });

  it("leaves averages unset until a solve supplies the value", () => {
    const analyzer = new CubeAnalyzer();
    const stats = analyzer.recordSolve({ method: "cfop" });

    expect(stats.averageTime).toBeNull();
    expect(stats.averageMoves).toBeNull();
    expect(stats.methodBreakdown).toEqual({ cfop: 1 });
  });
});
