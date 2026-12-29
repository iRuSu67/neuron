import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowRight,
  Boxes,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Expand,
  Minimize,
  Minus,
  Navigation,
  Orbit,
  Pause,
  PenLine,
  Play,
  Plus,
  RotateCcw,
  Route,
  Waypoints,
  X,
  SkipBack,
  SkipForward,
  ArrowUp,
  ArrowDown,
  Leaf,
} from "lucide-react";
import { examples, loadModel, type Drawing } from "../model";
import {
  expand,
  forward,
  readNetwork,
  names,
  colors,
  maskId,
  score,
  label,
  trace,
  weightAt,
  type Unit,
} from "./network";
import { layout, scene } from "./anatomy";
import { createViewer, type Mode } from "./viewer";
import { Guide, InputEditor, Inspector, Pixels } from "./Panels";
import "./brain.css";

type Model = Awaited<ReturnType<typeof loadModel>>;
const format = (n: number) => n.toLocaleString("en-US");
const modes = [
  ["Orbit", Orbit],
  ["Fly", Navigation],
  ["Tour", Route],
] as const;
const steps = [
  ["The drawing", "Each cyan light reads one square of ink."],
  ["Finding patterns", "The first layer combines pixels into signals."],
  ["Mixing clues", "The next layer combines those signals again."],
  ["Choosing a digit", "Ten scores compete. The largest one wins."],
  ["The whole network", "The brain shape is a map of this calculation."],
];
export type AtlasInput = { ink: Drawing; disabled: number[] };
export function Brain({
  active,
  entry,
}: {
  active: boolean;
  entry?: AtlasInput;
}) {
  const [model, setModel] = useState<Model | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!active || model) return;
    let live = true;
    loadModel().then(
      (m) => {
        if (live) setModel(() => m);
      },
      () => {
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [active, model]);
  if (!model)
    return active ? (
      <main className="brain-page">
        <p role="status">
          {failed
            ? "Couldn’t load the local digit model. Check WebAssembly support."
            : "Opening neural atlas…"}
        </p>
      </main>
    ) : null;
  return <Atlas active={active} model={model} entry={entry} />;
}

