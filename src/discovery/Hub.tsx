import { memo, useMemo, useState } from "react";
import { ArrowUpRight, RotateCcw } from "lucide-react";
import { destinations, type Model } from "./story";
import { examples, type Signal } from "../model";
import { Portrait } from "./Portrait";
import { Strokes, Wordmark } from "./Opening";
import { readProgress, lessons } from "../studio/lessons";

type Place = (typeof destinations)[number];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const Illustration = memo(function Illustration({
  id,
  signal,
}: {
  id: Place["id"];
  signal: Signal;
}) {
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
              <Strokes ink={examples[7]} />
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
        <g transform="translate(230 170) skewX(-20) scale(1 .81) rotate(-45)">
          {[1, -1].map((s) => (
            <g key={s}>
              {range(80).map((i) => {
                const a = i * 0.074,
                  r = 12 + 2 * i,
                  x = s * Math.cos(a) * r,
                  y = s * Math.sin(a) * r;
                return (
                  <g key={i} fill={s > 0 ? ice : fire}>
                    {[0, 1, 2, 3, 4].map((j) => (
                      <circle
                        key={j}
                        cx={x}
                        cy={y - j * 11}
                        r={j === 4 ? 5 : 3}
                        opacity={j === 4 ? 1 : 0.09 * (j + 1)}
                      />
                    ))}
                  </g>
                );
              })}
            </g>
          ))}
        </g>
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
      {id === "brain" && (
        <g transform="translate(214 157)">
          {range(19).map((i) => (
            <path
              key={i}
              d="M0 -62C46 -162 146 -65 163 -5S143 95 52 68L78 126 26 75C-62 115 -183 61 -151 -5S-68 -155 0 -62Z"
              stroke={i % 2 === 0 ? ice : lilac}
              transform={`rotate(${i * 0.7}) scale(${1 - i * 0.03})`}
              strokeWidth={5}
            />
          ))}
        </g>
      )}
      {id === "circuit" && (
        <g transform="rotate(-28 220 160)">
          {[-67, 68].map((x) => (
            <path
              key={x}
              d={`M${x + 205} 450V-120`}
              stroke={paper}
              strokeWidth="3"
              strokeDasharray="10 15"
              opacity=".35"
            />
          ))}
          {range(5).map((i) => (
            <g key={i} transform={`rotate(${i * 29 - 58} 206 150)`}>
              <path d="M206 150V-30" stroke={ice} strokeWidth="2" />
              <circle cx="206" cy="31" r="4" fill={ice} />
            </g>
          ))}
          {range(13).map((i) => (
            <path
              key={i}
              d={`M${176 + i * 5} 211v${103 + (i % 4) * 17}`}
              stroke={fire}
              strokeWidth="2"
              opacity=".75"
            />
          ))}
          <rect x="171" y="130" width="70" height="111" rx="20" fill={fire} />
          <path
            d="M180 164Q206 151 232 164L225 182H187ZM180 214H232L228 230H184"
            fill={night}
          />
          <path d="M197 133h18m-17 8h16" stroke={paper} strokeWidth="4" />
        </g>
      )}
      {id === "arena" && (
        <>
          {range(5).map((i) => (
            <g
              key={i}
              transform={`translate(${-130 + i * 50} 0)`}
              opacity={i === 4 ? 1 : 0.1 + i * 0.065}
            >
              <g stroke={i === 4 ? fire : ice} strokeWidth="13">
                <path
                  d={`M127 135L${139 - i * 12} 205 ${68 + i * 6} 272h25M215 130L${201 + i * 16} 200 ${210 + i * 14} 272h25`}
                />
              </g>
              <rect
                x="100"
                y="98"
                width="153"
                height="57"
                rx="20"
                fill={ice}
                transform="rotate(-7 176 127)"
              />
              {[128, 213].map((x) => (
                <circle
                  key={x}
                  cx={x}
                  cy={x === 128 ? 132 : 123}
                  r="13"
                  fill={night}
                  stroke={paper}
                  strokeWidth="4"
                />
              ))}
            </g>
          ))}
          <path d="M29 285H427" stroke={paper} strokeWidth="2" />
        </>
      )}
    </svg>
  );
});

export function Hub({
  model,
  theme,
}: {
  model: Model;
  theme: React.ReactNode;
}) {
  const [index, pick] = useState(0);
  const chosen = destinations[index];
  const signal = useMemo(() => model(examples[7], []), [model]);
  const four = useMemo(() => model(examples[4], []), [model]);
  const progress = useMemo(() => readProgress().length, []);
  return (
    <main className="ds-hub">
      <div className="ds-bar">
        <Wordmark />
        <div>
          <a
            className="ds-source"
            target="_blank"
            rel="noopener"
            href="https://github.com/iRuSu67/neuron"
          >
            GitHub <ArrowUpRight size={16} />
          </a>
          <a href="#intro">
            <RotateCcw size={15} /> Replay intro
          </a>
          {theme}
        </div>
      </div>
      <div className="ds-index">
        <div className="ds-cover">
          <div className="ds-kicker">Interactive AI field guide</div>
          <h1>
            Pick an <em>experiment.</em>
          </h1>
          <div className="ds-plate" key={chosen.id}>
            <div aria-hidden="true" className="ds-figure">
              Fig. 0{index + 1}　 /　{chosen.title}
            </div>
            {chosen.id === "brain" ? (
              <Portrait model={model} signal={four} />
            ) : (
              <Illustration id={chosen.id} signal={signal} />
            )}
            <a href={"#" + chosen.id}>
              {chosen.next}
              <ArrowUpRight size={24} />
            </a>
          </div>
        </div>
        <div className="ds-directory">
          {destinations.map((place, i) => (
            <a
              key={place.id}
              href={"#" + place.id}
              onMouseEnter={() => pick(i)}
              onFocus={() => pick(i)}
              className={i === index ? "is-chosen" : ""}
            >
              <span className="ds-no">0{i + 1}</span>
              <Illustration id={place.id} signal={signal} />
              <div>
                <span>
                  {place.title}
                  {place.id === "academy" &&
                    progress > 0 &&
                    ` · ${progress}/${lessons.length} solved`}
                </span>
                <strong>{place.action}</strong>
                <p>{place.line}</p>
              </div>
              <ArrowUpRight className="ds-go" />
            </a>
          ))}
        </div>
      </div>
    </main>
  );
}
