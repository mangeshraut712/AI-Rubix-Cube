import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";
import { SESSION_PROMPTS } from "./content/appContent";
import { useCubeStore } from "./store/cubeStore";

vi.mock("react-router-dom", async (original) => ({
  ...(await original()),
  useLoaderData: () => ({ connectionState: "online", live: { enabled: true } })
}));
vi.mock("./components/CubeViewer.jsx", () => ({ default: () => null }));
vi.mock("./hooks/useVoiceCommands", () => ({ useVoiceCommands: () => {} }));

vi.mock("./utils/webrtcHelpers", () => ({
  requestMediaStream: async () => ({ getTracks: () => [] }),
  startPcmCapture: () => ({ stop: () => {} }),
  captureVideoFrame: () => null
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useCubeStore.setState(useCubeStore.getInitialState());
});

async function connect() {
  let socket;
  const sent = [];
  class TestSocket {
    static OPEN = 1;
    readyState = 1;
    constructor() {
      socket = this;
    }
    send(data) {
      if (typeof data !== "string") return;
      const message = JSON.parse(data);
      if (message.type === "user_text") sent.push(message.text);
    }
    close() {
      this.readyState = 3;
    }
  }
  vi.stubGlobal("WebSocket", TestSocket);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  render(
    <MemoryRouter>
      <App routeView="live" />
    </MemoryRouter>
  );
  fireEvent.click(screen.getByRole("button", { name: "Start session" }));
  await waitFor(() => expect(socket?.onopen).toBeDefined());
  act(() => socket.onopen());
  await act(async () =>
    socket.onmessage({ data: JSON.stringify({ type: "status", status: "connected" }) })
  );
  const input = screen.getByPlaceholderText(/^Ask Cubey to explain/);
  const type = (value) => fireEvent.change(input, { target: { value } });
  const send = () => fireEvent.click(screen.getByRole("button", { name: "Send" }));
  async function reconnect() {
    const previous = socket;
    act(() => previous.onclose());
    await waitFor(() => expect(socket).not.toBe(previous), { timeout: 3000 });
    act(() => socket.onopen());
  }
  return { input, type, send, sent, socket, reconnect };
}

it("sends a suggestion without losing the question being edited", async () => {
  const { input, type, send, sent } = await connect();
  const draft = "How do I finish the middle layer?";
  type(draft);
  fireEvent.click(screen.getByRole("button", { name: SESSION_PROMPTS[0] }));
  expect(sent).toEqual([SESSION_PROMPTS[0]]);
  expect(input).toHaveValue(draft);
  send();
  expect(sent).toEqual([SESSION_PROMPTS[0], draft]);
  expect(input).toHaveValue("");
});

it.each(["R", "🧩"])("counts the limit in Unicode code points for %s", async (character) => {
  const { input, type, send, sent } = await connect();
  const limit = character.repeat(1200);
  type(limit + "U");
  send();
  expect(sent).toEqual([]);
  expect(input).toHaveValue(limit + "U");
  expect(input).toHaveAccessibleDescription(/1200/);
  type(" " + limit + " ");
  send();
  expect(sent).toEqual([limit]);
  expect(input).toHaveValue("");
});

it("keeps a draft if the socket closes just before Send", async () => {
  const { input, type, send, sent, socket, reconnect } = await connect();
  type("Next move?");
  socket.close();
  send();
  expect(sent).toEqual([]);
  expect(input).toHaveValue("Next move?");
  await reconnect();
  expect(input).toHaveValue("Next move?");
  expect(sent).toEqual([]);
  send();
  expect(sent).toEqual(["Next move?"]);
  expect(input).toHaveValue("");
});
