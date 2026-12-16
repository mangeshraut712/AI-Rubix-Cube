import { useEffect, useRef, useState, memo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { useSettings } from "../store/cubeStore";
import CubeNet from "./CubeNet";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { FACE_ORDER, colorForFaceLetter, faceFromMove } from "../utils/cubeColors";

const STICKER_SIZE = 0.907;
const GRID_STEP = 1.02;
const FACE_OFFSET = 1.52;

const FACE_NORMAL = {
  U: new THREE.Vector3(0, 1, 0),
  D: new THREE.Vector3(0, -1, 0),
  R: new THREE.Vector3(1, 0, 0),
  L: new THREE.Vector3(-1, 0, 0),
  F: new THREE.Vector3(0, 0, 1),
  B: new THREE.Vector3(0, 0, -1)
};

function stickerTransform(face, row, col) {
  switch (face) {
    case "F":
      return {
        position: new THREE.Vector3((col - 1) * GRID_STEP, (1 - row) * GRID_STEP, FACE_OFFSET),
        rotation: new THREE.Euler(0, 0, 0),
        coords: { x: col - 1, y: 1 - row, z: 1 }
      };
    case "B":
      return {
        position: new THREE.Vector3((1 - col) * GRID_STEP, (1 - row) * GRID_STEP, -FACE_OFFSET),
        rotation: new THREE.Euler(0, Math.PI, 0),
        coords: { x: 1 - col, y: 1 - row, z: -1 }
      };
    case "U":
      return {
        position: new THREE.Vector3((col - 1) * GRID_STEP, FACE_OFFSET, (row - 1) * GRID_STEP),
        rotation: new THREE.Euler(-Math.PI / 2, 0, 0),
        coords: { x: col - 1, y: 1, z: row - 1 }
      };
    case "D":
      return {
        position: new THREE.Vector3((col - 1) * GRID_STEP, -FACE_OFFSET, (1 - row) * GRID_STEP),
        rotation: new THREE.Euler(Math.PI / 2, 0, 0),
        coords: { x: col - 1, y: -1, z: 1 - row }
      };
    case "R":
      return {
        position: new THREE.Vector3(FACE_OFFSET, (1 - row) * GRID_STEP, (1 - col) * GRID_STEP),
        rotation: new THREE.Euler(0, -Math.PI / 2, 0),
        coords: { x: 1, y: 1 - row, z: 1 - col }
      };
    case "L":
      return {
        position: new THREE.Vector3(-FACE_OFFSET, (1 - row) * GRID_STEP, (col - 1) * GRID_STEP),
        rotation: new THREE.Euler(0, Math.PI / 2, 0),
        coords: { x: -1, y: 1 - row, z: col - 1 }
      };
    default:
      throw new Error(`Unknown face ${face}`);
  }
}

function layerMatch(face, coords) {
  if (face === "U") return coords.y === 1;
  if (face === "D") return coords.y === -1;
  if (face === "R") return coords.x === 1;
  if (face === "L") return coords.x === -1;
  if (face === "F") return coords.z === 1;
  if (face === "B") return coords.z === -1;
  return false;
}

function getMoveAngle(move) {
  if (!move) {
    return 0;
  }

  let base = -Math.PI / 2;
  if (move.includes("'")) {
    base *= -1;
  }
  if (move.includes("2")) {
    base *= 2;
  }
  return base;
}

// Improved easing function for smoother animation
function easeInOutQuart(t) {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

function buildCube(scene) {
  const pieces = [];
  const body = new RoundedBoxGeometry(1, 1, 1, 3, 0.095);
  const plastic = new THREE.MeshStandardMaterial({ color: "#151822", roughness: 0.51 });
  function addPiece(mesh, coords) {
    scene.add(mesh);
    pieces.push({
      mesh,
      coords,
      position: mesh.position.clone(),
      rotation: mesh.quaternion.clone()
    });
  }

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const mesh = new THREE.Mesh(body, plastic);
        mesh.position.set(x, y, z).multiplyScalar(GRID_STEP);
        addPiece(mesh, { x, y, z });
      }
    }
  }

  const sticker = new RoundedBoxGeometry(STICKER_SIZE, STICKER_SIZE, 0.075, 3, 0.037);
  const paints = Object.fromEntries(
    FACE_ORDER.map((face) => [
      face,
      new THREE.MeshStandardMaterial({
        color: colorForFaceLetter(face),
        roughness: 0.39
      })
    ])
  );

  for (const face of FACE_ORDER) {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const { position, rotation, coords } = stickerTransform(face, row, col);
        const mesh = new THREE.Mesh(sticker, paints[face]);
        mesh.position.copy(position);
        mesh.rotation.copy(rotation);
        mesh.userData = { face, row, col };
        addPiece(mesh, coords);
      }
    }
  }
  return {
    pieces,
    paints,
    dispose() {
      body.dispose();
      plastic.dispose();
      sticker.dispose();
      Object.values(paints).forEach((material) => material.dispose());
    }
  };
}

