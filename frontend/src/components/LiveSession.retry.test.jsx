import { createRef } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import LiveSession from "./LiveSession";

vi.mock("../utils/webrtcHelpers", () => ({
  requestMediaStream: async () => { throw new Error("No camera in fixture"); }
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function start() {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  const sockets = [];
  class Socket {
    static OPEN = 1;
    readyState = Socket.OPEN;
    send = vi.fn();
    constructor() {
      sockets.push(this);
    }
    close() {
      this.readyState = 3;
      setTimeout(() => this.onclose?.(), 40);
    }
  }
  vi.stubGlobal("WebSocket", Socket);
  const ref = createRef();
  const status = vi.fn();
  await act(async () => {
    render(<LiveSession ref={ref} active onStatusChange={status} />);
  });
  expect(sockets).toHaveLength(1);
  return { ref, sockets, status };
}

it("ignores a delayed close from the socket replaced by a manual retry", async () => {
  const { ref, sockets, status } = await start();
  await act(async () => { await ref.current.retryConnection(); });
  expect(sockets).toHaveLength(2);
  act(() => {
    sockets[1].onopen();
    vi.advanceTimersByTime(1000);
  });
  expect(sockets).toHaveLength(2);
  expect(status).toHaveBeenLastCalledWith("connected");
  await act(async () => { await ref.current.endSession(); });
  act(() => vi.advanceTimersByTime(1000));
  expect(sockets.map(socket => socket.readyState)).toEqual([3, 3]);
});

it("still retries a genuine connection loss once", async () => {
  const { sockets } = await start();
  act(() => {
    sockets[0].close();
    vi.advanceTimersByTime(1000);
  });
  expect(sockets).toHaveLength(2);
});
