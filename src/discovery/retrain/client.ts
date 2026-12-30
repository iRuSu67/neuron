import LabWorker from "./lab.worker?worker&inline";
import { runner, type Command, type Response } from "./runner.ts";
import type { Recipe } from "./recipe.ts";
import { readNetwork } from "../../brain/network.ts";

let sequence = 0;
export function connect(
  weight: (i: number) => number,
  recipe: Recipe,
  reply: (response: Response, local: boolean) => void,
) {
  const id = ++sequence;
  const network = readNetwork(weight);
  let worker: Worker | undefined, local: ReturnType<typeof runner> | undefined;
  let closed = false,
    asleep = false,
    started = false;
  function send(command: Command) {
    if (closed) return;
    if (worker) worker.postMessage(command);
    else local?.receive(command);
  }
  function accept(message: Response) {
    if (closed || message.id !== id) return;
    started = true;
    reply(message, !!local);
  }
  function fallback() {
    worker?.terminate();
    worker = undefined;
    if (local || closed) return;
    if (started) {
      accept({
        kind: "failure",
        id,
        message: "The worker stopped. Reset to retry.",
      });
      return;
    }
    local = runner(accept, 4);
    send({ kind: "open", id, recipe, network });
    if (asleep) send({ kind: "pause", id });
  }
  try {
    worker = new LabWorker();
    worker.onmessage = (e: MessageEvent<Response>) => {
      if (worker) accept(e.data);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      fallback();
    };
    worker.onmessageerror = fallback;
    send({ kind: "open", id, recipe, network });
  } catch {
    fallback();
  }
  return {
    request(kind: "next" | "test", cursor: number, token: number) {
      send({ id, kind, cursor, token });
    },
    cancel() {
      send({ id, kind: "cancel" });
    },
    suspend(value: boolean) {
      asleep = value;
      send({ id, kind: value ? "pause" : "wake" });
    },
    close() {
      closed = true;
      worker?.terminate();
      local?.dispose();
    },
  };
}
