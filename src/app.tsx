import licenses from "../THIRD_PARTY.txt?raw";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BookOpen, LayoutGrid, Moon, Sun, X } from "lucide-react";
import { loadModel } from "./model";
import { Digits } from "./discovery/Digits";
import { Training } from "./Training";
import { Circuit } from "./Circuit";

import "./style.css";
import "./lab.css";
import { Academy } from "./studio/Academy";
import "./studio/studio.css";
import "./workbench.css";
import { Arena } from "./arena/Arena";
import { Brain, type AtlasInput } from "./brain/Brain";

import { Opening, Wordmark } from "./discovery/Opening";
import { Hub } from "./discovery/Hub";
import { destinations as routes, hasVisited } from "./discovery/story";
import "./discovery/discovery.css";
import "./discovery/digits.css";
import "./discovery/academy.css";

const root = createRoot(document.getElementById("root")!);

const model = await loadModel().catch(() => null);
if (!model)
  root.render(
    <p>
      Couldn’t start the local model. Try a browser with WebAssembly enabled.
    </p>,
  );
else root.render(<Lab />);

function route() {
  if (location.hash.startsWith("#training/run/"))
    return { id: "training", title: "Training lab" };
  if (location.hash === "#intro")
    return { id: "intro", title: "Change an AI’s mind" };
  const lab = routes.find((r) => location.hash === "#" + r.id);
  if (lab) return lab;
  if (location.hash === "#explore" || hasVisited())
    return { id: "explore", title: "Explore" };
  return { id: "home", title: "Change an AI’s mind" };
}
function Lab() {
  const [night, setNight] = useState(() => {
    try {
      return localStorage.getItem("neuron.theme") === "night";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = night ? "night" : "day";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", night ? "#171819" : "#f6f6f3");
    try {
      localStorage.setItem("neuron.theme", night ? "night" : "day");
    } catch {}
  }, [night]);
  const [current, navigate] = useState(route);
  const view = current.id;
  const [entry, sendToAtlas] = useState<AtlasInput>();
  const focusStart = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const change = () => {
      guide.current?.close();
      navigate(route());
      window.scrollTo(0, 0);
      focusStart.current?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title = "NEURON · " + current.title;
  }, [current]);
  const home = view === "home";
  const training = view === "training" || home;
  const guided = training || view === "digits" || view === "circuit";
  const theme = (
    <button
      className="themeToggle"
      title={night ? "Light theme" : "Dark theme"}
      aria-label={night ? "Use light theme" : "Use dark theme"}
      onClick={() => setNight(!night)}
    >
      {night ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
  return (
    <>
      <div className="ds-start" ref={focusStart} tabIndex={-1} />
      {(home || view === "intro") && (
        <Opening model={model!} featuredLab={home} />
      )}
      {view === "explore" && <Hub model={model!} theme={theme} />}
      {view !== "intro" && view !== "explore" && (
        <header className="lab-header">
          <div className="nav wrap">
            <div className="ds-home">
              <Wordmark />
              <a href="#explore">
                <LayoutGrid size={15} /> Explore
              </a>
            </div>
            <nav aria-label="Experiments">
              {routes.map(({ id, title, short }) => (
                <a
                  key={id}
                  aria-label={title}
                  href={"#" + id}
                  aria-current={
                    view === id || (home && id === "training")
                      ? "page"
                      : undefined
                  }
                >
                  <span>{title}</span>
                  <span>{short}</span>
                </a>
              ))}
            </nav>
            <div className="utilities">
              {guided && (
                <button
                  className="guide"
                  onClick={() => {
                    const d = guide.current!;
                    d.showModal();
                    d.scrollTop = 0;
                  }}
                >
                  <BookOpen size={17} /> Field guide
                </button>
              )}
              {theme}
            </div>
          </div>
        </header>
      )}
      {guided && view !== "digits" && (
        <dialog ref={guide} aria-labelledby="topic">
          <button
            aria-label="Close guide"
            onClick={() => guide.current?.close()}
          >
            <X size={19} />
          </button>
          <div className="eyebrow">FIELD GUIDE</div>
          {training ? (
            <>
              <h2 id="topic">How a network learns</h2>
              <p>
                The opening spiral has already trained for 80 epochs in this
                browser. Choose Watch training to see those steps again or Reset
                to start at zero.
              </p>
              <h3>Read the map</h3>
              <p>
                Blue circles and orange squares are examples. The background
                shows the model’s prediction across the plane. In 3D, taller
                regions favor B and lower ones favor A. Height scales the raw
                output (logit) so sharp transitions fit on screen. Drag or use
                the rotation buttons to orbit. Expand the map for a closer look.
                Press Escape to return. Tap a marker in 3D to see its class and
                prediction. Use the up and down arrows to inspect the samples.
                Switch to 2D and tap anywhere to test a new point. Select a
                hidden unit to see where it fires.
              </p>
              <h3>Try a straight line</h3>
              <p>
                Choose XOR and remove both hidden layers. Press Train. A single
                straight boundary struggles with opposite corners. Add four
                units in one hidden layer and train again. Compare validation
                accuracy.
              </p>
              <h3>One step at a time</h3>
              <p>
                Each epoch uses all 128 examples. Loss penalizes confident
                mistakes. Backpropagation finds how each weight affects loss,
                then Adam updates those weights. The learning rate controls the
                size of that change. Validation uses 256 separate points.
              </p>
              <h3>Rewind and branch</h3>
              <p>
                Save a checkpoint, drag the history to an early epoch, change
                the learning rate and train again. Restore returns to your saved
                branch. A checkpoint is temporary. Use Undo to recover the
                previous model after a reset or dataset change. Use Saved runs
                to keep the full history on this device or export a portable
                JSON file.
              </p>
              <h3>Inspect one update</h3>
              <p>
                Select a neuron and open Trace gradient. Every point contributes
                to a parameter’s gradient. Compare the sum with a numerical
                check, then apply one step to all weights.
              </p>
            </>
          ) : (
            <>
              <h2 id="topic">How drivers evolve</h2>
              <p>
                Press Evolve to run successive heats or Finish heat to compute
                the current result immediately. Try Harbor for five generations.
                Compare the cyan leader with the dashed first-generation trail.
              </p>
              <h3>Look through five sensors</h3>
              <p>
                The rays measure distance to the edge, from left to right. Five
                hidden units turn those readings into steering and throttle.
                Drivers do not see the course map or each other.
              </p>
              <h3>Selection and mutation</h3>
              <p>
                The two best controllers return unchanged. The other 22 inherit
                slightly altered weights from the top four. No one gives them a
                correct steering angle. The only feedback is their fitness after
                the heat.
              </p>
              <h3>What wins?</h3>
              <p>
                Fitness measures the furthest fraction of a lap reached.
                Finishers earn an extra fraction for ticks left out of 1,260.
                The graph shows the latest 36 heats. Changing track starts a new
                population.
              </p>
            </>
          )}
          <details>
            <summary>Software and font licenses</summary>
            <pre>{licenses}</pre>
          </details>
        </dialog>
      )}
      <Brain entry={entry} active={view === "brain"} />
      <Arena active={view === "arena"} />
      {view === "academy" && <Academy model={model!} />}
      {home && (
        <div className="ds-rewind wrap">
          <b>See how a model learns</b>
          <span>
            Use Watch training to rewind. Switch to 2D and tap the map to test a
            point.
          </span>
        </div>
      )}
      <div hidden={!training}>
        <Training active={training} />
      </div>
      <div hidden={view !== "digits"}>
        <Digits
          sendToAtlas={sendToAtlas}
          model={model!}
          active={view === "digits"}
          help={guide}
        />
      </div>
      <div hidden={view !== "circuit"}>
        <Circuit active={view === "circuit"} />
      </div>
    </>
  );
}
