import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchRuntimeInfo, FALLBACK_RUNTIME_INFO } from "./runtimeApi.js";

vi.mock("./backendOrigin.js", () => ({
  getRuntimeUrlCandidates: () => ["/api/runtime", "/backup/api/runtime"]
}));

function stubResponses(...payloads) {
  vi.stubGlobal("window", { setTimeout, clearTimeout });
  const fetch = vi.fn();
  for (const payload of payloads) {
    fetch.mockResolvedValueOnce({ ok: true, json: async () => payload });
  }
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("fetchRuntimeInfo", () => {
  it("tries the next backend if the live flag is missing", async () => {
    const fetch = stubResponses({ live: null }, { live: { enabled: false } });
    await expect(fetchRuntimeInfo()).resolves.toMatchObject({
      connectionState: "online", live: { enabled: false }
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("retains the offline state when all backends return unusable runtime info", async () => {
    stubResponses({}, { live: { enabled: "true" } });
    await expect(fetchRuntimeInfo()).resolves.toEqual(FALLBACK_RUNTIME_INFO);
  });
});
