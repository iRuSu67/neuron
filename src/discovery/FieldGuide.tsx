import { ArrowRight, X } from "lucide-react";
import type { RefObject } from "react";
import licenses from "../../THIRD_PARTY.txt?raw";
import { destinations } from "./story";

type Experiment = (typeof destinations)[number];

// Digit lab has its own guide with a live two-neuron demonstration.
const directions = {
  brain: {
    title: "Where does a guess come from?",
    first: "Trace a drawing",
    watch:
      "Each light represents a number in the calculation. The path follows one signal from a small square of ink to the winning digit. Other paths matter too.",
    try: "Use Next stop to go at your own speed. Exit the journey, then select a light to see what it contributes.",
    detail: "Moving around the map",
    more: "Drag to turn the view and pinch to zoom. On a keyboard, use the arrows to rotate, G to follow a signal and R to reset the view. The brain shape is an illustration of the calculation. The large network uses generated weights.",
  },
  academy: {
    title: "Learn by changing one thing",
    first: "Start with the dial",
    watch:
      "The weight works like a volume knob for the incoming signal. Watch the output, the number that comes out of the neuron. The goal in the first puzzle is 0.70.",
    try: "Use Show hint when you get stuck. Check answer explains your attempt. Change your answer and try again as often as you like.",
    detail: "Revisit a puzzle",
    more: "Use the numbered lessons to return to any puzzle. Solved lessons are remembered on this device when storage is available. Reset progress clears those check marks.",
  },
  training: {
    title: "Can the AI sort new examples?",
    first: "Start with Rings",
    watch:
      "A dot’s color is the answer. The background is the AI’s guess. A white ring marks a mistake. Choose Find a miss and then Start training. See whether the dot ends up on the right side of the line.",
    try: "Choose Test on fresh points. The AI never practiced on those 256 points. Compare with its untrained guesses to see what it learned.",
    detail: "Understand the chart and Free lab",
    more: "Each pass, or epoch, uses 128 practice points. Loss measures how wrong the guesses are. If practice loss keeps falling while fresh loss climbs, the AI may be memorizing examples. Try Overfitting to see it happen.",
  },
  circuit: {
    title: "Can a car learn to steer?",
    first: "Let the cars drive",
    watch:
      "Start first heat sends 24 cars from the same spot. A heat is one race. The cyan car is in front. Crosses mark cars that dropped out. The farther a car goes, the better. For a full lap, the fastest driver wins.",
    try: "The two best drivers return. Choose Copies to keep the other drivers’ inherited controls unchanged or Mixed to try variations. Compare the leader with the first winner’s purple trail.",
    detail: "How the drivers work",
    more: "Five sensors measure the distance to the track edge. A small neural network turns those readings into steering and throttle. Controls stay fixed during a heat. Between heats, 22 new drivers copy one of the top four. Each track keeps its own drivers until reset or reload.",
  },
  arena: {
    title: "Can a robot learn to walk?",
    first: "Watch the first attempt",
    watch:
      "You see one robot, but all 48 are trying their own movements. Early falls are expected. Finish skips to the result. A fall scores zero even if the robot slid forward.",
    try: "Breed next gives successful walkers another chance and tries variations of their movements. Compare the best distance with the first generation, then race the champions.",
    detail: "What counts as walking?",
    more: "At least two different feet have to step. Sliding reduces the credit for moving forward. In the tournament both champions try the same five new courses. A good result on familiar ground may not carry over.",
  },
};

export function FieldGuide({
  place,
  guide,
}: {
  place: Experiment;
  guide: RefObject<HTMLDialogElement | null>;
}) {
  if (place.id === "digits") return null;
  const d = directions[place.id];
  return (
    <dialog ref={guide} aria-labelledby="topic" className="ds-guide">
      <button aria-label="Close guide" onClick={() => guide.current?.close()}>
        <X size={19} />
      </button>
      <h2 id="topic">{d.title}</h2>
      <h3>{d.first}</h3>
      <p>{place.next}</p>
      <h3>What to watch</h3>
      <p>{d.watch}</p>
      <h3>What to try next</h3>
      <p>{d.try}</p>
      <details>
        <summary>{d.detail}</summary>
        <p>{d.more}</p>
        {place.id === "training" && (
          <>
            <p>
              Open a copy of a clean challenge in Free lab or start a separate
              model. Select a point to inspect its prediction. In 3D, drag or
              use the orbit buttons to rotate. Select a hidden neuron to see
              where it responds.
            </p>
            <p>
              Save a checkpoint, rewind and change the learning rate to try
              another path. Trace gradient shows which examples push a weight up
              or down. Restore returns to your checkpoint. Saved runs lets you
              keep a copy, export it or share a link.
            </p>
          </>
        )}
      </details>
      <details>
        <summary>Software and font licenses</summary>
        <pre>{licenses}</pre>
      </details>
      <a href="#intro">
        Try the handwriting intro <ArrowRight size={16} />
      </a>
    </dialog>
  );
}
