import { useEffect, useState } from "react";

export function Opening() {
  const [phase, setPhase] = useState<"in" | "out" | "done">("in");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(localStorage.getItem("shis-theme") === "dark");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("done");
      return;
    }
    const exit = window.setTimeout(() => setPhase("out"), 1500);
    const done = window.setTimeout(() => setPhase("done"), 2050);
    return () => {
      window.clearTimeout(exit);
      window.clearTimeout(done);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div className={`shis-open ${phase === "out" ? "is-leaving" : ""} ${dark ? "is-dark" : ""}`} role="status" aria-label="SHIS">
      <div className="shis-open-mark" aria-hidden="true">
        {/* Four quarters of the logo: top right from the top, bottom right from the right, bottom left from the bottom, top left from the left. */}
        {["tl", "tr", "bl", "br"].map((part) => (
          <span key={part} className={`shis-open-q shis-open-${part}`}>
            <img src="/care360-logo.png" alt="" width="140" height="160" />
          </span>
        ))}
      </div>
      <p className="shis-open-name">SHIS</p>
      <p className="shis-open-full">School Health Intelligence System</p>
    </div>
  );
}
