import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useVoiceCommands } from "./useVoiceCommands";

describe("useVoiceCommands recognition lifecycle", () => {
  let recognition;
  const recognitionMock = window.SpeechRecognition;

  beforeEach(() => {
    vi.useFakeTimers();
    window.SpeechRecognition = class {
      constructor() {
        recognition = this;
      }

      start = vi.fn();
      stop = vi.fn(() => this.onend?.());
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    window.SpeechRecognition = recognitionMock;
  });

  it("does not restart a stopped recognizer when the session is disabled", () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useVoiceCommands({ enabled }),
      { initialProps: { enabled: true } }
    );
    expect(recognition.start).toHaveBeenCalledTimes(1);
    act(() => recognition.onstart());
    expect(result.current.isListening).toBe(true);

    rerender({ enabled: false });
    act(() => vi.advanceTimersByTime(100));

    expect(result.current.isListening).toBe(false);
    expect(recognition.stop).toHaveBeenCalledTimes(1);
    expect(recognition.start).toHaveBeenCalledTimes(1);
  });

  it("cancels a previously queued restart on unmount", () => {
    const { unmount } = renderHook(() => useVoiceCommands({}));
    act(() => recognition.onend());
    unmount();
    act(() => vi.advanceTimersByTime(100));

    expect(recognition.start).toHaveBeenCalledTimes(1);
  });

  it("can restart after a natural end while the session stays enabled", () => {
    renderHook(() => useVoiceCommands({}));
    act(() => recognition.onend());
    act(() => vi.advanceTimersByTime(100));

    expect(recognition.start).toHaveBeenCalledTimes(2);
  });
});
