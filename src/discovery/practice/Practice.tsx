import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, RotateCcw, Undo2 } from "lucide-react";
import { examples, type Drawing } from "../../model";
import type { AtlasInput } from "../../brain/Brain";
import type { Model } from "../story";
import { Pad, usePadButtons } from "../understand/Pad";
import "./practice.css";

const score = (n: number) => (n * 100).toFixed(1) + "%";
type PenProps = {
  model: Model;
  save: (input: AtlasInput) => void;
  active: boolean;
};

function TestPad({ model, save, active }: PenProps) {
  const [ink, draw] = useState<Drawing>([]);
  const reading = useMemo(() => model(ink, []), [model, ink]);
  const partial = reading.layers[0].filter(Boolean).length < 10;
  const host = usePadButtons(active);
  const blank = reading.blank;
  return (
    <div className="es-try" ref={host}>
      <div className="es-trybox">
        <div className="es-pad">
          <Pad ink={ink} draw={draw} label="Draw a number here" />
          {blank && <span>Draw here</span>}
        </div>
        <div className="es-own" role="status">
          <span>AI guess</span>
          <b>{blank ? "?" : reading.winner}</b>
          <span>
            {blank
              ? "Waiting for ink"
              : partial
                ? "Keep drawing"
                : score(reading.layers[3][reading.winner]) + " score"}
          </span>
        </div>
      </div>
      <div className="es-pen">
        <button onClick={() => draw(examples[9])}>Use sample 9</button>
        <button onClick={() => draw(ink.slice(0, -1))} disabled={blank}>
          <Undo2 size={16} /> Undo
        </button>
        <button onClick={() => draw([])} disabled={blank}>
          Clear
        </button>
      </div>
      <div className="es-inspect">
        {blank ? (
          <span>Try a single digit, from 0 to 9.</span>
        ) : (
          <a
            href="#digits"
            onClick={() => save({ ink, disabled: [], origin: "digits" })}
          >
            Look inside this guess <ArrowRight size={18} />
          </a>
        )}
      </div>
    </div>
  );
}

export function Practice({
  model,
  active,
  save,
  onRestart,
}: PenProps & { onRestart: () => void }) {
  return (
    <>
      <section className="es-own-section" data-beat="" tabIndex={-1}>
        <div className="es-wrap es-final">
          <div>
            <h2>
              Now try <em>yours.</em>
            </h2>
            <p>
              Draw a big 9 in the middle. Then clear it and draw one near the
              edge. Can you fool the same network?
            </p>
            <small>Your drawing stays in this tab.</small>
          </div>
          <TestPad model={model} active={active} save={save} />
        </div>
      </section>
      <div className="es-wrap es-links">
        <h2>Keep testing.</h2>
        <a href="#digits/retrain/9/2/0">
          <span>Can practice fix the mistake?</span>
          <span>
            Train two copies <ArrowUpRight />
          </span>
        </a>
        <a href="#academy">
          <span>Can you change a guess without moving the ink?</span>
          <span>
            Solve five puzzles <ArrowUpRight />
          </span>
        </a>
        <a href="#circuit">
          <span>Can a driver handle a track it’s never seen?</span>
          <span>
            Race cars <ArrowUpRight />
          </span>
        </a>
        <div>
          <button className="es-text" onClick={onRestart}>
            <RotateCcw size={16} /> Back to top
          </button>
          <a href="#explore">
            All six experiments <ArrowRight size={19} />
          </a>
        </div>
      </div>
    </>
  );
}
