import { useEffect, useState } from "react";

export type Slide = { src: string; alt: string; caption?: string };

/** Just the photos, fading one into the next, for a backdrop that has its own text on top. */
export function FadingPhotos({ slides, interval = 5500 }: { slides: Slide[]; interval?: number }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setAt((now) => (now + 1) % slides.length);
    }, interval);
    return () => window.clearInterval(timer);
  }, [slides.length, interval]);
  return (
    <>
      {slides.map((slide, index) => (
        <img key={slide.src} src={slide.src} alt={index === at ? slide.alt : ""} aria-hidden={index === at ? undefined : true} loading={index === 0 ? "eager" : "lazy"} className={`fading-photo${index === at ? " is-on" : ""}`} />
      ))}
    </>
  );
}

/**
 * A photo banner that changes by itself: one photo fades into the next every few seconds.
 * Big banners with captions wait while the mouse or keyboard is on them, so a caption can be read.
 * Every banner has a pause button. For people who ask for less motion, photos still change, without the zoom.
 */
export function PhotoCarousel({
  slides,
  label,
  className = "",
  interval = 5000,
  captions = true,
}: {
  slides: Slide[];
  label: string;
  className?: string;
  interval?: number;
  captions?: boolean;
}) {
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const waitOnHover = captions;

  useEffect(() => {
    if (count < 2 || paused || (held && waitOnHover)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setAt((now) => (now + 1) % count);
    }, interval);
    return () => window.clearInterval(timer);
  }, [count, held, paused, waitOnHover, interval]);

  if (count === 0) return null;
  const current = slides[at % count];

  return (
    <figure
      className={`photo-carousel ${className}`}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="photo-carousel-frame">
        {slides.map((slide, index) => (
          <img
            key={slide.src}
            src={slide.src}
            alt={index === at ? slide.alt : ""}
            aria-hidden={index === at ? undefined : true}
            loading={index === 0 ? "eager" : "lazy"}
            className={index === at ? "is-on" : undefined}
          />
        ))}
        {captions && current.caption ? (
          <figcaption className="photo-carousel-caption" aria-live={paused ? "polite" : "off"}>
            {current.caption}
          </figcaption>
        ) : null}
      </div>
      {count > 1 ? (
        <div className="photo-carousel-controls">
          <button type="button" className="photo-carousel-pause" aria-label={paused ? "Play the photos" : "Pause the photos"} onClick={() => setPaused((now) => !now)}>
            {paused ? "▶" : "❚❚"}
          </button>
          {slides.map((slide, index) => (
            <button
              key={slide.src}
              type="button"
              className={`photo-carousel-dot${index === at ? " is-on" : ""}`}
              aria-label={`Photo ${index + 1} of ${count}`}
              aria-current={index === at ? "true" : undefined}
              onClick={() => setAt(index)}
            />
          ))}
        </div>
      ) : null}
    </figure>
  );
}
