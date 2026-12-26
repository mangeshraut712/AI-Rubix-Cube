import { createRef } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { requestMediaStream, startPcmCapture } from "../utils/webrtcHelpers";
import LiveSession from "./LiveSession";

vi.mock("../utils/webrtcHelpers", () => ({
  requestMediaStream: vi.fn(async () => { throw new Error("No camera in fixture"); }),
  startPcmCapture: vi.fn(() => ({ stop: vi.fn() })),
  captureVideoFrame: () => null
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function start(expected = 1) {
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
  const error = vi.fn();
  await act(async () => {
    render(<LiveSession ref={ref} active onStatusChange={status} onError={error} />);
  });
  expect(sockets).toHaveLength(expected);
  return { ref, sockets, status, error };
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

it.each(["end", "unmount", "retry"])("stops media arriving after %s", async action => {
  let grant;
  const stop = vi.fn();
  requestMediaStream.mockImplementationOnce(() => new Promise(resolve => { grant = resolve; }));
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const { ref, sockets } = await start(0);
  await act(async () => {
    if (action === "end") await ref.current.endSession();
    if (action === "unmount") cleanup();
    if (action === "retry") await ref.current.retryConnection();
    grant({ getTracks: () => [{ stop }] });
  });
  expect(stop).toHaveBeenCalledOnce();
  expect(startPcmCapture).not.toHaveBeenCalled();
  expect(sockets).toHaveLength(action === "retry" ? 1 : 0);
});

it.each(["resolve", "reject"])("ignores a retired audio resume that will %s", async outcome => {
  const { ref, sockets, error } = await start();
  let finish;
  vi.spyOn(window.AudioContext.prototype, "resume").mockImplementation(() =>
    new Promise((resolve, reject) => {
      finish = outcome === "resolve" ? resolve : () => reject(new Error("retired"));
    })
  );
  await act(async () => {
    const pending = sockets[0].onmessage({
      data: JSON.stringify({ type: "audio_response", data: "AA==" })
    });
    await ref.current.endSession();
    error.mockClear();
    finish();
    await pending;
  });
  expect(error).not.toHaveBeenCalled();
});
