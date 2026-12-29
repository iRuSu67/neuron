import { useEffect, useState } from "react";

// Respect the OS default and stop a running scene if the preference changes.
// Visitors can still opt into playback explicitly in either setting.
export function usePlayback() {
  const [playing, play] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => {
      if (media.matches) play(false);
    };
    media.addEventListener("change", reduce);
    return () => media.removeEventListener("change", reduce);
  }, []);
  return [playing, play] as const;
}
