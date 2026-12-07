import { useCallback, useEffect, useRef, useState } from "react";
import { closeEmergency, loadEmergencies, loadPushKey, subscribeAlerts, type Emergency } from "@/lib/shis/desk";

type Lang = "en" | "hi";
const T = {
  en: {
    title: "EMERGENCY",
    from: "From the Bal Bharati medical room",
    body: "The school has raised an emergency for",
    call: "Call the school now",
    noPhone: "The school number is not set yet. Please call the school office.",
    coming: "I'm on my way",
    silence: "Silence alarm",
    tap: "Tap anywhere to sound the alarm",
    saved: "The medical room can see that you are on your way.",
    alertsOn: "School alerts are on for this phone.",
    alertsTurn: "Turn on school alerts on this phone",
    alertsWhy: "This phone gets a notification when the medical room sends you a notice, and a loud alert if it raises an emergency, even when SHIS is closed.",
    alertsNo: "This browser cannot show alerts. On iPhone, add SHIS to the Home Screen first (Share → Add to Home Screen), then open it from there.",
    alertsBlocked: "Alerts are blocked for this site. Allow notifications in the browser settings, then try again.",
    alertsFail: "The alert did not turn on. Please try again.",
    loginBanner: "The school raised an emergency for your child. Sign in to see it, or call the school now.",
  },
  hi: {
    title: "आपातकाल",
    from: "बाल भारती मेडिकल रूम से",
    body: "स्कूल ने आपातकाल घोषित किया है:",
    call: "अभी स्कूल को कॉल करें",
    noPhone: "स्कूल का नंबर अभी सेट नहीं है। कृपया स्कूल कार्यालय को कॉल करें।",
    coming: "मैं आ रहा/रही हूँ",
    silence: "अलार्म बंद करें",
    tap: "अलार्म बजाने के लिए कहीं भी टैप करें",
    saved: "मेडिकल रूम देख सकता है कि आप आ रहे हैं।",
    alertsOn: "इस फ़ोन पर स्कूल अलर्ट चालू हैं।",
    alertsTurn: "इस फ़ोन पर स्कूल अलर्ट चालू करें",
    alertsWhy: "मेडिकल रूम सूचना भेजे तो यह फ़ोन सूचना दिखाएगा, और आपातकाल में तेज़ अलर्ट देगा, SHIS बंद होने पर भी।",
    alertsNo: "यह ब्राउज़र अलर्ट नहीं दिखा सकता। iPhone पर पहले SHIS को होम स्क्रीन पर जोड़ें (Share → Add to Home Screen)।",
    alertsBlocked: "इस साइट के अलर्ट बंद हैं। ब्राउज़र सेटिंग में सूचनाएँ चालू करें और फिर कोशिश करें।",
    alertsFail: "अलर्ट चालू नहीं हुआ। फिर कोशिश करें।",
    loginBanner: "स्कूल ने आपके बच्चे के लिए आपातकाल घोषित किया है। देखने के लिए साइन इन करें, या अभी स्कूल को कॉल करें।",
  },
} as const;

const telOf = (phone: string) => phone.replace(/[^\d+]/g, "");

/** A two-tone siren made in the browser, plus vibration on phones that allow it. */
export function useSiren() {
  const ctxRef = useRef<AudioContext | null>(null);
  const buzzRef = useRef<number | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [on, setOn] = useState(false);

  const stop = useCallback(() => {
    if (buzzRef.current) window.clearInterval(buzzRef.current);
    buzzRef.current = null;
    try {
      navigator.vibrate?.(0);
    } catch {
      // Vibration is optional.
    }
    void ctxRef.current?.close().catch(() => undefined);
    ctxRef.current = null;
    setOn(false);
  }, []);

  const start = useCallback(async () => {
    if (ctxRef.current) {
      if (ctxRef.current.state === "suspended") await ctxRef.current.resume().catch(() => undefined);
      setBlocked(ctxRef.current.state !== "running");
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      const ctx = new Ctx();
      const tone = ctx.createOscillator();
      tone.type = "square";
      tone.frequency.value = 880;
      const sweep = ctx.createOscillator();
      sweep.type = "triangle";
      sweep.frequency.value = 0.7;
      const depth = ctx.createGain();
      depth.gain.value = 320;
      sweep.connect(depth).connect(tone.frequency);
      const volume = ctx.createGain();
      volume.gain.value = 0.09;
      tone.connect(volume).connect(ctx.destination);
      tone.start();
      sweep.start();
      ctxRef.current = ctx;
      if (ctx.state === "suspended") await ctx.resume().catch(() => undefined);
      setBlocked(ctx.state !== "running");
    }
    const buzz = () => {
      try {
        navigator.vibrate?.([900, 300, 900, 300, 900]);
      } catch {
        // Vibration is optional.
      }
    };
    buzz();
    buzzRef.current = window.setInterval(buzz, 4000);
    setOn(true);
  }, []);

  useEffect(() => stop, [stop]);
  return { start, stop, on, blocked };
}

