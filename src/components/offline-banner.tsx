import { useEffect, useState } from "react";

/** A plain banner while the device has no connection, so a failed save never looks like a broken button. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  const [back, setBack] = useState(false);

  useEffect(() => {
    setOffline(!navigator.onLine);
    let timer = 0;
    const down = () => {
      window.clearTimeout(timer);
      setBack(false);
      setOffline(true);
    };
    const up = () => {
      setOffline(false);
      setBack(true);
      timer = window.setTimeout(() => setBack(false), 3500);
    };
    window.addEventListener("offline", down);
    window.addEventListener("online", up);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("offline", down);
      window.removeEventListener("online", up);
    };
  }, []);

  if (!offline && !back) return null;
  const hindi = typeof document !== "undefined" && document.documentElement.lang === "hi";
  return (
    <div role={offline ? "alert" : "status"} className={`offline-banner ${offline ? "is-offline" : "is-back"}`}>
      {offline
        ? hindi
          ? "आप ऑफ़लाइन हैं। कनेक्शन लौटने तक कुछ सहेजा नहीं जा सकता। लिखी हुई विज़िट इस टैब में रखी है।"
          : "You're offline. Nothing can be saved until the connection is back. A visit you are typing is kept in this tab."
        : hindi
          ? "फिर से ऑनलाइन। अब आप सहेज सकते हैं।"
          : "Back online. You can save again."}
    </div>
  );
}
