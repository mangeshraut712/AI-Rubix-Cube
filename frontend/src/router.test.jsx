import { expect, it, vi } from "vitest";
import { router } from "./router";
import { useCubeStore } from "./store/cubeStore";
import { fetchRuntimeInfo } from "./utils/runtimeApi";

vi.mock("./utils/runtimeApi", () => ({
  fetchRuntimeInfo: vi.fn(async () => ({ connectionState: "online" })),
  FALLBACK_RUNTIME_INFO: {}
}));

it("loads runtime details when active sessions follow the practice and multiplayer routes", async () => {
  const routes = router.routes.filter(({ path }) => ["/", "/part-1/multiplayer"].includes(path));
  expect(routes).toHaveLength(2);
  for (const route of routes) expect(await route.loader()).toBeNull();
  expect(fetchRuntimeInfo).not.toHaveBeenCalled();
  useCubeStore.getState().setSessionActive(true);
  try {
    for (const route of routes) {
      expect(await route.loader()).toEqual({ connectionState: "online" });
    }
  } finally {
    useCubeStore.getState().setSessionActive(false);
  }
});
