import type { PointerEvent, ReactNode } from "react";

/** Each word lifts a little when the pointer passes over it. */
export function LiveLine({ text }: { text: string }) {
  return (
    <>
      {text.split(" ").map((word, index) => (
        <span key={`${word}-${index}`}>
          {index > 0 ? " " : null}
          <span className="cb-word">{word}</span>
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
