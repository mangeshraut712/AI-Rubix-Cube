import { beforeEach, describe, expect, it, vi } from "vitest";

const live = vi.hoisted(() => ({ callbacks: null }));

vi.mock("@google/genai", () => ({
  Modality: { AUDIO: "AUDIO" },
  GoogleGenAI: class {
    constructor() {
      this.live = {
        connect: async ({ callbacks }) => {
          live.callbacks = callbacks;
          callbacks.onopen();
          return { close() {} };
        }
      };
    }
  }
}));

const { GeminiLiveClient } = await import("./geminiLiveClient.js");

function turn(text) {
  return {
    serverContent: { outputAudioTranscription: { text }, turnComplete: true }
  };
}

describe("GeminiLiveClient text turns", () => {
  beforeEach(() => {
    live.callbacks = null;
  });

  async function start() {
    const client = new GeminiLiveClient({ apiKey: "test-key", systemPrompt: "tutor" });
    const seen = [];
    client.onTextResponse((text) => seen.push(text));
    await client.startSession();
    return { client, seen };
  }

  it("emits the text of the first completed turn", async () => {
    const { seen } = await start();

    live.callbacks.onmessage(turn("Do R now, turn the right face clockwise."));

    expect(seen).toEqual(["Do R now, turn the right face clockwise."]);
  });

  it("still drops an immediate repeat of the last delivered turn", async () => {
    const { seen } = await start();

    live.callbacks.onmessage(turn("Do R now, turn the right face clockwise."));
    live.callbacks.onmessage(turn("Do R now, turn the right face clockwise."));
    live.callbacks.onmessage(turn("Now do U prime."));

    expect(seen).toEqual(["Do R now, turn the right face clockwise.", "Now do U prime."]);
  });

  it("keeps a curly-prime turn after the matching clockwise face", async () => {
    const { seen } = await start();

    live.callbacks.onmessage(turn("Do R next."));
    live.callbacks.onmessage(turn("Do R’ next."));
    live.callbacks.onmessage(turn("Do R' next."));

    expect(seen).toEqual(["Do R next.", "Do R’ next."]);
  });
});
