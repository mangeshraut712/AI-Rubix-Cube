import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import Statistics from "./Statistics";
import { useCubeStore } from "../store/cubeStore";

describe("Statistics time formatting", () => {
  beforeEach(() => {
    useCubeStore.setState({
      statistics: {
        totalSessions: 1,
        totalMoves: 10,
        totalTimeSeconds: 119.7,
        solvedCubes: 1,
        bestTime: 119.7,
        averageTime: 119.7,
        moveAccuracy: 100
      }
    });
  });

  it("carries rounded seconds into the minute instead of showing 1:60", () => {
    render(<Statistics onClose={() => {}} />);
    expect(screen.queryAllByText("1:60")).toHaveLength(0);
    expect(screen.getAllByText("2:00").length).toBeGreaterThan(0);
  });
});
