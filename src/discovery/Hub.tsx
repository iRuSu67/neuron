import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, RotateCcw } from "lucide-react";
import { destinations, type Model } from "./story";
import type { AtlasInput } from "../brain/Brain";
import { examples, type Drawing, type Signal } from "../model";
import { walker } from "../arena/walker";
import { spawn, training, genome, random } from "../arena/physics";
import { Portrait } from "./Portrait";
import { Strokes, Wordmark } from "./Opening";
import { readProgress, lessons } from "../studio/lessons";

type Place = (typeof destinations)[number];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const Illustration = memo(function Illustration({
  id,
  ink,
  signal,
}: {
  id: Place["id"];
  ink: Drawing;
  signal: Signal;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (id !== "arena") return;
    const pen = canvas.current!.getContext("2d")!;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, 460, 330);
    pen.translate(255, 239);
    pen.scale(136, 136);
    // Use the real character at rest. No session, simulation or animation.
    walker(pen, spawn(genome(random(42))), training, 0);
  }, [id]);
  if (id === "arena")
    return (
      <canvas
        ref={canvas}
        className="ds-art"
        width="460"
        height="330"
        aria-hidden="true"
      />
    );
  const ice = "#80efff",
    fire = "#ffa467",
    paper = "#fffbef",
    night = "#111626",
    lilac = "#b49dff";
  return (
    <svg
      viewBox="0 0 460 330"
      className="ds-art"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === "digits" && (
        <>
          <g transform="translate(35 69) rotate(-9 86 94)">
            <rect width="158" height="188" rx="5" fill={paper} />
            <svg
              x="18"
              y="32"
              width="123"
              height="123"
              viewBox="-1 -1 14 14"
              color={night}
            >
              <Strokes ink={ink} />
            </svg>
          </g>
          {range(12).map((i) => (
            <path
              key={i}
              d={`M208 ${92 + i * 13} C268 ${92 + i * 13} 243 160 303 160`}
              stroke={i % 2 === 0 ? fire : ice}
              opacity=".6"
            />
          ))}
          <g transform="translate(280 90)">
            {signal.layers[0].map((value, i) => (
              <rect
                key={i}
                x={(i % 12) * 12}
                y={Math.floor(i / 12) * 12}
                width="10"
                height="10"
                rx="1"
                fill={ice}
                opacity={0.11 + 0.89 * value}
              />
            ))}
          </g>
        </>
      )}
      {id === "training" && (
        <>
          <circle cx="230" cy="165" r="135" fill={fire} opacity=".09" />
          <circle
            cx="230"
            cy="165"
            r="88"
            fill="#183848"
            stroke={paper}
            strokeWidth="4"
          />
          {[35, 62, 117, 138].map((radius, ring) =>
            range(6 + ring * 4).map((i) => {
              const a = (i * Math.PI * 2) / (6 + ring * 4) + ring * 0.95,
                x = 230 + Math.cos(a) * (radius + 7 * Math.sin(i * 18)),
                y = 165 + Math.sin(a) * (radius + 5 * Math.cos(i * 14));
              return ring < 2 ? (
                <circle key={i} cx={x} cy={y} r="9" fill={ice} />
              ) : (
                <rect
                  key={i}
                  x={x - 8}
                  y={y - 8}
                  width="16"
                  height="16"
                  fill={fire}
                />
              );
            }),
          )}
        </>
      )}
      {id === "academy" && (
        <g transform="translate(227 173)">
          {range(35).map((i) => (
            <path
              key={i}
              d="M0 -118v-22"
              transform={`rotate(${-125 + i * 7.35})`}
              stroke={i > 21 ? lilac : i > 11 ? ice : fire}
              strokeWidth={i % 5 === 0 ? 6 : 2}
            />
          ))}
          {range(18).map((i) => (
            <circle
              key={i}
              r={86 - i * 1.2}
              cy={i * 2 - 5}
              stroke={ice}
              opacity={0.17 + i * 0.045}
            />
          ))}
          <path d="M0 0l65 -76" stroke={paper} strokeWidth="9" />
          <circle r="23" fill={fire} stroke={night} strokeWidth="7" />
          <path
            d="M-35 113h18m34 0h18m-9-9v18"
            stroke={paper}
            strokeWidth="5"
          />
        </g>
      )}
      {id === "circuit" && (
        <g transform="rotate(39 230 165)">
          <path
            d="M99 -160V500M360 -160V500"
            stroke={paper}
            strokeWidth="8"
            opacity=".34"
            strokeDasharray="32 29"
          />
          {[-70, -36, 0, 36, 70].map((a) => (
            <g key={a} transform={"rotate(" + a + " 230 114)"}>
              <path
                d="M230 114V-62"
                stroke={ice}
                strokeWidth="3"
                opacity=".9"
              />
              <circle cx="230" cy="-38" r="6" fill={ice} />
            </g>
          ))}
          {[-50, 0, 50].map((x) => (
            <path
              key={x}
              d={"M" + (230 + x) + " 272V460"}
              stroke={fire}
              opacity=".6"
              strokeWidth="4"
            />
          ))}
          <rect
            x="161"
            y="80"
            width="138"
            height="197"
            rx="30"
            fill="#344359"
            stroke={night}
            strokeWidth="8"
          />
          <rect
            x="173"
            y="68"
            width="114"
            height="216"
            rx="29"
            fill={fire}
            stroke={night}
            strokeWidth="5"
          />
          <path
            d="M182 134Q230 114 278 134L263 173H197ZM184 245L195 213H265L276 245Q230 251 184 245"
            fill={night}
          />
          <path
            d="M189 89h20m42 0h20M184 266H276"
            stroke={paper}
            strokeWidth="10"
          />
          <path d="M166 276H294" stroke="#ba5538" strokeWidth="15" />
        </g>
      )}
    </svg>
  );
});

