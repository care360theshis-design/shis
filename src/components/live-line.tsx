import type { CSSProperties, PointerEvent, ReactNode } from "react";

/** Hover colours for light and dark mode, cycled word by word. */
const WORD_COLOURS: [string, string][] = [
  ["#0f766e", "#5eead4"],
  ["#1d4ed8", "#7dd3fc"],
  ["#b45309", "#fcd34d"],
  ["#be123c", "#fda4af"],
];

/** Each word lifts a little when the pointer passes over it. */
export function LiveLine({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").map((word, index) => (
        <span key={`${word}-${index}`}>
          {index > 0 ? " " : null}
          <span className="cb-word" style={{ "--w": WORD_COLOURS[index % WORD_COLOURS.length][0], "--wd": WORD_COLOURS[index % WORD_COLOURS.length][1] } as CSSProperties}>{word}</span>
        </span>
      ))}
    </>
  );
}

function lean(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width - 0.5;
  const y = (event.clientY - box.top) / box.height - 0.5;
  event.currentTarget.style.setProperty("--tilt-x", `${(-y * 7).toFixed(2)}deg`);
  event.currentTarget.style.setProperty("--tilt-y", `${(x * 9).toFixed(2)}deg`);
}

function level(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.setProperty("--tilt-x", "0deg");
  event.currentTarget.style.setProperty("--tilt-y", "0deg");
}

/** A heading in a glass card that tilts toward the pointer, with words that lift on hover. */
export function GlassHeading({ text, className = "", children }: { text: string; className?: string; children?: ReactNode }) {
  return (
    <div className={`glass-heading cb-live lg-glass ${className}`} onPointerMove={lean} onPointerLeave={level}>
      <h1 className="font-display text-4xl leading-tight lg:text-5xl">
        <LiveLine text={text} />
      </h1>
      {children}
    </div>
  );
}

/**
 * A section heading as a glass pill that tilts toward the pointer, with words that change colour.
 * Use `bare` inside a card that is already glass: the tilt and words stay, the extra glass does not.
 */
export function GlassTitle({ text, as: Tag = "h2", className = "", bare = false }: { text: string; as?: "h1" | "h2" | "h3"; className?: string; bare?: boolean }) {
  return (
    <div className={`glass-title cb-live ${bare ? "glass-title-bare" : "lg-glass"}`} onPointerMove={lean} onPointerLeave={level}>
      <Tag className={className}>
        <LiveLine text={text} />
      </Tag>
    </div>
  );
}
