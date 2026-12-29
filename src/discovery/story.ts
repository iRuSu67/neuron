import type { Drawing, loadModel } from "../model";
export type Model = Awaited<ReturnType<typeof loadModel>>;
export const featured = { layer: 2, index: 7 };
const key = "neuron.discovery.1";
export function hasVisited() {
  try {
    return localStorage.getItem(key) === "seen";
  } catch {
    return false;
  }
}
export function remember() {
  try {
    localStorage.setItem(key, "seen");
  } catch {
    /* Private sessions can still explore. */
  }
}

export function readStory(model: Model, ink: Drawing, off: boolean) {
  return model(ink, off ? [32 + featured.index] : []);
}

export const destinations = [
  {
    id: "digits",
    title: "Digit lab",
    short: "Digits",
    action: "Can you fool the AI?",
    line: "Draw a number and switch off two neurons.",
    next: "Mute two neurons on the sample 7. Try the same switch on your own handwriting.",
  },
  {
    id: "brain",
    title: "Neural atlas",
    short: "Atlas",
    action: "Follow a signal",
    line: "Fly from a pixel to a prediction.",
    next: "Follow a signal through the layers, then pick a light to see its job.",
  },
  {
    id: "academy",
    title: "Academy",
    short: "Learn",
    action: "Learn in five puzzles",
    line: "Start with a single dial. Solve by trying.",
    next: "Find out why a tiny adjustment can change an answer. Each puzzle takes one idea further.",
  },
  {
    id: "training",
    title: "Training lab",
    short: "Train",
    action: "Teach AI to sort dots",
    line: "Watch a machine sort blue circles from orange squares.",
    next: "Find a mistake. Train the model, then see if it can sort dots it has never seen.",
  },
  {
    id: "circuit",
    title: "Evolution",
    short: "Cars",
    action: "Breed a better driver",
    line: "Help 24 cars finish a lap without crashing.",
    next: "Run a heat. The best drivers pass on their steering skills, with small variations.",
  },
  {
    id: "arena",
    title: "Arena",
    short: "Arena",
    action: "Teach a robot to walk",
    line: "Train two teams and race their best walkers.",
    next: "Watch the first attempt. Breed a new generation, then race the champions on fresh ground.",
  },
] as const;
