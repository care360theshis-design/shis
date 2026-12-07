import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { loadEmergencyCard, STAFF_TOKEN_KEY, type EmergencyCard } from "@/lib/shis/desk";

const tel = (phone: string) => phone.replace(/[^\d+]/g, "");

/** Opened from the QR on a student's emergency card. Signed-in staff only. */
export function EmergencyCardPage({ studentSchoolId }: { studentSchoolId: string }) {
  const [state, setState] = useState<"loading" | "signin" | "ready" | "missing">("loading");
  const [card, setCard] = useState<EmergencyCard | null>(null);
  const [schoolPhone, setSchoolPhone] = useState("");

  useEffect(() => {
    if (!/^\d{6}$/.test(studentSchoolId)) {
      setState("missing");
      return;
    }
    if (!sessionStorage.getItem(STAFF_TOKEN_KEY)) {
      sessionStorage.setItem("shis-after-login", `/card/${studentSchoolId}`);
      setState("signin");
      return;
    }
    void loadEmergencyCard({ data: { studentSchoolId } })
      .then((body) => {
        setCard(body.card);
        setSchoolPhone(body.schoolPhone || "");
        setState("ready");
        if (new URLSearchParams(window.location.search).get("print") === "1") window.setTimeout(() => window.print(), 400);
      })
      .catch((err: Error) => {
        if (/sign in/i.test(err.message || "")) {
          sessionStorage.setItem("shis-after-login", `/card/${studentSchoolId}`);
          setState("signin");
        } else setState("missing");
      });
  }, [studentSchoolId]);

  return (
    <div className="lg-app h-full overflow-y-auto px-4 py-6">
      <div className="mx-auto grid max-w-md gap-4">
        {state === "loading" ? <div className="skeleton-card" /> : null}
        {state === "signin" ? (
          <div className="cb-panel grid gap-3 p-5 text-center">
            <p className="font-display text-2xl">Emergency card</p>
            <p className="text-sm">This card shows health details. Only signed-in medical staff can open it.</p>
            <Link to="/login" search={{ role: "staff" } as never} className="cb-primary justify-center py-2.5 text-sm font-semibold">
              Sign in as staff
            </Link>
          </div>
        ) : null}
        {state === "missing" ? <p className="empty-state">No active student with that card. Ask the medical room.</p> : null}
        {state === "ready" && card ? (
          <article className="ecard">
            <header className="ecard-head">
              <span>EMERGENCY CARD</span>
              <span>Bal Bharati Public School · SHIS</span>
            </header>
            <div className="ecard-who">
              {card.photo ? <img src={card.photo} alt="" className="ecard-photo" /> : <div className="ecard-photo ecard-nophoto" aria-hidden="true">👤</div>}
              <div className="min-w-0">
                <p className="ecard-name">{card.name}</p>
                <p className="text-sm">Class {card.classKey} · {card.admissionNumber}</p>
                {card.abhaId ? <p className="text-xs">ABHA {card.abhaId}</p> : null}
              </div>
            </div>
            <dl className="ecard-facts">
              <div className="is-key"><dt>Blood group</dt><dd>{card.bloodGroup || "Not recorded"}</dd></div>
              <div className={card.allergy ? "is-alert" : ""}><dt>Allergy</dt><dd>{card.allergy || "None recorded"}</dd></div>
              <div className={card.conditions ? "is-alert" : ""}><dt>Known conditions</dt><dd>{card.conditions || "None recorded"}</dd></div>
              <div><dt>Medicine at school</dt><dd>{card.medicine === "allow" ? "May be given" : card.medicine === "do_not_give" ? "Do not give" : "Ask the parent first"}</dd></div>
            </dl>
            <div className="ecard-calls">
              {tel(card.phone) ? <a href={`tel:${tel(card.phone)}`} className="emergency-call-parent">📞 Parent · {card.phone}</a> : <span>No parent phone on record</span>}
              {tel(schoolPhone) ? <a href={`tel:${tel(schoolPhone)}`} className="care-link">📞 Medical room · {schoolPhone}</a> : null}
              <a href="tel:112" className="care-link">📞 112 Emergency</a>
            </div>
            <p className="ecard-foot">Opening this card is recorded. It is not a diagnosis.</p>
            <button type="button" className="ecard-print care-link" onClick={() => window.print()}>Print</button>
          </article>
        ) : null}
      </div>
    </div>
  );
}
