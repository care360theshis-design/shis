import { useEffect } from "react";

export function ClickMark() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const marks = new Set<HTMLSpanElement>();
    const onDown = (event: PointerEvent) => {
      if (reduce.matches || event.button !== 0) return;
      const mark = document.createElement("span");
      mark.className = "shis-click";
      mark.style.left = `${event.clientX}px`;
      mark.style.top = `${event.clientY}px`;
      document.body.append(mark);
      marks.add(mark);
      if (marks.size > 8) {
        const oldest = marks.values().next().value;
        if (oldest) {
          oldest.remove();
          marks.delete(oldest);
        }
      }
      window.setTimeout(() => {
        mark.remove();
        marks.delete(mark);
      }, 420);
    };
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      marks.forEach((mark) => mark.remove());
    };
  }, []);
  return null;
}
