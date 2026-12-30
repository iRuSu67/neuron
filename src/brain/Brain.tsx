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
import { examples, loadModel, type Drawing, type Signal } from "../model";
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
import { Why } from "../discovery/understand/Why";
import { explain } from "../discovery/understand/evidence";
import "./brain.css";

type Model = Awaited<ReturnType<typeof loadModel>>;
const format = (n: number) => n.toLocaleString("en-US");
const modes = [
  ["Orbit", Orbit],
  ["Fly", Navigation],
  ["Tour", Route],
] as const;
const steps = [
  [
    "The drawing",
    "The drawing is made of 144 little squares. Each holds a different amount of ink.",
  ],
  ["Finding patterns", "The first layer combines pixels into signals."],
  ["Mixing clues", "The next layer combines those signals again."],
  ["Choosing a digit", "Ten scores compete. The largest one wins."],
  ["The whole network", "All four layers contribute to this guess."],
];
export type AtlasInput = {
  ink: Drawing;
  disabled: number[];
  origin?: "intro" | "digits" | "atlas";
  prior?: number[];
  selected?: number;
  fromLesson?: boolean;
};
export function Brain({
  active,
  entry,
  save,
}: {
  active: boolean;
  entry?: AtlasInput;
  save: (input: AtlasInput) => void;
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
  return <Atlas active={active} model={model} entry={entry} save={save} />;
}

function Atlas({
  active,
  model,
  entry,
  save,
}: {
  active: boolean;
  model: Model;
  entry?: AtlasInput;
  save: (input: AtlasInput) => void;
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
  const [previous, setPrevious] = useState<Signal | null>(null);
  const [folded, setFolded] = useState(false);
  const [disabled, setDisabled] = useState<number[]>([]),
    [unit, select] = useState<Unit | null>(null),
    [preview, mark] = useState<Unit | null>(null);
  const imported = useRef<AtlasInput>(undefined);
  const trained = useMemo(() => readNetwork(model.weight), [model]);
  const net = useMemo(
    () => (large ? expand(trained) : trained),
    [trained, large],
  );
  const sheet = !large && !folded;
  const graph = useMemo(() => layout(net, sheet), [net, sheet]);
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
  function publish(next: AtlasInput) {
    imported.current = next;
    save(next);
  }
  function mute(ids: number[]) {
    if (!large && !fromIntro) {
      const id = unit ? maskId(net, unit) : -1;
      publish({
        ink,
        disabled: ids,
        prior: disabled,
        origin: fromLab ? "digits" : "atlas",
        selected: id >= 0 ? id : undefined,
      });
    }
    setPrevious(signal);
    setDisabled(ids);
  }
  const last = previous ?? base;
  const path = useMemo(() => trace(net, signal), [net, signal]);
  const picked = unit ?? path.at(-2) ?? { layer: 3, index: signal.winner };
  const data = useMemo(
    () => scene(net, graph, signal, unit),
    [net, graph, signal, unit],
  );
  const focus = !!unit;
  const guided = mode === "Follow" || mode === "Tour";
  const showing = unit ?? preview ?? picked;
  const fromIntro = entry?.origin === "intro" && ink === entry.ink;
  const fromLab = entry?.origin === "digits" && ink === entry.ink && !large;
  const source = fromIntro
    ? "From intro"
    : fromLab
      ? "From Digits · synced"
      : examples.includes(ink)
        ? "Sample " + examples.indexOf(ink)
        : "Your drawing";
  const highlightOff = disabled.includes(maskId(net, showing));
  const switches = disabled.map((id) =>
    id < net.sizes[1]
      ? { layer: 1, index: id }
      : { layer: 2, index: id - net.sizes[1] },
  );
  const maskLabel =
    disabled.length === 0
      ? "All signals on"
      : disabled.length <= 2
        ? switches.map(label).join(", ") + " off"
        : disabled.length + " off";

  const panelOpen = useRef(false);
  useLayoutEffect(() => {
    if (!active) return;
    const open = focus || guided;
    const target = open
      ? page.current?.querySelector<HTMLElement>(".bp-inspector,.bp-journey")
      : panelOpen.current
        ? viewport.current
        : null;
    target?.focus({ preventScroll: true });
    panelOpen.current = open;
  }, [active, focus, guided]);
  const close = useCallback(() => {
    select(null);
    mark(null);
    setMenu(false);
  }, []);
  const inspect = useCallback((n: Unit) => {
    setMode("Orbit");
    setMenu(false);
    mark(null);
    select({ layer: n.layer, index: n.index });
  }, []);
  function findReason(index: number) {
    const n = { layer: 2, index };
    inspect(n);
    viewer.current?.aim(n);
  }
  function change(next: Mode) {
    if (next === "Follow" && path.length < 2) return;
    close();
    progress(0);
    showMath(false);
    setMode(next);
    if (next === "Tour" || next === "Follow") {
      pause(
        next === "Follow" ||
          matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
      viewer.current?.scrub(0);
    }
  }
  function playPause() {
    showMath(false);
    if (guided && fraction >= 1) {
      viewer.current?.scrub(0);
      progress(0);
      pause(false);
    } else pause((p) => !p);
  }
  function seek(t: number) {
    showMath(false);
    pause(true);
    progress(t);
    viewer.current?.scrub(t);
  }
  function reset() {
    change("Orbit");
    viewer.current?.homeView();
  }
  function configure(big: boolean, input: Drawing, importing = false) {
    if (!importing && !big && !fromIntro)
      publish({ ink: input, disabled: [], origin: "atlas" });
    setLarge(big);
    setInk(input);
    setPrevious(null);
    setDisabled([]);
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
      orbit: () => {
        showMath(false);
        mark(null);
        setMode("Orbit");
      },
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
  // Only re-focus the camera for external edits. Local edits already have a selection.
  useLayoutEffect(() => {
    if (!active && large) imported.current = undefined;
    if (active && !entry && imported.current) {
      // A cleared pad must not leave a visitor's previous handwriting in Atlas.
      imported.current = undefined;
      configure(false, examples[4], true);
    }
    if (active && entry && entry !== imported.current) {
      imported.current = entry;
      configure(false, entry.ink, true);
      if (entry.prior) setPrevious(model(entry.ink, entry.prior));
      setDisabled(entry.disabled);
    }
  }, [entry, active, model, large]);
  useEffect(() => {
    if (!active) return;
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
  }, [active]);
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
    if (e.target instanceof Element && e.target.closest("dialog")) return;
    if (e.key === "Escape") {
      if (menu) setMenu(false);
      else if (unit) close();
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

  const done = fraction >= 1;
  const conclusion = () => {
    const via = path.at(-2);
    if (!via) return "All active signals contribute to the final scores.";
    const number = (i: number) => String(i + 1).padStart(2, "0");
    const route = "You followed neuron " + number(via.index) + " in layer 2. ";
    if (large) return route + "This model has generated weights.";
    const { other, swing } = explain(net, signal, last);
    if (signal.layers[3][winner] === signal.layers[3][other])
      return route + "The top scores tied.";
    if (winner !== last.winner && swing.change > 0) {
      const id = net.sizes[1] + swing.i;
      const event =
        disabled.includes(id) && !last.disabled.includes(id)
          ? "Muting "
          : last.disabled.includes(id) && !disabled.includes(id)
            ? "Restoring "
            : signal.layers[2][swing.i] > last.layers[2][swing.i]
              ? "A stronger signal from "
              : "A weaker signal from ";
      return (
        route +
        event +
        number(swing.i) +
        " helped " +
        winner +
        " beat " +
        other +
        "."
      );
    }
    return (
      route +
      "Its signal added to " +
      winner +
      "’s score alongside other paths."
    );
  };
  const narration = !b
    ? ""
    : a.layer === 0
      ? "Row " +
        (1 + Math.floor(a.index / 12)) +
        ", column " +
        ((a.index % 12) + 1) +
        ". Ink strength " +
        signal.layers[0][a.index].toFixed(2) +
        " feeds layer 1."
      : a.layer === 1
        ? "Layer 1 looks for patterns. This neuron combines " +
          net.sizes[1] +
          " signals to make a new one."
        : "This connection adds to " +
          winner +
          "’s total. The AI compares all ten totals to make scores.";
  const precise = (n: number) => +n.toPrecision(4);
  const hint =
    mode === "Orbit"
      ? ["Drag to orbit", "Scroll to zoom", "Pick a neuron or layer"]
      : ["Drag to look", "WASD to fly", "Q / E down and up"];
  return (
    <main
      className="brain-page"
      hidden={!active}
      ref={page}
      data-full={full}
      data-focus={focus}
      data-sheet={sheet}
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
        <h1>{mode === "Fly" ? "Fly inside the AI" : "From ink to guess"}</h1>
        <p>
          {mode === "Fly"
            ? "Drag to look around. Hold Forward to move."
            : path.length < 2
              ? "No positive path reaches this guess. Restore a signal or try new ink."
              : disabled.length
                ? "Trace the remaining signals or tap a crossed-out neuron to restore it."
                : sheet
                  ? "Follow the orange line, or tap a neuron to test it."
                  : "Brighter neurons send stronger signals within each layer. Tap one to inspect it."}
        </p>
        <div className="bp-count">
          {source} · {maskLabel}
        </div>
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
                  onClick={() => {
                    if (large === big) {
                      setMenu(false);
                      return;
                    }
                    if (!big && entry) {
                      imported.current = undefined;
                      setLarge(false);
                    } else configure(big, ink);
                  }}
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
              {!large && (
                <button
                  aria-pressed={folded}
                  onClick={() => {
                    setFolded(!folded);
                    reset();
                  }}
                >
                  <Orbit />
                  Brain shape<span>{folded ? "On" : "Off"}</span>
                </button>
              )}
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
                {format(net.sizes.reduce((a, b) => a + b))} units ·{" "}
                {format(net.matrices.reduce((a, m) => a + m.weights.length, 0))}{" "}
                connections. The large network runs separately from your drawing
                experiment.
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
        data-off={highlightOff}
        disabled={focus}
        aria-hidden={focus}
        onClick={() => inspect(showing)}
        aria-label="Inspect highlighted neuron"
      >
        <span className="bp-anchor">
          <span className="bp-ring">{highlightOff ? "×" : ""}</span>
          <span className="bp-lead">
            <i />
          </span>
          <span className="bp-tag">
            <span>
              <i style={{ backgroundColor: colors[showing.layer] }} />
              {[1, 2].includes(showing.layer)
                ? "Neuron " + String(showing.index + 1).padStart(2, "0")
                : label(showing)}
              <ChevronRight />
            </span>
            <small>
              {highlightOff
                ? "Off · restore"
                : showing.layer === 1 || showing.layer === 2
                  ? "Layer " + showing.layer + " · inspect"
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
            Ink <PenLine />
          </small>
          <Pixels values={signal.layers[0]} />
        </button>
        <ArrowRight />
        <button
          className="bp-result"
          onClick={() => inspect({ layer: 3, index: winner })}
          aria-label="Inspect prediction"
        >
          <small>AI guess</small>
          <span aria-live="polite">
            <strong>{winner}</strong>
            {score(signal.layers[3][winner])}
          </span>
        </button>
        {disabled.length > 0 && !focus && (
          <button
            className="bp-restore"
            onClick={() => {
              mark(null);
              mute([]);
            }}
          >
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
          base={last}
          model={model}
          baseline={base}
          changed={!!previous}
          unit={unit}
          select={inspect}
          close={close}
          findReason={findReason}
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
        <div
          className="bp-journey bp-glass"
          role="region"
          tabIndex={-1}
          aria-label={follow ? "Signal journey" : "Camera tour"}
        >
          <div className="bp-row">
            <small>
              {follow
                ? disabled.length
                  ? "Active path"
                  : "Signal"
                : "Camera tour"}{" "}
              · {fraction >= 1 ? total + 1 : stop + 1} / {total + 1}
            </small>
            {follow && b && (
              <button
                className="bp-calc"
                aria-pressed={math}
                onClick={() => {
                  pause(true);
                  showMath(!math);
                }}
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
          <div className="bp-evidence" aria-live="polite" aria-atomic="true">
            {follow && !math && (done || a.layer === 0) && (
              <Pixels
                values={signal.layers[0]}
                cell={done ? undefined : a.index}
              />
            )}
            <div>
              <strong>
                {done ? (
                  follow ? (
                    "Guess " + winner + " · " + score(signal.layers[3][winner])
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
              {math && follow && b ? (
                <p className="bp-formula">
                  Signal × weight ≈ contribution
                  <br />
                  {precise(signal.layers[a.layer][a.index])} ×{" "}
                  {precise(weightAt(net, a, b))} ≈{" "}
                  {precise(
                    signal.layers[a.layer][a.index] * weightAt(net, a, b),
                  )}
                </p>
              ) : (
                <p>
                  {done
                    ? follow
                      ? conclusion()
                      : "You saw the layout. Now trace one signal through the calculation."
                    : follow
                      ? narration
                      : steps[stop][1]}
                </p>
              )}
            </div>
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
                className="bp-advance"
                disabled={fraction >= 1}
                aria-label="Next stop"
                onClick={() => jump(stop + 1)}
              >
                Next <SkipForward />
              </button>
            )}
          </div>
          <div className="bp-row bp-stage">
            <button onClick={playPause}>
              {paused || fraction >= 1 ? <Play /> : <Pause />}
              {fraction >= 1 ? "Replay" : paused ? "Play" : "Pause"}
            </button>
            {follow && !done && (
              <button
                className="bp-rewind"
                aria-label="Restart signal"
                title="Restart signal"
                onClick={() => seek(0)}
              >
                <RotateCcw />
              </button>
            )}
            {done && follow ? (
              large ? (
                <button onClick={() => inspect(b)}>Inspect {label(b)}</button>
              ) : (
                <Why
                  model={model}
                  net={net}
                  signal={signal}
                  previous={last}
                  inspect={findReason}
                />
              )
            ) : follow && b ? (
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
          {done && follow && (
            <div className="bp-continue">
              <a href="#digits">{fromLab ? "Back to Digits" : "Try Digits"}</a>
              <a href="#academy">
                Learn with puzzles <ArrowRight size={15} />
              </a>
            </div>
          )}
        </div>
      )}
      {!guided && !focus && (
        <div className="bp-bottom">
          <div
            className="bp-tools bp-glass"
            role="group"
            aria-label="Camera controls"
          >
            <button
              className="bp-icon"
              aria-label={paused ? "Resume motion" : "Pause motion"}
              title={paused ? "Resume motion" : "Pause motion"}
              onClick={playPause}
            >
              {paused ? <Play /> : <Pause />}
            </button>
            <i />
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
                <span>
                  {m === "Tour" ? (
                    <>
                      <span className="bp-camera">Camera </span>Tour
                    </>
                  ) : (
                    m
                  )}
                </span>
              </button>
            ))}
            <i />
            <button
              className="bp-primary"
              aria-label="Follow signal"
              title={
                path.length < 2
                  ? "No positive path reaches this output"
                  : "Follow signal (G)"
              }
              disabled={path.length < 2}
              onClick={() => change("Follow")}
            >
              <Waypoints /> <span>Follow signal</span>
            </button>
          </div>
          <div className="bp-tip">
            {hint.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
          <div className="bp-tip bp-touch">
            {mode === "Fly"
              ? "Drag to look · Hold arrows to fly"
              : "Drag to orbit · Pinch to zoom · Tap a neuron"}
          </div>
          <div className="bp-caption">
            A selection of connections · Motion illustrates direction
          </div>
        </div>
      )}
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
                if (input !== ink) configure(large, input);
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
