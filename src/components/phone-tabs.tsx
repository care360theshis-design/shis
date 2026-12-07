import { useEffect, useId, useState, type ReactNode } from "react";

/** True on a phone-width screen (under 640px). False on the server and on wider screens. */
export function usePhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return phone;
}

export type PhonePane = { id: string; label: string; icon?: string; body: ReactNode };

/**
 * On a phone: a row of tabs, one part shown at a time, so the page stays short.
 * On a wider screen: every part, one after another, as before.
 */
export function PhoneTabs({ panes, label }: { panes: PhonePane[]; label: string }) {
  const phone = usePhone();
  const [open, setOpen] = useState(panes[0]?.id ?? "");
  const base = useId();
  const shown = panes.filter((pane) => pane.body);
  if (!phone || shown.length < 2) return <>{shown.map((pane) => <div key={pane.id} className="contents">{pane.body}</div>)}</>;
  const current = shown.find((pane) => pane.id === open) ?? shown[0];
  return (
    <div className="phone-tabs-wrap">
      <div className="phone-tabs" role="tablist" aria-label={label}>
        {shown.map((pane) => (
          <button
            key={pane.id}
            type="button"
            role="tab"
            id={`${base}-${pane.id}-tab`}
            aria-selected={pane.id === current.id}
            aria-controls={`${base}-${pane.id}`}
            className={pane.id === current.id ? "is-on" : undefined}
            onClick={() => setOpen(pane.id)}
          >
            {pane.icon ? <span aria-hidden="true">{pane.icon}</span> : null}
            {pane.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-${current.id}`} aria-labelledby={`${base}-${current.id}-tab`} className="phone-tabs-pane">
        {current.body}
      </div>
    </div>
  );
}

/** A heading with its list: a fold-out on a phone (first one open), plain on wider screens. */
export function PhoneFold({ title, first, children }: { title: ReactNode; first?: boolean; children: ReactNode }) {
  const phone = usePhone();
  if (!phone) return <>{children}</>;
  return (
    <details className="phone-fold" open={first}>
      <summary>{title}</summary>
      {children}
    </details>
  );
}