export function Hub({
  model,
  theme,
  trial,
  replay,
}: {
  replay: () => void;
  trial?: AtlasInput;
  model: Model;
  theme: React.ReactNode;
}) {
  const [index, pick] = useState<number | null>(null);
  const resume = trial?.ink.length ? trial : null;
  const ink = resume?.ink ?? examples[7];
  const signal = useMemo(
    () => model(ink, resume?.disabled ?? []),
    [model, ink, resume],
  );
  const own = resume && !examples.includes(ink);
  const four = useMemo(() => model(examples[4], []), [model]);
  const nine = useMemo(() => model(examples[9], []), [model]);
  const progress = useMemo(() => readProgress().length, []);
  const groups = ["How AI makes decisions", "How AI learns"];
  return (
    <main className="ds-hub">
      <div className="ds-bar">
        <div className="ds-sign">
          <Wordmark />
          <span>Interactive AI lab</span>
        </div>
        <div>
          <a
            className="ds-source"
            target="_blank"
            rel="noopener"
            href="https://github.com/iRuSu67/neuron"
          >
            GitHub <ArrowUpRight size={16} />
          </a>
          <a href="#story" onClick={replay}>
            <RotateCcw size={15} />
            Replay intro
          </a>
          {theme}
        </div>
      </div>
      <div className="ds-index">
        <div className="ds-index-heading">
          <h1>Pick an experiment</h1>
          <a className="ds-position" href="#digits/shift">
            <svg viewBox="0 0 52 24" width="52" height="24" aria-hidden="true">
              {[0, 1].map((i) => (
                <g key={i} transform={"translate(" + i * 28 + " 0)"}>
                  <rect width="24" height="24" fill="#122031" rx="2" />
                  {nine.layers[0].map(
                    (v, j) =>
                      v > 0 && (
                        <rect
                          key={j}
                          x={2 * ((j % 12) + 2 * i)}
                          y={2 * Math.floor(j / 12)}
                          width="1.8"
                          height="1.8"
                          fill={i ? "#ffaf72" : "#8ce8ee"}
                          opacity={v}
                        />
                      ),
                  )}
                </g>
              ))}
            </svg>
            Try other digits on the grid <ArrowRight size={17} />
          </a>
        </div>
        <p>
          {resume
            ? "Digits and Atlas share the same drawing and switches. Pick either to keep going."
            : "Start with Digits to test a guess, or train an AI in a race."}
        </p>
        <div className="ds-directory">
          {groups.map((group, gi) => (
            <div key={group}>
              <h2>{group}</h2>
              {destinations.slice(gi * 3, gi * 3 + 3).map((place, i) => {
                const n = gi * 3 + i;
                return (
                  <a
                    key={place.id}
                    href={"#" + place.id}
                    onMouseEnter={() => pick(n)}
                    onMouseLeave={() => pick(null)}
                    onFocus={() => pick(n)}
                    onBlur={() => pick(null)}
                    className={index === n ? "is-chosen" : ""}
                  >
                    <div className={"ds-print print-" + place.id}>
                      {place.id === "brain" ? (
                        <Portrait
                          model={model}
                          signal={resume ? signal : four}
                        />
                      ) : (
                        <Illustration id={place.id} signal={signal} ink={ink} />
                      )}
                    </div>
                    <div className="ds-brief">
                      <span className="ds-lab-name">{place.short}</span>
                      <strong>
                        {place.id === "digits" && own
                          ? "Continue your drawing"
                          : place.action}
                      </strong>
                      <p>
                        {resume && place.id === "digits"
                          ? `The AI reads ${signal.winner}. ${resume.disabled.length || "No"} ${resume.disabled.length === 1 ? "neuron" : "neurons"} switched off.`
                          : resume && place.id === "brain"
                            ? "Trace the signals behind the same guess."
                            : place.line}
                      </p>
                      {place.id === "academy" && progress > 0 && (
                        <small>
                          {progress} of {lessons.length} solved
                        </small>
                      )}
                    </div>
                    <ArrowRight className="ds-go" size={21} />
                  </a>
                );
              })}
            </div>
          ))}
        </div>
        <div className="ds-quick">
          <span>What happens if you switch off one neuron?</span>
          <a href="#intro">
            Quick demo <ArrowRight size={17} />
          </a>
        </div>
      </div>
    </main>
  );
}
