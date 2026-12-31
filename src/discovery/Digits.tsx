import { Why, InkSource } from "./understand/Why";
import { readNetwork } from "../brain/network";
import { usePlayback } from "./usePlayback";
import { Microscope } from "../Microscope";
import licenses from "../../THIRD_PARTY.txt?raw";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  ArrowRight,
  ArrowDown,
  ArrowLeft,
  Box,
  Undo2,
  CircleHelp,
  Pause,
  Play,
  RotateCcw,
  Power,
  Shuffle,
  Trash2,
  X,
  MoveHorizontal,
} from "lucide-react";
import { examples, type Drawing } from "../model";
import { Network } from "../Network";
import { PairEvidence } from "./understand/PairEvidence";
import { Pad, PixelGrid, usePadButtons } from "./understand/Pad";
import {
  pair,
  flipPair,
  compare,
  order,
  percent,
  suggest,
  unitName,
} from "./understand/compare";
import type { AtlasInput } from "../brain/Brain";
import type { Model } from "./story";
export function Digits({
  trial,
  save,
  model,
  active,
  help,
}: {
  trial: AtlasInput;
  save: (trial: AtlasInput) => void;
  model: Model;
  active: boolean;
  help: React.RefObject<HTMLDialogElement | null>;
}) {
  const { ink, disabled: muted, prior } = trial;
  const [lastSample, setSample] = useState(7);
  const sample = examples.includes(ink) ? examples.indexOf(ink) : lastSample;
  const setInk = (ink: Drawing) =>
    save({ ink, disabled: muted, origin: "digits" });
  const net = useMemo(() => readNetwork(model.weight), [model]);
  function mute(ids: number[]) {
    if (ids.length === muted.length && ids.every((id) => muted.includes(id)))
      return;
    save({ ink, disabled: ids, prior: muted, origin: "digits" });
  }
  const [showPair, expandPair] = useState(!!trial.fromLesson);
  useEffect(() => {
    if (active && trial.fromLesson) expandPair(true);
  }, [active, trial.fromLesson]);
  const [compareOpen, showComparison] = useState(false);
  const [bar, inspectBar] = useState<number | null>(null);
  const [selected, select] = useState(32);
  useEffect(() => {
    if (trial.selected != null) select(trial.selected);
  }, [trial.selected]);
  const [yaw, rotate] = useState(0);
  const [playing, play] = usePlayback();

  const display = useRef<HTMLDivElement>(null);
  const [nearPath, setNearPath] = useState(false);
  const hasInk = ink.length > 0;
  useEffect(() => {
    if (!active || !hasInk || !display.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setNearPath(entry.isIntersecting),
      { rootMargin: "96px" },
    );
    observer.observe(display.current);
    return () => observer.disconnect();
  }, [active, hasInk]);
  useEffect(() => {
    if (compareOpen)
      document
        .getElementById("dg-comparison")
        ?.scrollIntoView({ block: "nearest" });
  }, [compareOpen]);
  const pathHeading = useRef<HTMLHeadingElement>(null);

  const bench = usePadButtons(active);
  function showPath() {
    const heading = pathHeading.current;
    if (!heading?.getClientRects().length) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  }
  const full = useMemo(() => model(ink, []), [ink, model]);
  const signal = useMemo(
    () => (muted.length ? model(ink, muted) : full),
    [model, ink, muted, full],
  );
  const { winner, layers, blank } = signal;
  const off = muted.includes(selected);
  const layer = selected < 32 ? 1 : 2,
    index = selected < 32 ? selected : selected - 32;
  const paired = pair.every((id) => muted.includes(id));
  const togglePair = () => {
    mute(flipPair(muted));
    select(47);
  };
  const demo = () => {
    // The guide can also be opened after drawing or inspecting other units.
    select(47);
    expandPair(true);
    save({
      ink: blank ? examples[7] : ink,
      disabled: [...new Set([...muted, ...pair])],
      prior: muted,
      origin: "digits",
    });
    help.current?.close();
    window.scrollTo(0, 0);
  };
  const reset = () => {
    save({ ink: examples[7], disabled: [], origin: "digits" });
    select(32);
    rotate(0);
    showComparison(false);
    expandPair(false);
    inspectBar(null);
    setSample(7);
  };
  const next = () => {
    choose((sample + 3) % 10);
  };
  const toggle = (id: number) => {
    mute(muted.includes(id) ? muted.filter((n) => n !== id) : [...muted, id]);
    select(id);
  };
  const named = ink === examples[sample];
  const choose = (i: number) => {
    setSample(i);
    setInk(examples[i]);
    inspectBar(null);
  };
  const ranks = order(layers[3]);
  const changed = !!prior;
  const previous = useMemo(
    () => (prior ? model(ink, prior) : full),
    [prior, ink, model, full],
  );
  const second = winner === previous.winner ? ranks[1] : previous.winner;
  const small = !blank && layers[0].filter((v) => v > 0).length < 10;
  const tied = !blank && layers[3][winner] === layers[3][ranks[1]];
  const comparison = compare(previous, signal);
  const flipped = changed && previous.winner !== winner;
  const suggestion = useMemo(
    () =>
      active && !small && !flipped ? suggest(signal, model.fromPixels) : null,
    [signal, active, small, flipped, model],
  );
  const custom = !blank && !small && (!named || sample !== 7);
  const scorePanel = useRef<HTMLElement>(null);
  const scene = useRef<HTMLElement>(null);
  function findUnit(id: number) {
    select(id);
    rotate(0);
    const target = scene.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }
  const compareScores = () => {
    scorePanel.current
      ?.querySelector<HTMLButtonElement>(".dg-bars button[tabindex='0']")
      ?.focus({ preventScroll: true });
    scorePanel.current?.scrollIntoView({ block: "center" });
  };
  const changedIds = prior
    ? Array.from(new Set([...prior, ...muted])).filter(
        (i) => muted.includes(i) !== prior.includes(i),
      )
    : [];
  const undoSwitch = () => {
    if (prior) save({ ink, disabled: prior, origin: "digits" });
  };
  const lastId = changedIds.length === 1 ? changedIds[0] : null;
  const pairVisible = !blank && !small && (named || showPair);
  const lastMove =
    lastId !== null
      ? unitName(lastId) +
        (muted.includes(lastId) ? " is off. " : " is back on. ")
      : "";
  const hint = suggestion && (
    <button className="text dg-find" onClick={() => findUnit(suggestion.id)}>
      Find {unitName(suggestion.id).toLowerCase()} in layer{" "}
      {suggestion.id < 32 ? 1 : 2} <ArrowDown size={15} />
    </button>
  );
  const verdict = small
    ? "Even a dot gets a guess. Finish the digit before judging the result."
    : tied
      ? "The top scores tie. The lower digit wins the tie."
      : "The highest score wins. This AI learned from simulated handwriting. Even a high score can be wrong.";
  const atlas = (
    <a href="#brain">
      Trace this drawing in Atlas <ArrowRight size={16} />
    </a>
  );
  return (
    <>
      <main className="wrap digitsLab dg">
        <div className="dg-title">
          <div>
            <h1>Test an AI on handwriting</h1>
            <p>
              {blank
                ? "Draw one large digit from 0 to 9 in the center."
                : named && sample === 7
                  ? "Can you change the AI’s guess without changing the 7?"
                  : flipped
                    ? "Same drawing, new guess. See which signal made the difference."
                    : "Can you change the guess without touching the ink?"}
            </p>
          </div>
          <button
            aria-label="Reset experiment"
            title="Reset experiment"
            onClick={reset}
          >
            <RotateCcw size={17} /> <span>Reset experiment</span>
          </button>
        </div>
        <div className="dg-bench" ref={bench}>
          <section className="dg-ink">
            <h2>{named ? "Sample " + sample : "Your drawing"}</h2>
            <div className="pad">
              {active && (
                <Pad ink={ink} draw={setInk} label="Handwriting input" />
              )}
              {blank && <span>Draw here</span>}
            </div>
            <div className="dg-tools">
              <button
                className="text"
                disabled={named || blank}
                onClick={() => setInk(ink.slice(0, -1))}
                aria-label="Undo stroke"
              >
                <Undo2 size={16} /> Undo
              </button>
              <button
                className="text"
                disabled={blank}
                onClick={() => {
                  setInk([]);
                  inspectBar(null);
                  showComparison(false);
                }}
              >
                <Trash2 size={15} /> Clear
              </button>
            </div>
          </section>
          <section className="dg-guess">
            <h2>AI’s guess</h2>
            <div className="score" aria-live="polite" aria-atomic="true">
              <div className="dg-answer">
                <b key={winner}>{blank ? "–" : winner}</b>
                {active && !blank && (
                  <Why
                    model={model}
                    net={net}
                    signal={signal}
                    previous={previous}
                    inspect={(i) => findUnit(32 + i)}
                  />
                )}
              </div>
              <span>
                {blank ? (
                  "Waiting for ink"
                ) : (
                  <>
                    {changed || muted.length ? (
                      <>
                        {changed ? "Before" : "All on"}{" "}
                        <strong>{previous.winner}</strong>
                      </>
                    ) : (
                      "All neurons on"
                    )}
                  </>
                )}
              </span>
            </div>
            {!blank && (
              <div className="dg-rank">
                {[winner, second].map((i) => (
                  <div key={i}>
                    <span>{i}</span>
                    <div>
                      <i style={{ width: layers[3][i] * 100 + "%" }} />
                      {changed && (
                        <em
                          style={{ left: previous.layers[3][i] * 100 + "%" }}
                        />
                      )}
                    </div>
                    <span>{percent(layers[3][i])}</span>
                  </div>
                ))}
              </div>
            )}
            <button
              className="text dg-jump"
              onClick={showPath}
              disabled={blank}
            >
              See signal path <ArrowDown size={16} />
            </button>
          </section>
          <section className={"dg-story" + (custom ? " dg-personal" : "")}>
            {custom && (
              <div className="dg-trial">
                {flipped ? (
                  <button className="ds-primary" onClick={undoSwitch}>
                    <Undo2 size={17} /> Undo last switch
                  </button>
                ) : suggestion ? (
                  <button
                    className="ds-primary"
                    onClick={() => toggle(suggestion.id)}
                  >
                    <Power size={17} /> Switch off{" "}
                    {unitName(suggestion.id).toLowerCase()}
                  </button>
                ) : (
                  <button className="ds-primary" onClick={showPath}>
                    Inspect the network <ArrowDown size={17} />
                  </button>
                )}
              </div>
            )}
            {pairVisible && (
              <div
                className="dg-pair"
                role="group"
                aria-label="Hidden 2 signals"
              >
                {pair.map((id) => {
                  const silent = muted.includes(id);
                  const num = id === 32 ? "01" : "16";
                  return (
                    <button
                      key={id}
                      role="switch"
                      aria-checked={!silent}
                      aria-label={"Signal " + num}
                      disabled={blank}
                      onClick={() => toggle(id)}
                    >
                      <span>{num}</span>
                      <svg aria-hidden="true" viewBox="0 0 68 30">
                        <path d="M0 17H19 M49 17H68" />
                        <path d={silent ? "M19 17L47 4" : "M19 17H49"} />
                        <circle cx="19" cy="17" r="3.4" />
                        <circle cx="49" cy="17" r="3.4" />
                      </svg>
                      <span>{silent ? "Off" : "On"}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {blank ? (
              <button className="ds-primary" onClick={() => choose(7)}>
                Try the sample 7
              </button>
            ) : (
              pairVisible && (
                <button
                  className={custom ? "dg-both" : "ds-primary"}
                  onClick={togglePair}
                >
                  <Power size={18} />
                  {paired ? "Restore pair" : "Mute two neurons"}
                </button>
              )
            )}
            <div className="dg-reason" role="status">
              <p>
                {blank
                  ? "Or choose a sample below."
                  : changed
                    ? lastMove + comparison
                    : small
                      ? verdict
                      : custom
                        ? suggestion
                          ? suggestion.after.winner !== winner
                            ? "One switch can change the answer. Try it, then undo it to check."
                            : "No single switch changes the answer. This one weakens the lead."
                          : "No single active neuron lowers this score. Try another stroke."
                        : "Try each switch alone, then both together."}
              </p>
              {flipped ? (
                <button
                  className="text dg-find"
                  onClick={() => findUnit(lastId ?? selected)}
                >
                  {lastId === null
                    ? "See the switch in the network"
                    : "Find " +
                      unitName(lastId).toLowerCase() +
                      " in layer " +
                      (lastId < 32 ? 1 : 2)}{" "}
                  <ArrowDown size={15} />
                </button>
              ) : (
                (custom || changed) && hint
              )}
            </div>
            {!blank && (
              <div className="dg-note">
                {custom && !named && (
                  <button
                    className="text"
                    aria-expanded={showPair}
                    onClick={() => {
                      expandPair(!showPair);
                      showComparison(false);
                    }}
                  >
                    {showPair ? "Hide pair" : "Test a pair"}
                  </button>
                )}
                <span>{muted.length} of 48 off</span>
                {pairVisible && (
                  <button
                    className="text"
                    aria-expanded={compareOpen}
                    onClick={() => showComparison(!compareOpen)}
                  >
                    {compareOpen ? "Hide comparison" : "Compare 01 & 16"}
                  </button>
                )}
                {muted.length > 0 && (
                  <button className="text" onClick={() => mute([])}>
                    Restore all
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
        {compareOpen && pairVisible && active && (
          <PairEvidence model={model} muted={muted} ink={ink} />
        )}
        <div className="dg-samples">
          {!blank && (
            <button onClick={next}>
              <Shuffle size={16} /> Try another sample
            </button>
          )}
          <div>
            {examples.map((_, i) => (
              <button
                key={i}
                aria-label={"Sample " + i}
                aria-pressed={named && sample === i}
                onClick={() => choose(i)}
              >
                {i}
              </button>
            ))}
          </div>
          <span>Drawing stays in this tab.</span>
        </div>
        {!blank && (
          <div className="dg-atlas">
            {atlas}
            <a href="#digits/shift/current">
              Move this digit to test the guess <MoveHorizontal size={17} />
            </a>
          </div>
        )}
        {!blank && (
          <section className="dg-evidence" ref={scorePanel}>
            <div>
              <h2>Compare all ten scores</h2>
              <p>{verdict}</p>
              <button
                className="text"
                aria-label="About model scores"
                onClick={() => {
                  help.current!.showModal();
                  help.current!.scrollTop = 0;
                }}
              >
                <CircleHelp size={17} /> What do scores mean?
              </button>
            </div>
            <div>
              <div
                className="dg-bars"
                role="group"
                aria-label="Score for each digit. Use left and right arrows to compare."
              >
                {layers[3].map((v, i) => (
                  <button
                    key={i}
                    type="button"
                    title={i + " · " + percent(v)}
                    aria-label={"Digit " + i + " scores " + percent(v)}
                    aria-pressed={bar === i}
                    tabIndex={i === (bar ?? winner) ? 0 : -1}
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight")
                        return;
                      e.preventDefault();
                      const next = (i + (e.key === "ArrowLeft" ? 9 : 1)) % 10;
                      inspectBar(next);
                      e.currentTarget.parentElement
                        ?.querySelectorAll("button")
                        [next].focus();
                    }}
                    className={i === winner ? "best" : ""}
                    onClick={() => inspectBar(bar === i ? null : i)}
                  >
                    <span>
                      <i style={{ height: v * 100 + "%" }} />
                      {muted.length > 0 && (
                        <em style={{ bottom: full.layers[3][i] * 100 + "%" }} />
                      )}
                    </span>
                    {i}
                  </button>
                ))}
              </div>

              <p aria-live="polite">
                {bar !== null ? (
                  <>
                    Digit {bar} ·{" "}
                    {muted.length > 0 && (
                      <>All on {percent(full.layers[3][bar])} → now </>
                    )}
                    {percent(layers[3][bar])}{" "}
                    {bar !== winner &&
                    layers[3][bar] !== layers[3][winner] &&
                    percent(layers[3][bar]) === percent(layers[3][winner])
                      ? " · Rounded scores can look tied."
                      : ""}
                  </>
                ) : (
                  <>
                    Select a bar for its value.
                    {muted.length > 0 ? " Lines show all signals on." : ""}
                  </>
                )}
              </p>
            </div>
          </section>
        )}
        {!blank && (
          <>
            <div className="dg-next">
              <h2 ref={pathHeading} tabIndex={-1}>
                How the AI reads this drawing
              </h2>
              <div>
                <PixelGrid values={layers[0]} />
                <p>
                  Each of the 144 squares measures ink. Two layers of neurons
                  turn those readings into ten scores. Brighter dots send
                  stronger signals.
                </p>
              </div>
            </div>
            <section
              className="visual"
              ref={scene}
              tabIndex={-1}
              aria-label="Selected neuron and signal path"
            >
              <div className="top">
                <h2>Signal path</h2>

                <div className="actions">
                  <button
                    aria-label="Rotate network left"
                    title="Rotate left"
                    disabled={yaw <= -0.55}
                    onClick={() => rotate(Math.max(-0.55, yaw - 0.2))}
                  >
                    <ArrowLeft />
                  </button>
                  <button
                    aria-label="Rotate network right"
                    title="Rotate right"
                    disabled={yaw >= 0.45}
                    onClick={() => rotate(Math.min(0.45, yaw + 0.2))}
                  >
                    <ArrowRight />
                  </button>
                  <button
                    title={
                      playing
                        ? "Pause signal animation"
                        : "Play signal animation"
                    }
                    aria-label={playing ? "Pause animation" : "Play animation"}
                    onClick={() => play(!playing)}
                  >
                    {playing ? <Pause /> : <Play />}
                  </button>
                  <button
                    title="Reset rotation"
                    aria-label="Reset rotation"
                    onClick={() => rotate(0)}
                  >
                    <Box />
                  </button>
                </div>
              </div>
              <div ref={display} className="display">
                {active && nearPath ? (
                  <Network
                    signal={signal}
                    selected={selected}
                    select={select}
                    playing={playing && active}
                    yaw={yaw}
                    rotate={rotate}
                  />
                ) : (
                  <div className="dg-placeholder" />
                )}
                <div className="labels">
                  {["Ink", "Mix pixels", "Mix signals", "Guess " + winner].map(
                    (name, i) => (
                      <div key={name}>
                        <b>{name}</b>
                        <small>
                          {layers[i].length}{" "}
                          {i === 0 ? "pixels" : i === 3 ? "scores" : "neurons"}
                        </small>
                      </div>
                    ),
                  )}
                </div>
                <div className="hint">
                  <MoveHorizontal size={16} /> Drag to rotate <span>·</span> Tap
                  a neuron in the middle
                </div>
              </div>
              <div className="inspector">
                <div className="arrows">
                  <button
                    aria-label="Previous neuron"
                    onClick={() => select((selected + 47) % 48)}
                  >
                    <ArrowLeft />
                  </button>
                  <button
                    aria-label="Next neuron"
                    onClick={() => select((selected + 1) % 48)}
                  >
                    <ArrowRight />
                  </button>
                </div>
                <div>
                  <small>Layer {layer}</small>
                  <select
                    aria-label="Select neuron"
                    value={selected}
                    onChange={(e) => select(+e.target.value)}
                  >
                    {[1, 2].map((l) => (
                      <optgroup key={l} label={"Layer " + l}>
                        {layers[l].map((_, i) => {
                          const id = l === 1 ? i : i + 32;
                          return (
                            <option key={id} value={id}>
                              {unitName(id)}
                            </option>
                          );
                        })}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div className="metric">
                  <small title="Compared with the strongest neuron in this layer">
                    This neuron
                  </small>
                  <strong>
                    {Math.round(
                      (layers[layer][index] * 100) /
                        Math.max(1e-9, ...layers[layer]),
                    )}
                    %
                  </strong>
                </div>
                <div className="dg-current" role="status">
                  <small>AI’s guess</small>
                  <strong>
                    {changed && previous.winner !== winner
                      ? previous.winner + " → " + winner
                      : winner}
                  </strong>
                </div>
                <button
                  className={off ? "on switch" : "switch"}
                  onClick={() => toggle(selected)}
                >
                  <Power size={15} />
                  {off ? "Restore" : "Mute"}
                </button>
              </div>
              <div className="dg-caption">
                <span>
                  {changed && prior.includes(selected) !== off
                    ? comparison
                    : off
                      ? "This neuron is muted. Restore it to bring its signal back."
                      : layers[layer][index] === 0
                        ? "This neuron is already quiet. Muting it alone will have no effect."
                        : "Strength compares this signal with the strongest in its layer. Turn it off to test its effect."}
                </span>

                {changed && (
                  <button className="text" onClick={compareScores}>
                    Compare scores ↑
                  </button>
                )}
                {suggestion && selected !== suggestion.id && !flipped && (
                  <button
                    className="text"
                    onClick={() => findUnit(suggestion.id)}
                  >
                    Find {unitName(suggestion.id).toLowerCase()} · layer{" "}
                    {suggestion.id < 32 ? 1 : 2}
                  </button>
                )}
                {muted.length > 0 && (
                  <button className="text" onClick={() => mute([])}>
                    Restore all neurons
                  </button>
                )}
              </div>
              {layer === 1 && (
                <InkSource net={net} signal={signal} index={index} />
              )}
              <Microscope weight={model.weight} signal={signal} id={selected} />
            </section>
            <div className="dg-notes">
              <span>
                Only some connections are shown. Dots show the direction of
                travel.
              </span>
            </div>
          </>
        )}
      </main>
      {active && (
        <dialog ref={help} aria-labelledby="title" className="ds-guide">
          <button
            aria-label="Close guide"
            onClick={() => help.current?.close()}
          >
            <X size={19} />
          </button>
          <h2 id="title">How does the AI pick a digit?</h2>
          <p>
            The AI splits 100% across ten possible digits. The highest score
            wins. Even a high score can be wrong. This model learned from
            computer-generated handwriting.
          </p>
          <h3>Change the guess, keep the ink</h3>
          <p>
            {blank
              ? "Try the sample 7, or close this guide and draw a large digit in the center."
              : "You can test the drawing on the pad. The first stroke replaces a sample. Clear starts a new drawing."}{" "}
            The suggested switch is tested on your drawing. It favors a change
            of guess, then the biggest drop in the current score. Use Test a
            pair to compare two fixed neurons in layer 2.{" "}
            <strong>Mute two neurons</strong> turns off signals 01 and 16.
            Choose <strong>Compare 01 &amp; 16</strong> to test them separately.
          </p>
          <button className="example" onClick={demo}>
            Run the two-neuron experiment <ArrowRight size={16} />
          </button>
          <h3>What changed?</h3>
          <p>
            Compare <strong>AI’s guess</strong> with <strong>Before</strong>{" "}
            after each switch. If they match, check the bars. A score can change
            without a new winner. <strong>Restore pair</strong> switches both
            signals back on. The marks on the two bars show scores before the
            last switch. Atlas shares the same ink and switches in this tab.
          </p>
          <details>
            <summary>How a drawing becomes ten scores</summary>
            <p>
              The AI reads a grid of 12 × 12 ink values. Two layers of neurons
              combine them using learned weights. Each neuron sends a positive
              value or zero to the next layer. Disabling a neuron sets its
              signal to zero and runs the calculation again.
            </p>
            <p>
              Choose See signal path to inspect a neuron. Brighter neurons send
              stronger signals within each layer. The diagram shows some of the
              connections. Moving dots illustrate signal direction. Your drawing
              stays in this tab.
            </p>
          </details>
          <details>
            <summary>Software and font licenses</summary>
            <pre>{licenses}</pre>
          </details>
        </dialog>
      )}
    </>
  );
}