type ParentNotice = { id: string; notice_kind: string; alert_status?: string; parent_ack: string; symptoms: string[]; injuries?: string[]; visited_at: string };

/** Full-screen alarm in the parent portal while an emergency is not yet answered. */
export function ParentEmergency({
  notices,
  childName,
  schoolPhone,
  lang,
  onAck,
  onWake,
}: {
  notices: ParentNotice[];
  childName: string;
  schoolPhone: string;
  lang: Lang;
  onAck: (id: string) => Promise<void> | void;
  onWake: () => void;
}) {
  const text = T[lang];
  const open = notices.find((row) => row.notice_kind === "emergency" && row.alert_status === "sent" && row.parent_ack === "none");
  const siren = useSiren();
  const [silenced, setSilenced] = useState<string>("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "shis-emergency") onWake();
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, [onWake]);

  useEffect(() => {
    if (open && silenced !== open.id) void siren.start();
    if (!open) siren.stop();
    // The siren hook's functions are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open?.id, silenced]);

  useEffect(() => {
    if (!open) return;
    const title = document.title;
    let flip = false;
    const timer = window.setInterval(() => {
      flip = !flip;
      document.title = flip ? `🚨 ${text.title}` : title;
    }, 900);
    return () => {
      window.clearInterval(timer);
      document.title = title;
    };
  }, [open, text.title]);

  if (!open) {
    return done ? (
      <p role="status" className="emergency-done">
        ✓ {text.saved}
      </p>
    ) : null;
  }
  const what = [...(open.symptoms || []), ...(open.injuries || [])].join(", ");
  const tel = telOf(schoolPhone);

  return (
    <div className="emergency-overlay" role="alertdialog" aria-modal="true" aria-labelledby="emergency-title" onClick={() => siren.blocked && void siren.start()}>
      <div className="emergency-card">
        <div className="emergency-beacon" aria-hidden="true" />
        <p id="emergency-title" className="emergency-title">
          {text.title}
        </p>
        <p className="emergency-from">{text.from}</p>
        <p className="emergency-body">
          {text.body} <strong>{childName}</strong>.
          {what ? <span className="emergency-what"> ({what})</span> : null}
        </p>
        <p className="emergency-time">{new Date(open.visited_at).toLocaleTimeString(lang === "hi" ? "hi-IN" : "en-IN", { hour: "2-digit", minute: "2-digit" })}</p>
        {siren.blocked ? <p className="emergency-tap">{text.tap}</p> : null}
        {tel ? (
          <a href={`tel:${tel}`} className="emergency-call">
            📞 {text.call} · {schoolPhone}
          </a>
        ) : (
          <p className="emergency-nophone">{text.noPhone}</p>
        )}
        <div className="emergency-actions">
          <button
            type="button"
            className="emergency-coming"
            onClick={async (event) => {
              event.stopPropagation();
              siren.stop();
              await onAck(open.id);
              setDone(true);
              window.setTimeout(() => setDone(false), 8000);
            }}
          >
            {text.coming}
          </button>
          <button
            type="button"
            className="emergency-silence"
            onClick={(event) => {
              event.stopPropagation();
              siren.stop();
              setSilenced(open.id);
            }}
          >
            {siren.on ? text.silence : "🔇"}
          </button>
        </div>
      </div>
    </div>
  );
}

function keyBytes(base64url: string) {
  const padded = (base64url + "===".slice((base64url.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

/** Lets a parent turn on emergency alerts on this phone (standard browser push). */
export function AlertsToggle({ studentId, code, lang }: { studentId: string; code: string; lang: Lang }) {
  const text = T[lang];
  const [state, setState] = useState<"idle" | "busy" | "on" | "no" | "blocked" | "fail">("idle");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState("no");
      return;
    }
    if (Notification.permission === "denied") setState("blocked");
    void navigator.serviceWorker.getRegistration("/shis-alerts-sw.js").then(async (registration) => {
      const existing = await registration?.pushManager.getSubscription();
      if (existing && Notification.permission === "granted") {
        setState("on");
        // Keep the school's list in step with this phone.
        void subscribeAlerts({ data: { student: studentId, code, subscription: existing.toJSON() } }).catch(() => undefined);
      }
    });
  }, [studentId, code]);

  async function turnOn() {
    setState("busy");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "idle");
        return;
      }
      const registration = await navigator.serviceWorker.register("/shis-alerts-sw.js");
      await navigator.serviceWorker.ready;
      const { publicKey } = await loadPushKey();
      const subscription =
        (await registration.pushManager.getSubscription()) ||
        (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
      await subscribeAlerts({ data: { student: studentId, code, subscription: subscription.toJSON() } });
      setState("on");
    } catch {
      setState("fail");
    }
  }

  if (state === "on") return <p className="alerts-on">🔔 {text.alertsOn}</p>;
  return (
    <div className="alerts-box">
      <p className="text-sm">{text.alertsWhy}</p>
      {state === "no" ? <p className="mt-2 text-sm font-semibold">{text.alertsNo}</p> : null}
      {state === "blocked" ? <p className="mt-2 text-sm font-semibold">{text.alertsBlocked}</p> : null}
      {state === "fail" ? <p className="mt-2 text-sm font-semibold">{text.alertsFail}</p> : null}
      {state !== "no" ? (
        <button type="button" disabled={state === "busy"} onClick={() => void turnOn()} className="alerts-turn">
          🔔 {text.alertsTurn}
        </button>
      ) : null}
    </div>
  );
}

/** Shown on the parent sign-in page when they arrive from an emergency alert. */
export function EmergencyLoginBanner({ lang, schoolPhone }: { lang: Lang; schoolPhone: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    setShow(new URLSearchParams(window.location.search).get("emergency") === "1");
  }, []);
  if (!show) return null;
  const tel = telOf(schoolPhone);
  return (
    <div className="emergency-login" role="alert">
      <p>🚨 {T[lang].loginBanner}</p>
      {tel ? (
        <a href={`tel:${tel}`} className="emergency-call">
          📞 {T[lang].call} · {schoolPhone}
        </a>
      ) : null}
    </div>
  );
}

