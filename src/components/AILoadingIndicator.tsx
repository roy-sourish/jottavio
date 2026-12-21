import { useEffect, useState } from "react";

const PHRASES = [
  "Jotting it down…",
  "Letting the ink dry…",
  "Chasing the thought…",
  "Overengineering your notes…",
  "Fine. Doing your homework…",
  "Pretending to be smart…",
];

// Drawn as the line, and followed by the pen (offset-path), so the nib always
// sits exactly where the ink ends.
const SQUIGGLE =
  "M6 58C14 34 24 34 22 52C20 66 34 58 38 46C42 34 52 36 48 52C45 66 60 60 64 48C68 36 78 38 74 53C72 64 84 62 92 54";

export default function AILoadingIndicator() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % PHRASES.length);
    }, 4000);

    return () => clearInterval(id);
  }, []);

  return (
    // Hidden from screen readers: the phrase keeps changing. EditorCanvas
    // announces the loading state once instead.
    <div aria-hidden="true" className="pb-4.5 pt-3.5">
      <div className="flex items-center gap-5">
        <svg
          viewBox="0 -4 132 76"
          fill="none"
          className="h-19 w-33 shrink-0 overflow-visible"
        >
          {/* pathLength: lets the CSS count the line as 100 long, whatever it is */}
          <path
            d={SQUIGGLE}
            pathLength="100"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ai-ink stroke-accent"
          />
          {/* Drawn with the tip of the nib at 0,0 */}
          <g
            className="ai-pen"
            style={{ offsetPath: `path("${SQUIGGLE}")`, offsetRotate: "0deg" }}
          >
            <path d="M0 0L5 -14L25 -42L34 -35.5L14 -7.5Z" className="fill-ink" />
            <path d="M0 0L5 -14L14 -7.5Z" className="fill-accent" />
            <path d="M0 0L7 -9" strokeWidth="1.2" className="stroke-sheet" />
            <path d="M21 -36.5L30 -30" strokeWidth="1.6" className="stroke-sheet" />
          </g>
        </svg>
        <span className="font-serif text-lg italic text-ink-muted">
          {PHRASES[index]}
        </span>
      </div>
      {/* The shape of the text to come */}
      <div className="ai-lines mt-5 flex flex-col gap-3.5">
        <div className="h-3 w-[96%] rounded-full bg-line" />
        <div className="h-3 w-[88%] rounded-full bg-line" />
        <div className="h-3 w-[61%] rounded-full bg-line" />
      </div>
    </div>
  );
}
