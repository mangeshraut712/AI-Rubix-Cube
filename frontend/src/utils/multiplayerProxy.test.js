import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("local multiplayer signaling", () => {
  it("forwards the same-origin socket to the tutor backend", () => {
    const result = execFileSync(
      process.execPath,
      ["--input-type=module", "--eval", `
        import { resolveConfig } from "vite";
        const config = await resolveConfig({ logLevel: "silent" }, "serve");
        console.log(JSON.stringify(config.server.proxy));
      `],
      { encoding: "utf8" }
    );
    const proxy = JSON.parse(result);

    expect(proxy["/multiplayer"]).toMatchObject({
      target: proxy["/ws"].target,
      ws: true
    });
  });
});
