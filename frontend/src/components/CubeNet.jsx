import { colorForFaceLetter } from "../utils/cubeColors";

const faces = { U: [2, 1], L: [1, 2], F: [2, 2], R: [3, 2], B: [4, 2], D: [2, 3] };

export default function CubeNet({ cubeState }) {
  return (
    <div
      className="cube-net"
      role="img"
      aria-label={Object.keys(faces)
        .map((face) => face + " face " + cubeState[face].flat().join(" "))
        .join(". ")}
    >
      {Object.entries(faces).map(([face, [column, row]]) => {
        return (
          <div key={face} style={{ gridColumn: column, gridRow: row }}>
            {cubeState[face].flat().map((color, index) => (
              <span
                key={index}
                style={{
                  background: colorForFaceLetter(color),
                  color: "UDL".includes(color) ? "black" : "white"
                }}
              >
                {index === 4 && face}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}
