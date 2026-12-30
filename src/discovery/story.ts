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
    next: "Choose Follow signal. Watch how the AI turns a drawing into a guess, one step at a time.",
  },
  {
    id: "academy",
    title: "Academy",
    short: "Learn",
    action: "Solve five puzzles",
    line: "Turn a dial to discover how a neuron works.",
    next: "Move the dial to the target and check your answer. Each puzzle teaches a new idea.",
  },
  {
    id: "training",
    title: "Training lab",
    short: "Train",
    action: "Teach AI to sort shapes",
    line: "Show the AI circles and squares, then test it on new ones.",
    next: "Find a wrong guess. Watch the line move as the AI learns from examples.",
  },
  {
    id: "circuit",
    title: "Evolution",
    short: "Cars",
    action: "Train a driver",
    line: "The cars steer themselves. You decide how the next drivers learn.",
    next: "Start the first race and follow the leading car. Decide how much the new drivers can vary.",
  },
  {
    id: "arena",
    title: "Arena",
    short: "Arena",
    action: "Teach a robot to walk",
    line: "Train two teams, then race their best walkers.",
    next: "Start training and watch the first walker. After one round you can race the two champions.",
  },
] as const;
