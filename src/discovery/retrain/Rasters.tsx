import { memo, useLayoutEffect, useRef } from "react";
import { score } from "../../brain/network";
import type { Pair } from "./data";
import type { Frame } from "./run";

export function movement(x: number, y: number) {
  return (
    [
      x && Math.abs(x) + " px" + (x > 0 ? " right" : " left"),
      y && Math.abs(y) + " px" + (y > 0 ? " down" : " up"),
    ]
      .filter(Boolean)
      .join(", ") || "Usual position"
  );
}
export const inkText = (kept: number) =>
  kept === 1
    ? "All ink kept"
    : (kept > 0.9995 ? ">99.9" : (kept * 100).toFixed(1)) + "% ink kept";

export const Raster = memo(function Raster({
  pixels,
  label,
}: {
  pixels: Float32Array;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.fillStyle = "#101c2d";
    ctx.fillRect(0, 0, 192, 192);
    pixels.forEach((v, i) => {
      ctx.fillStyle = "#1c2d42";
      ctx.fillRect((i % 12) * 16, Math.floor(i / 12) * 16, 15, 15);
      if (!v) return;
      ctx.fillStyle = "rgba(208,236,255," + (0.12 + 0.88 * v) + ")";
      ctx.fillRect((i % 12) * 16, Math.floor(i / 12) * 16, 15, 15);
    });
  }, [pixels]);
  return (
    <canvas ref={ref} width={192} height={192} role="img" aria-label={label} />
  );
});

export function Guess({
  reading,
  target,
}: {
  reading: Frame["usual"];
  target: number;
}) {
  const { guess, scores } = reading;
  const near = scores.some(
    (value, i) => i !== guess && scores[guess] - value < 0.00001,
  );
  return (
    <div className={"rt-guess " + (target === guess ? "rt-hit" : "rt-miss")}>
      <b>{guess}</b>
      <span>
        {target === guess ? "Right" : "Wrong"}
        <small>{near ? "Close tie" : score(scores[guess])}</small>
      </span>
    </div>
  );
}

export const Strip = memo(function Strip({
  pairs,
  shifted,
}: {
  pairs: Pair[];
  shifted: boolean;
}) {
  return (
    <div className="rt-strip">
      {pairs.length === 0 ? (
        <span>Drawing practice digits…</span>
      ) : (
        pairs.map((p) => (
          <Raster
            key={p.id}
            pixels={shifted ? p.moved : p.clean}
            label={
              "Practice " +
              p.label +
              ", " +
              (shifted ? movement(p.x, p.y) : "usual position")
            }
          />
        ))
      )}
    </div>
  );
});
