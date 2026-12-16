/**
 * Keyboard Shortcuts Hook Tests
 * 2026: Testing keyboard event handling
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";

describe("useKeyboardShortcuts", () => {
  const mockHandlers = {
    onMove: vi.fn(),
    onScramble: vi.fn(),
    onSolve: vi.fn(),
    onReset: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onHint: vi.fn(),
    onToggleChallenge: vi.fn(),
    onToggleDarkMode: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    // Cleanup any remaining event listeners
    window.removeEventListener("keydown", () => {});
  });

  it("leaves composing, handled and system key events alone and cancels the double prefix", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));
    for (const event of [
      new KeyboardEvent("keydown", { key: "r", isComposing: true }),
      new KeyboardEvent("keydown", { key: "h", altKey: true }),
      new KeyboardEvent("keydown", { key: "C", ctrlKey: true, shiftKey: true }),
      new KeyboardEvent("keydown", { key: "C", metaKey: true, shiftKey: true }),
    ]) window.dispatchEvent(event);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "2" }));
    const handled = new KeyboardEvent("keydown", { key: "f", cancelable: true });
    handled.preventDefault();
    window.dispatchEvent(handled);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "u" }));
    expect(mockHandlers.onMove.mock.calls).toEqual([["U"]]);
    expect(mockHandlers.onHint).not.toHaveBeenCalled();
    expect(mockHandlers.onToggleChallenge).not.toHaveBeenCalled();
  });

  it("should return shortcuts object", () => {
    const { result } = renderHook(() => useKeyboardShortcuts(mockHandlers));

    expect(result.current.shortcuts).toBeDefined();
    expect(result.current.shortcuts.moves).toBeDefined();
    expect(result.current.shortcuts.session).toBeDefined();
    expect(result.current.shortcuts.edit).toBeDefined();
    expect(result.current.shortcuts.features).toBeDefined();
  });

  it("should handle basic cube moves", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const moves = [
      { key: "u", expected: "U" },
      { key: "r", expected: "R" },
      { key: "f", expected: "F" },
      { key: "d", expected: "D" },
      { key: "l", expected: "L" },
      { key: "b", expected: "B" }
    ];

    moves.forEach(({ key, expected }) => {
      const event = new KeyboardEvent("keydown", { key });
      window.dispatchEvent(event);
      expect(mockHandlers.onMove).toHaveBeenCalledWith(expected);
    });
  });

  it("should handle prime moves with shift", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const moves = [
      { key: "U", shiftKey: true, expected: "U'" },
      { key: "R", shiftKey: true, expected: "R'" },
      { key: "F", shiftKey: true, expected: "F'" }
    ];

    moves.forEach(({ key, shiftKey, expected }) => {
      const event = new KeyboardEvent("keydown", { key, shiftKey });
      window.dispatchEvent(event);
      expect(mockHandlers.onMove).toHaveBeenCalledWith(expected);
    });
  });

  it("should handle undo with Ctrl+Z", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const event = new KeyboardEvent("keydown", { key: "z", ctrlKey: true });
    window.dispatchEvent(event);

    expect(mockHandlers.onUndo).toHaveBeenCalled();
  });

  it("should handle redo with Ctrl+Y", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const event = new KeyboardEvent("keydown", { key: "y", ctrlKey: true });
    window.dispatchEvent(event);

    expect(mockHandlers.onRedo).toHaveBeenCalled();
  });

  it("should handle redo with Ctrl+Shift+Z", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const event = new KeyboardEvent("keydown", { key: "Z", ctrlKey: true, shiftKey: true });
    window.dispatchEvent(event);

    expect(mockHandlers.onRedo).toHaveBeenCalled();
  });

  it("should handle hint with H key", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const event = new KeyboardEvent("keydown", { key: "h" });
    window.dispatchEvent(event);

    expect(mockHandlers.onHint).toHaveBeenCalled();
  });

  it("should handle challenge mode toggle", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const event = new KeyboardEvent("keydown", { key: "C", shiftKey: true });
    window.dispatchEvent(event);

    expect(mockHandlers.onToggleChallenge).toHaveBeenCalled();
  });

  it("should handle dark mode toggle without taking the D prime move", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const themeEvent = new KeyboardEvent("keydown", { key: "T", shiftKey: true });
    window.dispatchEvent(themeEvent);
    expect(mockHandlers.onToggleDarkMode).toHaveBeenCalled();

    const downPrime = new KeyboardEvent("keydown", { key: "D", shiftKey: true });
    window.dispatchEvent(downPrime);
    expect(mockHandlers.onMove).toHaveBeenCalledWith("D'");
  });

  it("should apply a double turn after the 2 key", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "2" }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "u" }));

    expect(mockHandlers.onMove).toHaveBeenCalledWith("U2");
  });

  it("should leave button and dialog keys to the focused control", () => {
    const onStartSession = vi.fn();
    renderHook(() => useKeyboardShortcuts({ ...mockHandlers, onStartSession }));

    const button = document.createElement("button");
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");

    try {
      document.body.appendChild(button);
      button.focus();
      button.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      expect(onStartSession).not.toHaveBeenCalled();

      document.body.appendChild(dialog);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "u" }));
      expect(mockHandlers.onMove).not.toHaveBeenCalled();
    } finally {
      button.remove();
      dialog.remove();
    }
  });

  it("should not trigger shortcuts when typing in input", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();

    const event = new KeyboardEvent("keydown", { key: "u", bubbles: true });
    input.dispatchEvent(event);

    expect(mockHandlers.onMove).not.toHaveBeenCalled();

    document.body.removeChild(input);
  });

  it("should not trigger shortcuts when typing in textarea", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    const textarea = document.createElement("textarea");
    document.body.appendChild(textarea);
    textarea.focus();

    const event = new KeyboardEvent("keydown", { key: "u", bubbles: true });
    textarea.dispatchEvent(event);

    expect(mockHandlers.onMove).not.toHaveBeenCalled();

    document.body.removeChild(textarea);
  });
  it("does not treat Ctrl/Cmd/Alt + a face key as a cube move", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    for (const mod of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { ctrlKey: true, shiftKey: true }]) {
      const event = new KeyboardEvent("keydown", { key: "r", cancelable: true, ...mod });
      window.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    expect(mockHandlers.onMove).not.toHaveBeenCalled();
  });

  it("does not turn Ctrl+U after the 2 prefix into a U2 move", () => {
    renderHook(() => useKeyboardShortcuts(mockHandlers));

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "2", cancelable: true }));
    const event = new KeyboardEvent("keydown", { key: "u", ctrlKey: true, cancelable: true });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(mockHandlers.onMove).not.toHaveBeenCalled();
  });
});