function Atlas({
  active,
  model,
  entry,
}: {
  active: boolean;
  model: Model;
  entry?: AtlasInput;
}) {
  const page = useRef<HTMLElement>(null),
    viewport = useRef<HTMLDivElement>(null),
    pin = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    viewer = useRef<ReturnType<typeof createViewer> | null>(null);
  const [panel, setPanel] = useState<"help" | "input" | null>(null);
  const [math, showMath] = useState(false);
  const [menu, setMenu] = useState(false),
    [low, setLow] = useState(false),
    [renderer, setRenderer] = useState("");
  const [mode, setMode] = useState<Mode>("Orbit"),
    [fraction, progress] = useState(0);
  const [paused, pause] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [full, fullscreen] = useState(false);
  const [large, setLarge] = useState(false),
    [ink, setInk] = useState<Drawing>(examples[4]);
  const [disabled, mute] = useState<number[]>([]),
    [unit, select] = useState<Unit | null>(null),
    [preview, mark] = useState<Unit | null>(null);
  const imported = useRef<AtlasInput>(undefined);
  const trained = useMemo(() => readNetwork(model.weight), [model]);
  const net = useMemo(
    () => (large ? expand(trained) : trained),
    [trained, large],
  );
  const graph = useMemo(() => layout(net), [net]);
  const fullSignal = useMemo(() => model(ink, []), [model, ink]);
  const base = useMemo(
    () => (large ? forward(net, fullSignal.layers[0], []) : fullSignal),
    [large, net, fullSignal],
  );
  const signal = useMemo(
    () =>
      !disabled.length
        ? base
        : large
          ? forward(net, base.layers[0], disabled)
          : model(ink, disabled),
    [model, ink, base, net, large, disabled],
  );
  const path = useMemo(() => trace(net, signal), [net, signal]);
  const picked = unit ?? path.at(-2) ?? { layer: 3, index: signal.winner };
  const data = useMemo(
    () => scene(net, graph, signal, unit),
    [net, graph, signal, unit],
  );
  const focus = !!unit;
  const guided = mode === "Follow" || mode === "Tour";
  const showing = preview ?? picked;

  const close = useCallback(() => {
    select(null);
    setMenu(false);
  }, []);
  const inspect = useCallback((n: Unit) => {
    setMode("Orbit");
    setMenu(false);
    select({ layer: n.layer, index: n.index });
  }, []);
  function change(next: Mode) {
    if (next === "Follow" && path.length < 2) return;
    close();
    mark(null);
    progress(0);
    showMath(false);
    setMode(next);
    if (next === "Tour" || next === "Follow") {
      pause(matchMedia("(prefers-reduced-motion: reduce)").matches);
      viewer.current?.scrub(0);
    }
  }
  function playPause() {
    if (guided && fraction >= 1) {
      viewer.current?.scrub(0);
      progress(0);
      pause(false);
    } else pause((p) => !p);
  }
  function seek(t: number) {
    pause(true);
    viewer.current?.scrub(t);
  }
  function reset() {
    change("Orbit");
    viewer.current?.homeView();
  }
  function configure(big: boolean, input: Drawing) {
    setLarge(big);
    setInk(input);
    mute([]);
    reset();
  }
  function cycleFull() {
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
    else if (page.current?.requestFullscreen)
      void page.current.requestFullscreen().catch(() => fullscreen(true));
    else fullscreen(!full);
    if (full && !document.fullscreenElement) fullscreen(false);
  }
  useLayoutEffect(() => {
    const v = createViewer(viewport.current!, pin.current!, {
      inspect,
      orbit: () => setMode("Orbit"),
      finish: () => {
        progress(1);
        pause(true);
      },
      preview: (n) => mark({ layer: n.layer, index: n.index }),
      progress,
      renderer: setRenderer,
    });
    viewer.current = v;
    return () => {
      v.destroy();
      viewer.current = null;
    };
  }, [inspect]);
  useLayoutEffect(() => {
    viewer.current?.update({
      active,
      scene: data,
      paused: paused || !!panel,
      mode,
      low,
      focus,
    });
  }, [active, data, paused, panel, mode, low, focus]);
  // Receive an immutable, tab-local snapshot only on an explicit transfer.
  // Ordinary route changes leave both labs exactly as the visitor left them.
  useLayoutEffect(() => {
    if (active && entry && entry !== imported.current) {
      imported.current = entry;
      configure(false, entry.ink);
      mute(entry.disabled);
    }
  }, [entry, active]);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => {
      if (media.matches) pause(true);
    };
    const resize = () =>
      fullscreen(document.fullscreenElement === page.current);
    media.addEventListener("change", reduce);
    document.addEventListener("fullscreenchange", resize);
    return () => {
      media.removeEventListener("change", reduce);
      document.removeEventListener("fullscreenchange", resize);
    };
  }, []);
  useLayoutEffect(() => {
    if (!active) {
      dialog.current?.close();
      setPanel(null);
      setMenu(false);
      return;
    }
    const el = page.current!;
    const measure = () =>
      el.style.setProperty(
        "--bp-top",
        Math.max(
          0,
          Math.round(el.getBoundingClientRect().top + window.scrollY),
        ) + "px",
      );
    measure();
    window.addEventListener("resize", measure);
    document.fonts.ready.then(() => {
      if (el.isConnected && !el.hidden) measure();
    });
    return () => window.removeEventListener("resize", measure);
  }, [active, full]);
  useLayoutEffect(() => {
    if (panel) {
      dialog.current?.showModal();
      dialog.current!.scrollTop = 0;
    } else dialog.current?.close();
  }, [panel]);
  const key = useEffectEvent((e: KeyboardEvent) => {
    if (e.type === "keyup") {
      viewer.current?.key(e.code, false);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if (e.key === "Escape") {
      if (menu) setMenu(false);
      else if (unit) select(null);
      else if (full && !document.fullscreenElement) fullscreen(false);
      else reset();
      return;
    }
    if (
      e.target instanceof HTMLElement &&
      e.target.closest("select,input,textarea,dialog,[contenteditable=true]")
    )
      return;
    if (
      e.code === "Space" &&
      e.target instanceof HTMLElement &&
      e.target.closest("button,a,summary")
    )
      return;
    if (
      [
        "KeyW",
        "KeyS",
        "KeyA",
        "KeyD",
        "KeyE",
        "KeyQ",
        "ShiftLeft",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
      ].includes(e.code)
    ) {
      if (guided) return;
      viewer.current?.key(e.code, true);
    } else if (e.key === "+" || e.key === "=") viewer.current?.zoom(0.19);
    else if (e.key === "-") viewer.current?.zoom(-0.19);
    else if (e.repeat) return;
    else
      switch (e.code) {
        case "Space":
          playPause();
          break;
        case "KeyR":
          reset();
          break;
        case "KeyI":
          inspect(picked);
          break;
        case "KeyO":
          change("Orbit");
          break;
        case "KeyF":
          change("Fly");
          break;
        case "KeyT":
          change("Tour");
          break;
        case "KeyG":
          change("Follow");
          break;
        default:
          return;
      }
    e.preventDefault();
  });
  useEffect(() => {
    if (!active || panel) return;
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
    };
  }, [active, panel]);
  const winner = signal.winner;
  const part =
    Math.min(1, Math.max(0, (fraction - 0.09) / 0.8)) * (path.length - 1);
  const edge = Math.max(0, Math.min(path.length - 2, Math.floor(part)));
  const a = path[edge],
    b = path[edge + 1];
  const follow = mode === "Follow";
  const total = follow ? path.length - 1 : steps.length;
  const stop = follow
    ? edge
    : Math.min(steps.length - 1, Math.floor(fraction * steps.length));
  const jump = (i: number) =>
    seek(follow ? 0.09 + (0.8 * (i + 0.5)) / total : (i + 0.5) / total);
  const destination = b?.layer;
  const narration =
    destination === 1
      ? "A pixel adds its ink to a pattern."
      : destination === 2
        ? "Several patterns combine in this neuron."
        : "This neuron adds support for " + winner + ". Other paths vote too.";
  const hint =
    mode === "Orbit"
      ? ["Drag to orbit", "Scroll to zoom", "Select a light to inspect"]
      : mode === "Fly"
        ? ["Drag to look", "WASD to fly", "Q / E down and up"]
        : ["Slide to seek", "Orbit to exit"];
  return (
    <main
      className="brain-page"
      hidden={!active}
      ref={page}
      data-full={full}
      data-focus={focus}
      data-journey={guided}
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest(".bp-model")) setMenu(false);
      }}
    >
      <div
        ref={viewport}
        tabIndex={0}
        className="bp-viewport"
        role="group"
        aria-label="Interactive neural network. Drag or use arrows to orbit. Press I to inspect a unit, G to follow a signal, or R to reset."
      />
      <div className="bp-heading">
        <div className="bp-live">
          <i />
          {paused ? "Paused" : "Live inference"}
          <span>Illustrative pulses</span>
        </div>
        <h1>Neural atlas</h1>
        <div className="bp-count">
          {format(net.sizes.reduce((a, b) => a + b))} units <em>·</em>{" "}
          {format(net.matrices.reduce((s, m) => s + m.weights.length, 0))}{" "}
          connections
        </div>
        {!focus && !large && (
          <div className="bp-invite">
            {mode === "Fly"
              ? "Look around, then move forward."
              : entry && ink === entry.ink
                ? "Your drawing from Digit Lab"
                : "How does ink become a guess?"}
          </div>
        )}
        {large && <div className="bp-generated">Generated weights</div>}
      </div>
      <div className="bp-options">
        <div className="bp-model">
          <button
            className="bp-select"
            aria-label="Network and display settings"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Boxes />
            <span>{large ? "Large network" : "Digit classifier"}</span>
            <ChevronDown />
          </button>
          {menu && (
            <div className="bp-menu bp-glass">
              <div className="bp-sub">Network</div>
              {[false, true].map((big) => (
                <button
                  key={String(big)}
                  aria-pressed={large === big}
                  onClick={() => configure(big, ink)}
                >
                  <div>
                    {big ? "Large network" : "Digit classifier"}
                    <small>
                      {big
                        ? "4,250 units · Generated weights"
                        : "202 units · Trained weights"}
                    </small>
                  </div>
                  {large === big && <Check />}
                </button>
              ))}
              <div className="bp-sub">
                Display <span>{renderer}</span>
              </div>
              <button
                aria-pressed={low}
                onClick={() => {
                  setLow(!low);
                  setMenu(false);
                }}
              >
                <Leaf />
                Low power{" "}
                <span>
                  {low ? "On" : renderer === "Canvas" ? "Auto" : "Off"}
                </span>
              </button>
              <p>
                Only a sample of connections is drawn. All weights contribute to
                inference.
              </p>
              <button
                className="bp-link"
                onClick={() => configure(false, examples[4])}
              >
                <RotateCcw />
                Reset experiment
              </button>
            </div>
          )}
        </div>
        <button
          className="bp-icon bp-help"
          title="Controls and guide"
          aria-label="Controls and guide"
          onClick={() => setPanel("help")}
        >
          <CircleHelp />
        </button>
        <button
          className="bp-icon bp-expand"
          title={full ? "Exit fullscreen" : "Fullscreen"}
          aria-label={full ? "Exit fullscreen" : "Fullscreen"}
          onClick={cycleFull}
        >
          {full ? <Minimize /> : <Expand />}
        </button>
      </div>
      <button
        className="bp-pin"
        ref={pin}
        onClick={() => inspect(showing)}
        aria-label="Inspect highlighted unit"
      >
        <span className="bp-anchor">
          <span className="bp-ring" />
          <span className="bp-lead">
            <i />
          </span>
          <span className="bp-tag">
            <span>
              <i style={{ backgroundColor: colors[showing.layer] }} />
              {showing.layer === 3
                ? "Digit " + showing.index
                : showing.layer === 0
                  ? "Pixel " + (showing.index + 1)
                  : "Neuron " + (showing.index + 1)}
              <ChevronRight />
            </span>
            <small>
              {showing.layer === 1 || showing.layer === 2
                ? "Inspect & mute"
                : "Inspect signal"}
            </small>
          </span>
        </span>
      </button>
      {!guided && (
        <div className="bp-zoom bp-glass">
          <button
            className="bp-icon"
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => viewer.current?.zoom(0.24)}
          >
            <Plus />
          </button>
          <button
            className="bp-icon"
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => viewer.current?.zoom(-0.24)}
          >
            <Minus />
          </button>
          <button
            className="bp-icon"
            title="Reset view (R)"
            aria-label="Reset view"
            onClick={reset}
          >
            <RotateCcw />
          </button>
        </div>
      )}
      {mode === "Fly" && (
        <div className="bp-fly">
          {(
            [
              ["KeyW", "Forward", ArrowUp],
              ["KeyS", "Backward", ArrowDown],
            ] as const
          ).map(([code, text, Icon]) => (
            <button
              key={code}
              aria-label={text}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                viewer.current?.key(code, true);
              }}
              onLostPointerCapture={() => viewer.current?.key(code, false)}
              onClick={(e) => {
                if (!e.detail)
                  viewer.current?.zoom(code === "KeyW" ? 0.25 : -0.25);
              }}
            >
              <Icon />
              {text}
            </button>
          ))}
        </div>
      )}
      <div className="bp-io bp-glass">
        <button
          className="bp-input"
          aria-label="Change input"
          title="Draw or change input"
          onClick={() => setPanel("input")}
        >
          <small>
            Draw <PenLine />
          </small>
          <Pixels values={signal.layers[0]} />
        </button>
        <ArrowRight />
        <button
          className="bp-result"
          onClick={() => inspect({ layer: 3, index: winner })}
          aria-label="Inspect prediction"
        >
          <small>Guess</small>
          <span aria-live="polite">
            <strong>{winner}</strong>
            {score(signal.layers[3][winner])}
          </span>
        </button>
        {disabled.length > 0 && !focus && (
          <button className="bp-restore" onClick={() => mute([])}>
            <RotateCcw />
            Restore {disabled.length} muted
          </button>
        )}
      </div>
      <div className="bp-legend" aria-label="Inspect by layer">
        {names.map((name, layer) => (
          <button
            key={name}
            onClick={() =>
              inspect(
                path.find((n) => n.layer === layer) ?? { layer, index: 0 },
              )
            }
          >
            <i style={{ color: colors[layer] }} />
            {name}
            <span>{format(net.sizes[layer])}</span>
          </button>
        ))}
      </div>
      {unit && (
        <Inspector
          net={net}
          signal={signal}
          base={base}
          unit={unit}
          select={inspect}
          close={close}
          aim={() => viewer.current?.aim(unit)}
          toggle={() => {
            const id = maskId(net, unit);
            if (id >= 0)
              mute(
                disabled.includes(id)
                  ? disabled.filter((n) => n !== id)
                  : [...disabled, id],
              );
          }}
          restore={() => mute([])}
        />
      )}
      {guided && (
        <div className="bp-journey bp-glass">
          <div className="bp-row">
            <small>
              {follow ? "One signal" : "Guided tour"} ·{" "}
              {fraction >= 1 ? total + 1 : stop + 1} / {total + 1}
            </small>
            {follow && b && fraction < 1 && (
              <button
                className="bp-calc"
                aria-pressed={math}
                onClick={() => showMath(!math)}
              >
                {math ? "Explain" : "Signal math"}
              </button>
            )}
            <button
              className="bp-icon"
              aria-label="Exit journey"
              title="Exit journey"
              onClick={reset}
            >
              <X />
            </button>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <strong>
              {fraction >= 1 ? (
                follow ? (
                  "The AI chose " + winner
                ) : (
                  "Back at the start"
                )
              ) : follow && b ? (
                <>
                  {label(a)} <ArrowRight /> {label(b)}
                </>
              ) : (
                steps[stop][0]
              )}
            </strong>
            {math && follow && b && fraction < 1 ? (
              <p className="bp-formula">
                Signal × weight = contribution
                <br />
                {signal.layers[a.layer][a.index].toFixed(3)} ×{" "}
                {weightAt(net, a, b).toFixed(3)} ={" "}
                {(
                  signal.layers[a.layer][a.index] * weightAt(net, a, b)
                ).toFixed(3)}
              </p>
            ) : (
              <p>
                {fraction >= 1
                  ? "Try another drawing or inspect a light."
                  : follow
                    ? narration
                    : steps[stop][1]}
              </p>
            )}
          </div>
          <div className="bp-row bp-seek">
            <button
              className="bp-icon"
              disabled={stop === 0 && fraction < 1}
              aria-label="Previous stop"
              onClick={() => jump(fraction >= 1 ? stop : stop - 1)}
            >
              <SkipBack />
            </button>
            <input
              type="range"
              aria-label="Journey progress"
              value={Math.round(1000 * fraction)}
              min="0"
              max="1000"
              onChange={(e) => seek(+e.target.value / 1000)}
            />
            {stop + 1 >= total && fraction < 1 ? (
              <button className="bp-finish" onClick={() => seek(1)}>
                Finish
              </button>
            ) : (
              <button
                className="bp-icon"
                disabled={fraction >= 1}
                aria-label="Next stop"
                onClick={() => jump(stop + 1)}
              >
                <SkipForward />
              </button>
            )}
          </div>
          <div className="bp-row bp-stage">
            <button onClick={playPause}>
              {paused || fraction >= 1 ? <Play /> : <Pause />}
              {fraction >= 1 ? "Replay" : paused ? "Play" : "Pause"}
            </button>
            {follow && b ? (
              <button onClick={() => inspect(b)}>
                Inspect {label(b)} <ChevronRight />
              </button>
            ) : (
              <button
                onClick={() => change("Follow")}
                disabled={path.length < 2}
              >
                Trace a signal
              </button>
            )}
          </div>
        </div>
      )}
      <div className="bp-bottom">
        <div
          className="bp-tools bp-glass"
          role="group"
          aria-label="Camera controls"
        >
          {!guided && (
            <>
              <button
                className="bp-icon"
                aria-label={paused ? "Resume motion" : "Pause motion"}
                title={paused ? "Resume motion" : "Pause motion"}
                onClick={playPause}
              >
                {paused ? <Play /> : <Pause />}
              </button>
              <i />
            </>
          )}
          {modes.map(([m, Icon]) => (
            <button
              key={m}
              aria-label={m}
              title={
                m === "Orbit"
                  ? "Rotate around the network (O)"
                  : m === "Fly"
                    ? "Move freely inside the network (F)"
                    : "Take a guided camera tour (T)"
              }
              aria-pressed={mode === m}
              onClick={() => (m === "Orbit" ? reset() : change(m))}
            >
              <Icon />
              <span>{m}</span>
            </button>
          ))}
          <i />
          <button
            className="bp-primary"
            aria-label={follow ? "Restart signal" : "Follow signal"}
            title={
              path.length < 2
                ? "No positive path reaches this output"
                : "Follow signal (G)"
            }
            disabled={path.length < 2}
            onClick={() => change("Follow")}
          >
            <Waypoints />{" "}
            <span>
              {follow ? (
                "Restart"
              ) : (
                <>
                  Follow <span>signal</span>
                </>
              )}
            </span>
          </button>
        </div>
        <div className="bp-tip">
          {hint.map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
        <div className="bp-tip bp-touch">
          {guided
            ? "Scrub to seek · Orbit to exit"
            : mode === "Fly"
              ? "Drag to look · Hold arrows to fly"
              : "Drag to orbit · Pinch to zoom · Tap a unit"}
        </div>
      </div>
      <dialog
        className="bp-dialog bp-glass"
        aria-label={panel === "input" ? "Change input" : "Controls and guide"}
        ref={dialog}
        onClose={() => setPanel(null)}
        onClick={(e) => {
          if (e.currentTarget === e.target) setPanel(null);
        }}
      >
        <div>
          {panel === "input" ? (
            <InputEditor
              initial={ink}
              close={() => setPanel(null)}
              apply={(input) => {
                configure(large, input);
                setPanel(null);
              }}
            />
          ) : (
            <Guide
              close={() => setPanel(null)}
              demo={() => {
                configure(false, examples[4]);
                inspect({ layer: 2, index: 7 });
                setPanel(null);
              }}
            />
          )}
        </div>
      </dialog>
    </main>
  );
}
