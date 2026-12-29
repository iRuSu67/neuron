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
  if (location.hash === "#digits/draw")
    return { id: "digits", title: "Digit lab", draw: true };
  const lab = routes.find((r) => location.hash === "#" + r.id);
  if (lab) return lab;
  if (location.hash === "#explore" || hasVisited())
    return { id: "explore", title: "Explore" };
  return { id: "intro", title: "Change an AI’s mind" };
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
  // Start only the chosen experiment. Keep its state for return visits in this tab.
  const [visited, setVisited] = useState(() => new Set([view]));
  const [entry, sendToAtlas] = useState<AtlasInput>();
  const focusStart = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const change = () => {
      guide.current?.close();
      const next = route();
      setVisited((ids) =>
        ids.has(next.id) ? ids : new Set([...ids, next.id]),
      );
      navigate(next);
      window.scrollTo(0, 0);
      focusStart.current?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title = "NEURON · " + current.title;
  }, [current]);
  const training = view === "training";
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
      {view === "intro" && <Opening model={model!} />}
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
                  aria-current={view === id ? "page" : undefined}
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
                  title="Field guide"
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
              <h2 id="topic">Can a machine learn a pattern?</h2>
              <p>
                Each dot has a correct color. The background is the machine’s
                guess. A white ring marks a mistake.
              </p>
              <h3>Start with Rings</h3>
              <p>
                Choose <strong>Find a miss</strong>, then{" "}
                <strong>Start training</strong>. Follow the white line as the
                machine adjusts its guesses. Each pass uses all 128 practice
                points.
              </p>
              <h3>Did it learn or just memorize?</h3>
              <p>
                Choose <strong>Test on fresh points</strong>. These 256 points
                never took part in training. Compare with the untrained guesses.
                Then try XOR to see where a straight line fails.
              </p>
              <h3>Read the loss chart</h3>
              <p>
                Loss measures how wrong the guesses are. A confident mistake
                costs more. If practice loss keeps falling while fresh loss
                climbs, the machine may be memorizing its examples. Try
                Overfitting to see it happen.
              </p>
              <h3>Go deeper in Free lab</h3>
              <p>
                Open a challenge model in Free lab or start a separate
                experiment there. In 3D, drag or use the orbit buttons to
                rotate. Tap a point to inspect its prediction. In 2D you can try
                any location. Select a hidden neuron to see where it responds.
              </p>
              <p>
                An epoch is one pass. Save a checkpoint, rewind the loss curve
                and change the learning rate to try a different path. Restore
                returns to your checkpoint. Saved runs keeps a copy on this
                device. You can also export a file or share a link.
              </p>
              <p>
                Choose <strong>Trace gradient</strong> to see which examples
                push a weight up or down. Compare the predicted change with one
                real update.
              </p>
            </>
          ) : (
            <>
              <h2 id="topic">Can a car teach itself to steer?</h2>
              <p>
                Choose <strong>Start first heat</strong>. All 24 drivers start
                in the same spot. Watch the cyan leader. Crosses mark cars that
                dropped out.
              </p>
              <h3>What does a driver see?</h3>
              <p>
                Five rays measure the distance to the track edge. A small neural
                network turns those readings into steering and throttle. Each
                car keeps its controls for the entire heat.
              </p>
              <h3>Try a new generation</h3>
              <p>
                The best two drivers return. The other 22 copy one of the top
                four. Choose <strong>Copies</strong> to leave their controls
                unchanged. Try <strong>Mixed</strong> to introduce variations.
                Evolve the next generation and compare the leader with the
                purple first-generation trail.
              </p>
              <h3>What wins?</h3>
              <p>
                Going farther wins. Among drivers that finish, the faster lap
                wins. Use <strong>Finish heat</strong> to see the current result
                immediately or <strong>Next result</strong> to run the next heat
                in one step. Each track keeps its own team until reset or
                reload.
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
      {visited.has("arena") && <Arena active={view === "arena"} />}
      {view === "academy" && <Academy model={model!} />}
      {visited.has("training") && (
        <div hidden={!training}>
          <Training active={training} />
        </div>
      )}
      {visited.has("digits") && (
        <div hidden={view !== "digits"}>
          <Digits
            startBlank={"draw" in current && current.draw === true}
            sendToAtlas={sendToAtlas}
            model={model!}
            active={view === "digits"}
            help={guide}
          />
        </div>
      )}
      {visited.has("circuit") && (
        <div hidden={view !== "circuit"}>
          <Circuit active={view === "circuit"} />
        </div>
      )}
    </>
  );
}
