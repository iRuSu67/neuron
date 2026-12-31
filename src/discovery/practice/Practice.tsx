import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
  Undo2,
  Pencil,
  Minus,
  Plus,
} from "lucide-react";
import { print, extend, settle } from "./ink";
import { examples, type Drawing, type Signal } from "../../model";
import type { AtlasInput } from "../../brain/Brain";
import { score } from "../../brain/network";
import type { Model } from "../story";
import { usePadButtons } from "../understand/Pad";
import {
  mask,
  resize,
  same,
  runSearch,
  snapshot,
  threshold,
  type Report,
  type Square,
} from "./cover";
import { Findings, dimension } from "./Findings";
import { Sheet, Table } from "./Paper";
import "./practice.css";

type PenProps = {
  model: Model;
  save: Dispatch<SetStateAction<AtlasInput | undefined>>;
  paper: RefObject<Drawing>;
  active: boolean;
};

type View = { square: Square; lifted: boolean; manual: boolean };
type Trial = {
  covering: boolean;
  view: View;
  before?: View;
  best?: number;
  missed: boolean;
  request?: "hint" | "show";
  report?: Report;
};
const initial: Trial = {
  covering: false,
  view: { square: { size: 4, row: 4, col: 5 }, lifted: false, manual: false },
  missed: false,
};

function Reading({
  original,
  current,
  covering,
  partial,
  tentative,
}: {
  original: Signal;
  current: Signal;
  covering: boolean;
  partial: boolean;
  tentative: boolean;
}) {
  const w = original.winner;
  const start = original.layers[3][w];
  const now = current.layers[3][w];
  return (
    <div className="es-own" role="status" aria-atomic="true">
      <span>
        {!current.blank && (partial || tentative) ? "Early guess" : "AI guess"}
      </span>
      <b>{current.blank ? "?" : current.winner}</b>
      <span>
        {current.blank
          ? original.blank
            ? "Waiting for ink"
            : "No ink left"
          : partial
            ? "Keep drawing"
            : score(current.layers[3][current.winner]) + " score"}
      </span>
      {covering && (
        <div className="es-baseline">
          <div>Score for {w}</div>
          <div className="es-meter" aria-hidden="true">
            <span style={{ width: now * 100 + "%" }} />
            <i style={{ left: start * 100 + "%" }} />
          </div>
          <div>
            {score(start)} → {current.blank ? "—" : score(now)}
          </div>
        </div>
      )}
    </div>
  );
}

