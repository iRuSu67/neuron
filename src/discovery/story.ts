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
    line: "Rewind training to see a boundary take shape.",
    next: "Play training from the start. Switch to 2D and tap the map to test your own point.",
  },
  {
    id: "circuit",
    title: "Evolution",
    short: "Cars",
    action: "Breed a better driver",
    line: "Race cars that learn by survival.",
    next: "Run a heat. The best drivers pass on their steering skills, with small variations.",
  },
  {
    id: "arena",
    title: "Arena",
    short: "Arena",
    action: "Evolve a walk",
    line: "Race creatures that taught themselves to move.",
    next: "Choose a contender. Follow its stride and see how far a few generations can take it.",
  },
] as const;