const ACK_TEXT: Record<string, { en: string; hi: string }> = {
  none: { en: "Parent has not answered yet", hi: "अभिभावक ने अभी जवाब नहीं दिया" },
  coming: { en: "Parent is on the way", hi: "अभिभावक आ रहे हैं" },
  seen: { en: "Parent has seen it", hi: "अभिभावक ने देख लिया" },
  call: { en: "Parent asked for a call", hi: "अभिभावक ने कॉल माँगी" },
  contacted_school: { en: "Parent contacted the school", hi: "अभिभावक ने स्कूल से संपर्क किया" },
  responded: { en: "Parent replied", hi: "अभिभावक ने जवाब दिया" },
};

/** Staff: every open emergency, the parent's answer, and a one-tap call. Refreshes every 10 seconds. */
export function EmergencyBoard({ lang, bump, onError }: { lang: Lang; bump: number; onError: (message: string) => void }) {
  const [rows, setRows] = useState<Emergency[]>([]);
  const hi = lang === "hi";

  const load = useCallback(() => {
    void loadEmergencies({ data: { at: Date.now() } })
      .then((list) => setRows(list as Emergency[]))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 10000);
    return () => window.clearInterval(timer);
  }, [load, bump]);

  if (!rows.length) return null;
  return (
    <section className="emergency-board" aria-live="assertive">
      {rows.map((row) => {
        const tel = telOf(row.phone || "");
        const answered = row.parent_ack && row.parent_ack !== "none";
        return (
          <article key={row.id} className={`emergency-row ${answered ? "is-answered" : ""}`}>
            <div className="min-w-0">
              <p className="emergency-row-title">
                🚨 {hi ? "आपातकाल" : "Emergency"} · {row.name} · {row.class_key}
              </p>
              <p className="text-sm">
                {new Date(row.emergency_at).toLocaleTimeString(hi ? "hi-IN" : "en-IN", { hour: "2-digit", minute: "2-digit" })}
                {[...(row.symptoms || []), ...(row.injuries || [])].length ? ` · ${[...(row.symptoms || []), ...(row.injuries || [])].join(", ")}` : ""}
              </p>
              <p className="text-sm font-semibold">
                {(ACK_TEXT[row.parent_ack] || ACK_TEXT.responded)[hi ? "hi" : "en"]}
                {row.parent_reply ? `: “${row.parent_reply}”` : ""}
              </p>
              <p className="text-xs opacity-80">
                {row.alertPhones > 0
                  ? hi
                    ? `अलर्ट ${row.alertPhones} फ़ोन पर गया।`
                    : `Alert sent to ${row.alertPhones} phone${row.alertPhones === 1 ? "" : "s"}.`
                  : hi
                    ? "अभिभावक ने फ़ोन अलर्ट चालू नहीं किए हैं। उन्हें कॉल करें।"
                    : "The parent has not turned on phone alerts. Call them."}
              </p>
            </div>
            <div className="emergency-row-actions">
              {tel ? (
                <a href={`tel:${tel}`} className="emergency-call-parent">
                  📞 {hi ? "अभिभावक को कॉल करें" : "Call parent"} · {row.phone}
                </a>
              ) : (
                <span className="text-xs">{hi ? "फ़ोन नंबर दर्ज नहीं है" : "No phone on record"}</span>
              )}
              <button
                type="button"
                className="emergency-close"
                onClick={() =>
                  void closeEmergency({ data: { id: row.id } })
                    .then(load)
                    .catch((err: Error) => onError(err.message || "Not closed."))
                }
              >
                {hi ? "आपातकाल बंद करें" : "Close emergency"}
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
