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
    start: (
      <>
        Choose <strong>Follow signal</strong>. Find the highlighted square in
        the drawing. Each step shows where its signal goes next.
      </>
    ),
    watch:
      "Brighter neurons send stronger signals within each layer. The path shows one way the ink helps the winning digit. A muted neuron stays silent, so the path follows signals that still get through.",
    try: (
      <>
        Use <strong>Next</strong> to move at your pace.{" "}
        <strong>Signal math</strong> pauses the journey and shows the
        calculation. At the finish, choose <strong>Why</strong> to cover a
        square of ink and run the classifier again.
      </>
    ),
    detail: "Moving around the map",
    more: "Drag to turn the view and pinch to zoom. On a keyboard, use the arrows to rotate, G to follow a signal and R to reset the view. The brain shape and moving lights illustrate the calculation. Only some connections are drawn. The large network uses generated weights.",
  },
  academy: {
    title: "Learn by changing one thing",
    first: "Start with the dial",
    start: (
      <>
        Turn the dial or move the slider until the blue bar reaches it. Choose{" "}
        <strong>Check answer</strong>.
      </>
    ),
    watch:
      "The dial changes the weight, a multiplier for the incoming signal. The blue bar shows the output. Aim for 0.70 in the first puzzle.",
    try: (
      <>
        If the bar is too low, increase the weight. Use{" "}
        <strong>Show hint</strong> for a clue in any puzzle. You can try again
        as often as you like.
      </>
    ),
    detail: "Revisit a puzzle",
    more: "Use the numbered lessons to return to any puzzle. Solved lessons are remembered on this device when storage is available. Reset progress clears those check marks.",
  },
  training: {
    title: "Can the AI sort new examples?",
    first: "Start with Rings",
    start: (
      <>
        Choose <strong>One pass</strong> to see if it fixes that mistake.
      </>
    ),
    watch: (
      <>
        The shapes stay put. The background shows the AI’s guesses. A white ring
        marks a mistake. As the line moves, watch for the ring to disappear.{" "}
        <strong>Find a miss</strong> picks another example.
      </>
    ),
    try: (
      <>
        Switch from <strong>Practice</strong> to <strong>Fresh</strong> to see
        256 shapes the AI never practiced on. Choose{" "}
        <strong>Show untrained guesses</strong> to compare the same shapes
        before and after training.
      </>
    ),
    detail: "Understand the chart and Free lab",
    more: "Each pass, or epoch, uses 128 practice points. Loss measures how wrong the guesses are. If practice loss keeps falling while fresh loss climbs, the AI may be memorizing examples. Try Overfitting to see it happen.",
  },
  circuit: {
    title: "Can a car learn to steer?",
    first: "Let the cars drive",
    start: (
      <>
        Choose <strong>Start first heat</strong> to watch them separate.
      </>
    ),
    watch:
      "The ring follows the front car, then marks the best run when the heat ends. Crosses mark cars that stopped. Even a crashed car can hold the distance record. For a full lap, the fastest time wins.",
    try: (
      <>
        Choose <strong>Copies</strong>, then <strong>Next result</strong>. Try{" "}
        <strong>Mixed</strong> to vary the inherited controls and run another
        heat. <strong>Next result</strong> skips the animation. The dashed path
        shows the first winner’s route. After a full lap, use{" "}
        <strong>Test</strong> to try the winning driver on a different track.
      </>
    ),
    detail: "How the drivers work",
    more: "Five sensors measure the distance to the track edge. A small neural network turns those readings into steering and throttle. Controls stay fixed during a heat. The two best drivers return. Each of the other 22 inherits controls from one of the top four. Each track keeps its own drivers until reset or reload.",
  },
  arena: {
    title: "Can a robot learn to walk?",
    first: "Watch the first attempt",
    start: (
      <>
        Choose <strong>Start training</strong> to watch the trial.{" "}
        <strong>Skip to result</strong> finishes the round immediately.
      </>
    ),
    watch: (
      <>
        The number beside <strong>moved</strong> identifies the walker on
        screen. <strong>Score</strong> counts distance with feet on the ground
        and subtracts slipping. A fall scores zero. <strong>Best</strong>{" "}
        belongs to the best walker in the last completed round.
      </>
    ),
    try: (
      <>
        <strong>Replay winner</strong> shows who won. Choose{" "}
        <strong>Watch next round</strong> to see the next attempt.{" "}
        <strong>Skip next round</strong> runs the same round instantly. Compare
        the champions on familiar ground, then try <strong>Race</strong> on a
        new course.
      </>
    ),
    detail: "What counts as walking?",
    more: "The floor marker follows the body. Two different feet must step to earn distance. Each team keeps its best two walkers and varies the others. The tournament adds up all five courses, so winning the last one may still leave a team behind.",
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
      <p>
        {place.next} {d.start}
      </p>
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
              Choose Copy to Free lab to keep this model and timeline, or Open Free
              lab to visit your separate workspace. Select a point to inspect
              its prediction. In 3D, drag or use the orbit buttons to rotate.
              Select a hidden neuron to see where it responds.
            </p>
            <p>
              Save a checkpoint, rewind and change the learning rate to try
              another path. Open Edit network &amp; learning rate. Trace
              gradient shows which examples push a weight up or down. Restore
              returns to your checkpoint. Saved runs lets you keep a copy,
              export it or share a link.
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
