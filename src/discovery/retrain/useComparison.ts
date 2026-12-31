import { useEffect, useRef, useState } from "react";
import { connect } from "./client";
import type { Pair } from "./data";
import type { Frame } from "./run";
import type { Evidence } from "./runner";
import { policy, type Recipe } from "./recipe";

type Mode = "idle" | "play" | "step" | "test" | "replay";
type View = {
  mode: Mode;
  cursor: number;
  history: Frame[];
  strip: Pair[];
  evidence?: Evidence;
  local?: boolean;
  error?: string;
};
const initial = (play: boolean): View => ({
  mode: play ? "play" : "idle",
  cursor: 0,
  history: [],
  strip: [],
});
export function useComparison(
  weight: (i: number) => number,
  recipe: Recipe,
  active: boolean,
  autoplay: boolean,
) {
  const [view, set] = useState(() => initial(autoplay));
  const engine = useRef<ReturnType<typeof connect> | null>(null);
  const token = useRef(0);
  function stop() {
    token.current++;
    engine.current?.cancel();
    set((v) => ({ ...v, mode: "idle" }));
  }
  useEffect(() => {
    const link = connect(weight, recipe, (message, local) => {
      if ("token" in message && message.token !== token.current) return;
      if (message.kind === "failure") {
        set((v) => ({ ...v, mode: "idle", error: message.message }));
        return;
      }
      if (message.kind === "ready") {
        set((v) => ({
          ...v,
          history: [message.frame],
          strip: message.strip,
          local,
        }));
        return;
      }
      if (message.kind === "result") {
        set((v) => ({ ...v, evidence: message.evidence, mode: "idle" }));
        return;
      }
      const { frame } = message;
      set((v) => ({
        ...v,
        history: [...v.history.slice(0, frame.pass), frame],
        cursor: frame.pass,
        mode: v.mode === "play" && frame.pass < policy.passes ? "play" : "idle",
        evidence: undefined,
      }));
    });
    engine.current = link;
    return () => {
      token.current++;
      link.close();
      engine.current = null;
    };
  }, [weight, recipe]);
  useEffect(() => {
    const sync = () => {
      const freeze = document.hidden || !active;
      if (freeze) stop();
      engine.current?.suspend(freeze);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [active]);

  const { mode, cursor, history } = view;
  const latest = history.length - 1;
  // A pass is requested only when it can be shown. The interval controls reading
  // speed, never metrics. A single step and the final evaluation run immediately.
  useEffect(() => {
    if (!active || document.hidden || mode === "idle" || latest < 0) return;
    const request = ++token.current;
    const timer = setTimeout(
      () => {
        if (request !== token.current || document.hidden) return;
        if (mode === "replay") {
          set((v) => ({
            ...v,
            cursor: cursor + 1,
            mode: cursor + 1 === latest ? "idle" : "replay",
          }));
        } else
          engine.current?.request(
            mode === "test" ? "test" : "next",
            cursor,
            request,
          );
      },
      mode === "replay" || (mode === "play" && cursor > 0) ? 240 : 0,
    );
    return () => clearTimeout(timer);
  }, [active, mode, cursor, latest]);

  function seek(pass: number) {
    stop();
    set((v) => ({ ...v, cursor: pass }));
  }
  function start(mode: Exclude<Mode, "idle">) {
    set((v) => (v.mode !== "idle" || v.error ? v : { ...v, mode }));
  }
  return { ...view, frame: history[cursor], latest, stop, seek, start };
}
export type Comparison = ReturnType<typeof useComparison>;
