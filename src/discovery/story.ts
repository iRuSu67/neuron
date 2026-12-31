import type { Drawing, loadModel } from "../model";
export type Model = Awaited<ReturnType<typeof loadModel>>;
export const featured = { layer: 2, index: 7 };
const key = "neuron.discovery.2";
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
    line: "Make the AI change its guess by switching off two neurons.",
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
    title: "Puzzles",
    short: "Puzzles",
    action: "Solve five puzzles",
    line: "Start with one dial. Can you get the signal to 0.70?",
    next: "The dotted line marks the goal.",
  },
  {
    id: "training",
    title: "Training lab",
    short: "Train",
    action: "Teach AI to sort shapes",
    line: "Watch a boundary take shape as the AI learns from wrong guesses.",
    next: "On the first map the AI mistakes the numbered circle for an orange square.",
  },
  {
    id: "circuit",
    title: "Evolution",
    short: "Cars",
    action: "Train a driver",
    line: "Race 24 cars. Choose how much the next drivers change.",
    next: "A heat is one race. All 24 cars start in the same spot and steer themselves.",
  },
  {
    id: "arena",
    title: "Arena",
    short: "Walkers",
    action: "Teach a robot to walk",
    line: "Race two teams on unfamiliar ground. Will either stay upright?",
    next: "You’ll see one walker while both teams try 24 sets of controls each.",
  },
] as const;