const CubeViewer = memo(function CubeViewer({ cubeState, activeMove, resetView, onUnavailable }) {
  const containerRef = useRef(null);
  const viewer = useRef(null);
  const { autoRotate, animationSpeed } = useSettings();
  const [unavailable, setUnavailable] = useState(false);
  const notifyUnavailable = useRef(onUnavailable);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", { antialias: true, alpha: true });
    if (!context) {
      setUnavailable(true);
      notifyUnavailable.current?.();
      return;
    }
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Interactive 3D Rubik's cube. Drag to rotate.");
    container.appendChild(canvas);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(6.4, 5.1, 8);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.enablePan = false;
    controls.minDistance = 8.5;
    controls.maxDistance = 16;
    controls.autoRotateSpeed = 0.85;

    scene.add(new THREE.HemisphereLight(0xffffff, 0xd4deff, 2.15));
    const main = new THREE.DirectionalLight(0xffffff, 2.6);
    main.position.set(5, 8, 6);
    scene.add(main);
    const rim = new THREE.DirectionalLight(0xcbd5ff, 1.55);
    rim.position.set(-5, 4, -5);
    scene.add(rim);
    const cube = buildCube(scene);

    let frame = 0;
    let animation = null;
    const rotation = new THREE.Quaternion();
    const redraw = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    function render(now) {
      frame = 0;
      if (animation) {
        const { start, duration, axis, angle, layer } = animation;
        const t = THREE.MathUtils.clamp((now - start) / duration, 0, 1);
        // Stickers already hold the destination colors. Rotate back to the start, then
        // advance to identity so the displayed turn ends exactly at the logical state.
        rotation.setFromAxisAngle(axis, angle * (easeInOutQuart(t) - 1));
        for (const piece of layer) {
          piece.mesh.position.copy(piece.position).applyQuaternion(rotation);
          piece.mesh.quaternion.copy(piece.rotation).premultiply(rotation);
        }
        if (t === 1) animation = null;
      }
      controls.update();
      renderer.render(scene, camera);
      if (animation || controls.autoRotate) redraw();
    }

    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = container;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(0.29 / Math.min(1, camera.aspect)));
      camera.updateProjectionMatrix();
      redraw();
    });
    observer.observe(container);
    controls.addEventListener("change", redraw);
    viewer.current = {
      controls,
      redraw,
      update(state, move, duration) {
        animation = null;
        for (const { mesh, position, rotation } of cube.pieces) {
          const { face, row, col } = mesh.userData;
          if (face) mesh.material = cube.paints[state?.[face]?.[row]?.[col]] ?? cube.paints[face];
          mesh.position.copy(position);
          mesh.quaternion.copy(rotation);
        }
        const face = faceFromMove(move);
        if (face && duration && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          animation = {
            start: performance.now(),
            duration,
            axis: FACE_NORMAL[face],
            angle: getMoveAngle(move),
            layer: cube.pieces.filter(({ coords }) => layerMatch(face, coords))
          };
        }
        redraw();
      }
    };
    return () => {
      viewer.current = null;
      observer.disconnect();
      cancelAnimationFrame(frame);
      controls.removeEventListener("change", redraw);
      controls.dispose();
      cube.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    viewer.current?.update(cubeState, activeMove, animationSpeed);
  }, [cubeState, activeMove, animationSpeed]);

  useEffect(() => {
    viewer.current?.controls.reset();
  }, [resetView]);

  useEffect(() => {
    if (!viewer.current) return;
    viewer.current.controls.autoRotate = autoRotate;
    viewer.current.redraw();
  }, [autoRotate]);

  return unavailable ? (
    <CubeNet cubeState={cubeState} />
  ) : (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {activeMove && (
        <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg bg-slate-950/85 px-3 py-1 font-mono text-sm text-white pointer-events-none">
          {activeMove} {activeMove.includes("'") ? "↶" : activeMove.includes("2") ? "180°" : "↷"}
        </span>
      )}
    </div>
  );
});

export default CubeViewer;
