import { useEffect, useSyncExternalStore, useState } from "react";

function readSession() {
  if (typeof sessionStorage === "undefined") return "";
  if (sessionStorage.getItem("shis-parent-id")) return "parent";
  if (sessionStorage.getItem("shis-staff") === "open") return "staff";
  return "";
}

function readView() {
  const path = typeof location === "undefined" ? "" : location.pathname;
  return `${readSession()}|${path}`;
}

function subscribe(onStoreChange: () => void) {
  const tick = () => onStoreChange();
  window.addEventListener("focus", tick);
  window.addEventListener("shis-session", tick);
  window.addEventListener("popstate", tick);
  const id = window.setInterval(tick, 1000);
  return () => {
    window.removeEventListener("focus", tick);
    window.removeEventListener("shis-session", tick);
    window.removeEventListener("popstate", tick);
    window.clearInterval(id);
  };
}

export function SessionSignOut() {
  const view = useSyncExternalStore(subscribe, readView, () => "|");
  const [ask, setAsk] = useState(false);
  const [session, path = ""] = view.split("|");

  useEffect(() => {
    const open = () => setAsk(true);
    window.addEventListener("shis-ask-signout", open);
    return () => window.removeEventListener("shis-ask-signout", open);
  }, []);

  if (!session && !ask) return null;
  const hindi = typeof localStorage !== "undefined" && localStorage.getItem("shis-lang") === "hi";
  const label = hindi ? "बाहर निकलें" : "Sign out";
  const question = hindi ? "बाहर निकलें?" : "Sign out?";
  const body = hindi ? "इस फ़ोन पर यह रिकॉर्ड बंद हो जाएगा।" : "This closes the record on this phone.";
  const cancel = hindi ? "रद्द करें" : "Cancel";
  const onHome = path === "/";

  function leave() {
    sessionStorage.removeItem("shis-parent-id");
    sessionStorage.removeItem("shis-parent-code");
    sessionStorage.removeItem("shis-staff");
    sessionStorage.removeItem("shis-staff-name");
    sessionStorage.removeItem("shis-staff-token");
    window.dispatchEvent(new Event("shis-session"));
    setAsk(false);
    window.location.assign("/");
  }

  return (
    <>
      {session && !onHome ? (
        <button type="button" className="session-out" onClick={() => setAsk(true)}>
          {label}
        </button>
      ) : null}
      {ask ? (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-[#1c3b2e]/45 p-4" role="dialog" aria-modal="true">
          <div className="signout-sheet w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <p className="font-display text-2xl text-[#12211c]">{question}</p>
            <p className="mt-2 text-sm text-[#12211c]">{body}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="signout-cancel rounded-full border border-[#1e4d3a] bg-white py-2 text-sm font-semibold text-[#12211c]" onClick={() => setAsk(false)}>
                {cancel}
              </button>
              <button type="button" className="signout-go rounded-full bg-[#1e4d3a] py-2 text-sm font-semibold" onClick={leave}>
                {label}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
