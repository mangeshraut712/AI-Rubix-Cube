import React from "react";
import { createBrowserRouter, redirect, redirectDocument } from "react-router-dom";

import App from "./App.jsx";
import { useCubeStore } from "./store/cubeStore";
import { getAppBasename } from "./utils/appBase.js";
import { fetchRuntimeInfo } from "./utils/runtimeApi.js";

function createAppRoute(path, routeView) {
  return {
    path,
    loader: () =>
      routeView === "live" || useCubeStore.getState().sessionActive ? fetchRuntimeInfo() : null,
    element: <App routeView={routeView} />
  };
}

export const router = createBrowserRouter(
  [
    createAppRoute("/", "home"),
    createAppRoute("/part-1", "home"),
    createAppRoute("/part-1/live", "live"),
    createAppRoute("/part-1/multiplayer", "multiplayer"),
    {
      path: "/live",
      loader: async () => redirect("/part-1/live")
    },
    {
      path: "/labs/multiplayer",
      loader: async () => redirect("/part-1/multiplayer")
    },
    {
      path: "/classic",
      loader: async () => redirect("/part-2")
    },
    {
      path: "/part-2",
      loader: async () => redirectDocument("/legacy-2x2-solver/index.html")
    },
    {
      path: "*",
      loader: async () => redirect("/")
    }
  ],
  { basename: getAppBasename() }
);