function Investigation({ model, active, save, paper }: PenProps) {
  const [mark, setMark] = useState(() => print([]));
  const { ink, pixels } = mark;
  const history = useRef<Drawing[]>([]);
  const [trial, update] = useState(initial);
  const [drag, preview] = useState<Square | null>(null);
  const host = usePadButtons(active);
  const { covering, view, request, report, missed, best } = trial;
  const source = useMemo(() => snapshot(model, pixels), [model, pixels]);
  const { original, count } = source;
  const partial = count < threshold;
  // Expose the original only. A partial doodle must not replace the first
  // example in Explore, and a cover is never part of the drawing.
  useLayoutEffect(() => {
    if (!mark.draft) paper.current = partial ? [] : ink;
  }, [mark.draft, paper, partial, ink]);
  const { row, col, size } = drag ?? view.square;
  const square = useMemo(() => ({ row, col, size }), [row, col, size]);
  const lifted = !drag && view.lifted;
  const cut = useMemo(
    () => (covering && !lifted ? mask(source, square) : null),
    [covering, lifted, source, square],
  );
  const current = useMemo(
    () => (cut?.removed ? model.fromPixels(cut.pixels, []) : original),
    [model, cut, original],
  );
  const changed = !!cut?.valid && current.winner !== original.winner;
  const matched = best !== undefined && best === report?.minimum;
  const keyboardTarget = useRef<string | null>(null);
  const returnToPaper = useRef(false);
  function focusAfter(selector: string) {
    if (document.activeElement?.matches(":focus-visible"))
      keyboardTarget.current = selector;
  }
  useLayoutEffect(() => {
    if (returnToPaper.current) {
      const paper = host.current?.querySelector<HTMLElement>(".es-pad");
      if (paper && paper.getBoundingClientRect().top < 80) {
        const section = host.current!;
        const fits =
          paper.getBoundingClientRect().bottom -
            section.getBoundingClientRect().top +
            100 <
          innerHeight;
        (fits ? section : paper).scrollIntoView({
          block: "start",
          behavior: "instant",
        });
      }
      returnToPaper.current = false;
    }
    if (!keyboardTarget.current) return;
    const next = host.current?.querySelector<HTMLElement>(
      keyboardTarget.current,
    );
    if (next) {
      next.focus({ preventScroll: true });
      const r = next.getBoundingClientRect();
      if (r.top < 80 || r.bottom > innerHeight)
        next.scrollIntoView({ block: "nearest" });
      keyboardTarget.current = null;
    }
  });

  function change(next: Drawing) {
    setMark(print(next));
    update(initial);
    preview(null);
  }
  function sketch(next: Drawing) {
    setMark((previous) => extend(previous, next));
    update(initial);
  }
  function remember() {
    history.current.push(ink);
  }
  function switchMode() {
    returnToPaper.current = covering;
    setMark(settle);
    focusAfter(covering ? ".es-pad" : ".es-table svg");
    preview(null);
    update((t) => ({ ...t, covering: !t.covering, request: undefined }));
  }
  function move(at: Square) {
    preview(null);
    update((t) => ({
      ...t,
      request: undefined,
      view: {
        square: at,
        lifted: false,
        manual: t.view.manual || !t.before || !same(t.view.square, at),
      },
    }));
  }
  function ask(request: Trial["request"]) {
    focusAfter(".es-findings button, .es-proof summary");
    update((t) => ({ ...t, request }));
  }
  function lift() {
    preview(null);
    update((t) => ({
      ...t,
      request: undefined,
      view: { ...t.view, lifted: !t.view.lifted },
    }));
  }
  function show(t: Trial, at: Square): Trial {
    return {
      ...t,
      before: t.before ?? t.view,
      view: { square: at, lifted: false, manual: false },
    };
  }
  // Credit a settled hand placement only. A preview may still be cancelled.
  useLayoutEffect(() => {
    if (!drag && view.manual && changed && size < (best ?? Infinity))
      update((t) => ({ ...t, best: size }));
  }, [drag, view, changed, size, best]);
  useLayoutEffect(() => {
    if (!request) {
      keyboardTarget.current = null;
      return;
    }
    if (!active) {
      update((t) => ({ ...t, request: undefined }));
      return;
    }
    return runSearch(model, source, (result) => {
      update((t) => {
        if (t.request !== request || !t.covering) return t;
        const next = { ...t, report: result, request: undefined };
        return result.chosen && (request === "show" || !result.minimum)
          ? show(next, result.chosen)
          : next;
      });
    });
  }, [request, active, model, source]);

  function inspect() {
    // Retain existing switches when replacing a previous drawing.
    save((prior) => ({
      ink,
      disabled: prior?.disabled ?? [],
      prior: prior?.prior,
      origin: "digits",
    }));
  }

  const feedback = !covering
    ? original.blank
      ? "Use your finger, a mouse or the sample."
      : partial
        ? "Add a longer stroke to test a cover."
        : missed
          ? "You said it missed. Even a high score can be wrong."
          : `The AI reads ${original.winner}. A high score can still be wrong.`
    : !cut
      ? missed
        ? "Original restored. You said this guess was wrong."
        : "Original restored. Put it back or tap a new spot."
      : !cut.removed
        ? "No ink covered. Slide the square over a stroke."
        : !cut.valid
          ? `Too much hidden. Leave 10 inked cells. Only ${cut.left} left.`
          : changed
            ? `It changed! ${original.winner} → ${current.winner} with ${cut.removed} inked ${cut.removed === 1 ? "cell" : "cells"} hidden.`
            : `Still ${original.winner} with ${cut.removed} inked ${cut.removed === 1 ? "cell" : "cells"} hidden. Try another spot.`;

  return (
    <div className="es-wrap es-final" ref={host}>
      <div className="es-invite">
        <h2>
          Change its <em>guess.</em>
        </h2>
        <p>
          {covering ? (
            <>
              Tap or slide the square. How little can you hide and still change
              the AI’s guess?
            </>
          ) : (
            <>
              Draw a big 9 or any digit. Can you change the AI’s guess by
              covering part of it?
            </>
          )}
        </p>
      </div>
      <div className="es-work-area">
        <div className="es-work">
          <div className="es-trybox">
            {covering ? (
              <Table
                active={active}
                pixels={cut?.pixels ?? source.pixels}
                square={square}
                lifted={lifted}
                preview={preview}
                move={move}
                lift={lift}
              />
            ) : (
              <Sheet
                ink={ink}
                active={active}
                draw={sketch}
                begin={remember}
                abandon={() => history.current.pop()}
                finish={() => setMark(settle)}
              />
            )}
            <Reading
              original={original}
              current={current}
              partial={partial}
              tentative={!!cut && cut.left < threshold}
              covering={covering}
            />
          </div>
          {covering ? (
            <div className="es-tools">
              <div className="es-scale">
                <button
                  aria-label="Smaller square"
                  disabled={size === 1}
                  onClick={() => move(resize(square, -1))}
                >
                  <Minus size={20} />
                </button>
                <span>{dimension(size)}</span>
                <button
                  aria-label="Larger square"
                  disabled={size === 11}
                  onClick={() => move(resize(square, 1))}
                >
                  <Plus size={20} />
                </button>
              </div>
              <button className="es-text" onClick={lift}>
                {lifted ? "Put back" : "Uncover"}
              </button>
            </div>
          ) : (
            <div className="es-pen">
              <button
                onClick={() => {
                  remember();
                  change([...examples[9]]);
                }}
              >
                Use sample 9
              </button>
              <button
                disabled={!history.current.length}
                onClick={() => change(history.current.pop() ?? [])}
              >
                <Undo2 size={16} /> Undo
              </button>
              <button
                disabled={original.blank}
                onClick={() => {
                  remember();
                  change([]);
                }}
              >
                Clear
              </button>
            </div>
          )}
          <div className="es-notice" role="status">
            {feedback}
          </div>
          {!covering && (
            <div className="es-keydraw">
              Use arrows to aim. Press space to start a stroke, then space again
              to lift.
            </div>
          )}
          {covering && (
            <div className="es-byhand">
              {best ? (
                <strong>
                  {matched
                    ? changed && view.manual && size === best && !drag
                      ? "You matched the minimum"
                      : "Your best by hand (minimum)"
                    : "Your smallest by hand"}{" "}
                  · {dimension(best)}
                </strong>
              ) : (
                <span>
                  The square hides ink from the AI. Leave 10 or more inked
                  cells.
                </span>
              )}
              <span className="es-keys">
                Focus the grid · arrows move · + / − resize · space lifts
              </span>
            </div>
          )}
        </div>
      </div>
      <div className="es-choices">
        {!covering ? (
          <div className="es-line">
            <button
              className="es-action"
              disabled={partial}
              onClick={switchMode}
            >
              <i className="es-swatch" />
              Cover part of it
            </button>
            {!partial && (
              <button
                className="es-text es-miss"
                aria-pressed={missed}
                onClick={() => update((t) => ({ ...t, missed: !t.missed }))}
              >
                {missed ? "Undo “miss”" : "Wrong guess?"}
              </button>
            )}
          </div>
        ) : (
          <>
            {!report ? (
              <div className="es-line">
                <button
                  className="es-action"
                  disabled={!!request}
                  onClick={() => ask("show")}
                >
                  {request ? "Testing spots…" : "Find smallest cover"}
                </button>
                <button
                  className="es-text"
                  disabled={!!request}
                  onClick={() => ask("hint")}
                >
                  Size hint only
                </button>
              </div>
            ) : (
              <Findings
                report={report}
                source={source}
                matched={matched}
                reveal={!!trial.before}
                selected={!lifted ? square : null}
                choose={(at) => {
                  if (!trial.before) focusAfter(".es-spot");
                  preview(null);
                  update((t) => show(t, at));
                }}
                undo={() => {
                  focusAfter(".es-findings .es-action");
                  preview(null);
                  update((t) => ({ ...t, view: t.before!, before: undefined }));
                }}
              />
            )}
            <button className="es-text es-edit" onClick={switchMode}>
              <Pencil size={16} />
              Back to drawing
            </button>
          </>
        )}
      </div>
      <div className="es-inspect">
        <span>Your ink stays in this tab. The AI doesn’t train on it.</span>
        {!original.blank && (
          <a href="#digits" onClick={inspect}>
            Inspect the original in Digits <ArrowRight size={18} />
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
  paper,
}: PenProps & { onRestart: () => void }) {
  return (
    <>
      <section className="es-own-section" data-beat="" tabIndex={-1}>
        <Investigation
          paper={paper}
          model={model}
          active={active}
          save={save}
        />
      </section>
      <div className="es-wrap es-links">
        <h2>What would you try next?</h2>
        <a href="#digits/retrain/9/2/0">
          <span>Could more practice fix the shifted 9?</span>
          <span>
            Train two copies on sample digits <ArrowUpRight />
          </span>
        </a>
        <a href="#academy">
          <span>Turn the dial. Can you get one neuron to 0.70?</span>
          <span>
            Solve five puzzles <ArrowUpRight />
          </span>
        </a>
        <a href="#training">
          <span>Can the AI tell circles from squares on a new map?</span>
          <span>
            Teach it to sort shapes <ArrowUpRight />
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
