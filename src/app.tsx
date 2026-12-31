import { FieldGuide } from "./discovery/FieldGuide";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BookOpen, LayoutGrid, Moon, Sun } from "lucide-react";
import { examples, loadModel, type Drawing } from "./model";
import { positionRoute } from "./discovery/shift";
import { retrainRoute } from "./discovery/retrain/recipe";
import { Retrain } from "./discovery/retrain/Retrain";
import { PositionLab } from "./discovery/PositionLab";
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

import { Essay } from "./discovery/essay/Essay";
import { Opening, Wordmark } from "./discovery/Opening";
import { Hub } from "./discovery/Hub";
import {
  destinations as routes,
  hasVisited,
  remember,
} from "./discovery/story";
import "./discovery/discovery.css";
import "./discovery/digits.css";
import "./discovery/academy.css";

// Snapshot the landing route for this document. Back to a bare URL must
// still return to the story after the reader has opened their first lab.
const startWithStory = !hasVisited() || import.meta.env.MODE === "story";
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
  if (location.hash === "#story" || (!location.hash && startWithStory))
    return { id: "story", title: "How does AI actually work?" };
  if (location.hash.startsWith("#training/run/"))
    return { id: "training", title: "Training lab" };
  if (location.hash === "#intro")
    return { id: "intro", title: "How AI reads handwriting" };
  const retrain = retrainRoute(location.hash);
  if (retrain) return { id: "retrain", title: "Train a copy", retrain };
  const start = positionRoute(location.hash);
  if (start)
    return {
      id: "position",
      title: "Digit position test",
      start,
      hash: location.hash,
    };
  if (location.hash === "#digits/draw")
    return { id: "digits", title: "Digit lab", draw: true };
  const lab = routes.find((r) => location.hash === "#" + r.id);
  if (lab) return lab;
  return { id: "explore", title: "Explore" };
}
function startDrawing(routeId: string): AtlasInput {
  return {
    ink: routeId === "#digits/draw" ? [] : examples[7],
    disabled: [],
    origin: "digits",
  };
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
      ?.setAttribute("content", night ? "#141618" : "#faf9f4");
    try {
      localStorage.setItem("neuron.theme", night ? "night" : "day");
    } catch {}
  }, [night]);
  const [current, navigate] = useState(route);
  const view = current.id;
  // Start only the chosen experiment. Keep its state for return visits in this tab.
  const [visited, setVisited] = useState(() => new Set([view]));
  // A single experiment follows the visitor between the pad and the trained Atlas.
  // Intro demonstrations and generated networks keep their own controls.
  const [trial, save] = useState<AtlasInput | undefined>(() =>
    view === "digits" ? startDrawing(location.hash) : undefined,
  );
  const [intro, sendToAtlas] = useState<AtlasInput>();
  const storyScroll = useRef(0);
  const paper = useRef<Drawing>([]);
  const [replay, restart] = useState(0);
  const focusStart = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const change = () => {
      guide.current?.close();
      const next = route();
      if (current.id === "story" && next.id !== "story") {
        storyScroll.current = window.scrollY;
        remember();
        // Seed a fresh Digits session with the original strokes only. An
        // existing lab session is replaced only by the explicit Inspect link.
        const ink = paper.current;
        if (ink.length)
          save((old) => old ?? { ink, disabled: [], origin: "digits" });
      }
      if (next.id !== "brain") sendToAtlas(undefined);
      if (next.id === "digits") {
        const fromLesson = current.id === "academy";
        const draw =
          location.hash === "#digits/draw" &&
          (fromLesson || current.id === "intro");
        save((old) =>
          !old || (draw && examples.includes(old.ink))
            ? { ...startDrawing(location.hash), fromLesson }
            : old.origin === "atlas" || fromLesson
              ? { ...old, origin: "digits", fromLesson }
              : old,
        );
      }
      setVisited((ids) =>
        ids.has(next.id) ? ids : new Set([...ids, next.id]),
      );
      navigate(next);
      window.scrollTo(0, 0);
      focusStart.current?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [current.id]);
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
      {visited.has("story") && (
        <div hidden={view !== "story"}>
          <Essay
            model={model!}
            active={view === "story"}
            resume={storyScroll}
            replay={replay}
            paper={paper}
            save={save}
            theme={theme}
          />
        </div>
      )}
      {view === "intro" && (
        <Opening model={model!} sendToAtlas={sendToAtlas} theme={theme} />
      )}
      {view === "explore" && (
        <Hub
          model={model!}
          theme={theme}
          trial={trial}
          replay={() => {
            storyScroll.current = 0;
            restart((n) => n + 1);
          }}
        />
      )}
      {view !== "story" && view !== "intro" && view !== "explore" && (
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
                  aria-current={
                    view === id ||
                    ((view === "position" || view === "retrain") &&
                      id === "digits")
                      ? "page"
                      : undefined
                  }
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
      <Brain
        entry={intro ?? (trial?.ink.length ? trial : undefined)}
        save={save}
        active={view === "brain"}
      />
      {visited.has("arena") && <Arena active={view === "arena"} />}
      {view === "academy" && <Academy model={model!} />}
      {visited.has("training") && (
        <div hidden={!training}>
          <Training active={training} />
        </div>
      )}
      {view === "position" && "start" in current && current.start && (
        <PositionLab
          key={current.hash}
          model={model!}
          trial={trial}
          start={current.start}
        />
      )}
      {visited.has("retrain") && (
        <Retrain
          model={model!}
          entry={"retrain" in current ? current.retrain : null}
        />
      )}
      {visited.has("digits") && trial && (
        <div hidden={view !== "digits"}>
          <Digits
            trial={trial}
            save={save}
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
