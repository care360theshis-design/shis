import { useEffect, useRef } from "react";

export function GlassCursor() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const blockMenu = (event: Event) => event.preventDefault();
    window.addEventListener("contextmenu", blockMenu, true);
    const el = ref.current;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!el || !fine || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return () => window.removeEventListener("contextmenu", blockMenu, true);
    }

    document.documentElement.classList.add("has-glass-cursor");
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    let frame = 0;
    const dot = el.querySelector(".cursor-dot") as HTMLElement | null;

    const loop = () => {
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (dot) {
        const dx = tx + (x - tx) * 0.35;
        const dy = ty + (y - ty) * 0.35;
        dot.style.transform = `translate3d(${dx - x}px, ${dy - y}px, 0)`;
      }
      frame = requestAnimationFrame(loop);
    };

    const onMove = (event: PointerEvent) => {
      tx = event.clientX;
      ty = event.clientY;
      const target = event.target instanceof Element ? event.target : null;
      const hot = target?.closest("a, button, summary, [role='button'], input, textarea, select, label");
      el.dataset.state = hot ? "link" : "idle";
    };
    const show = () => {
      if (el.dataset.state === "hidden") el.dataset.state = "idle";
    };
    const hide = () => {
      el.dataset.state = "hidden";
    };
    const down = () => {
      el.dataset.pressed = "true";
    };
    const up = () => {
      el.dataset.pressed = "false";
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    document.documentElement.addEventListener("mouseleave", hide);
    document.documentElement.addEventListener("mouseenter", show);
    frame = requestAnimationFrame(loop);
    el.dataset.state = "idle";

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("contextmenu", blockMenu, true);
      document.documentElement.removeEventListener("mouseleave", hide);
      document.documentElement.removeEventListener("mouseenter", show);
      document.documentElement.classList.remove("has-glass-cursor");
    };
  }, []);

  return (
    <div ref={ref} className="cursor-follower" data-state="hidden" data-pressed="false" aria-hidden="true">
      <span className="cursor-dot" />
    </div>
  );
}
