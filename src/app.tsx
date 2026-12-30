import { FieldGuide } from "./discovery/FieldGuide";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BookOpen, LayoutGrid, Moon, Sun } from "lucide-react";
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
    return { id: "intro", title: "How AI reads handwriting" };
  if (location.hash === "#digits/draw")
    return { id: "digits", title: "Digit lab", draw: true };
  const lab = routes.find((r) => location.hash === "#" + r.id);
  if (lab) return lab;
  if (location.hash === "#explore" || hasVisited())
    return { id: "explore", title: "Explore" };
  return { id: "intro", title: "How AI reads handwriting" };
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
  const drawing = useRef<AtlasInput | null>(null);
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
  const place = routes.find((r) => r.id === view);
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
      {view === "intro" && (
        <Opening model={model!} sendToAtlas={sendToAtlas} theme={theme} />
      )}
      {view === "explore" && <Hub model={model!} theme={theme} />}
      {view !== "intro" && view !== "explore" && (
        <header className="lab-header">
          <div className="nav wrap">
            <div className="ds-home">
              <Wordmark />
              <a
                href="#explore"
                aria-label="Explore"
                title="Explore all six experiments"
              >
                <LayoutGrid size={15} /> Explore
              </a>
            </div>
            <nav aria-label="Experiments">
              {routes.map(({ id, short, action }) => (
                <a
                  key={id}
                  aria-label={short}
                  title={action}
                  href={"#" + id}
                  onClick={(e) => {
                    if (
                      id === "brain" &&
                      view === "digits" &&
                      drawing.current &&
                      !e.metaKey &&
                      !e.ctrlKey &&
                      !e.shiftKey &&
                      !e.altKey
                    )
                      sendToAtlas({ ...drawing.current });
                  }}
                  aria-current={view === id ? "page" : undefined}
                >
                  <span>{short}</span>
                  <span>{short}</span>
                </a>
              ))}
            </nav>
            <div className="utilities">
              {place && (
                <button
                  className="guide"
                  aria-label="Field guide"
                  aria-haspopup="dialog"
                  title="Field guide"
                  onClick={() => {
                    const d = guide.current!;
                    d.showModal();
                    d.scrollTop = 0;
                  }}
                >
                  <BookOpen size={17} /> <span>Guide</span>
                </button>
              )}
              {theme}
            </div>
          </div>
        </header>
      )}
      {place && <FieldGuide key={view} place={place} guide={guide} />}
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
            snapshot={drawing}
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
