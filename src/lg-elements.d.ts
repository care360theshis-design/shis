import type { HTMLAttributes } from "react";

declare global {
  namespace React {
    namespace JSX {
      interface IntrinsicElements {
        "lg-lens": HTMLAttributes<HTMLElement> & { size?: string; x?: string; y?: string };
      }
    }
  }
}

export {};
