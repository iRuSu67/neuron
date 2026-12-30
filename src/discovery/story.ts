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
    action: "Test your handwriting",
    line: "Draw a digit. Can you make the AI change its guess?",
    next: "Try the sample 7. Switch off two neurons, then test the same switch on your handwriting.",
  },
  {
    id: "brain",
    title: "Neural atlas",
    short: "Atlas",
    action: "Follow a signal in 3D",
    line: "See how a few pixels of ink lead to a prediction.",
    next: "The AI sees your drawing as a grid of ink values.",
  },
  {
    id: "academy",
    title: "Academy",
    short: "Puzzles",
    action: "Solve five puzzles",
    line: "Turn a dial to discover how a neuron works.",
    next: "The dotted line marks the goal.",
  },
  {
    id: "training",
    title: "Training lab",
    short: "Train",
    action: "Teach AI to sort shapes",
    line: "Show the AI circles and squares, then test it on new ones.",
    next: "On the first map the AI mistakes the numbered circle for an orange square.",
  },
  {
    id: "circuit",
    title: "Evolution",
    short: "Cars",
    action: "Train a driver",
    line: "The cars steer themselves. You decide how the next drivers learn.",
    next: "A heat is one race. All 24 cars start in the same spot and steer themselves.",
  },
  {
    id: "arena",
    title: "Arena",
    short: "Walkers",
    action: "Teach a robot to walk",
    line: "Train two teams, then race their best walkers.",
    next: "You’ll see one walker while both teams try 24 sets of controls each.",
  },
] as const;
