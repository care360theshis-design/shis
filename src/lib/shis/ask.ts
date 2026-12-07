import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

/**
 * "Before the doctor" AI helper. Public, no sign-in, no child's data.
 * Runs through Vercel AI Gateway (the site's own Vercel project), so no other service is involved.
 * General information only: it never diagnoses and never gives medicine doses.
 */

export type AiAnswer = {
  summary: string;
  now: string[];
  doctor: string[];
  urgent: string[];
  offTopic?: boolean;
};

const MODEL = "anthropic/claude-haiku-5.5";
const GATEWAY = "https://ai-gateway.vercel.sh/v1/chat/completions";

const RULES = `You are the "Before the doctor" helper on the public health page of an Indian school (Bal Bharati Public School, school health portal SHIS by Care360).
Parents ask what to do for a school-age child (about 3 to 18 years old) before they can see a doctor.

Rules you must follow:
- Give general, widely accepted first steps only. Never diagnose, never say what illness the child has, never promise it is nothing serious.
- Never give medicine names with doses, dose amounts, or dosing schedules. If medicine comes up, say to use only what the child's doctor or pharmacist advises for the child's age and weight.
- Always list clear warning signs. For anything that could be an emergency (trouble breathing, unconscious, seizure, severe bleeding, chest pain, stiff neck with fever, severe allergic reaction, poisoning, suicidal thoughts), the "urgent" list must say to call 112 or ambulance 108 now.
- For mental health worries, be kind; mention speaking to the school counsellor and, if there is any risk of self-harm, calling 112 or Tele-MANAS 14416.
- Plain, short, friendly sentences a busy parent can follow. At most 5 items per list, each under 25 words.
- If the question is not about a child's health or wellbeing, set offTopic to true and keep the lists empty.
- Do not ask for or repeat names, phone numbers or other personal details.
- Reply ONLY with JSON, no other text: {"summary": string, "now": string[], "doctor": string[], "urgent": string[], "offTopic": boolean}
  summary: one sentence. now: what to do now at home. doctor: see a doctor soon if. urgent: go to hospital / call 112 now if.`;

const recent = new Map<string, number[]>();

function allowed(ip: string) {
  const now = Date.now();
  const list = (recent.get(ip) ?? []).filter((at) => now - at < 10 * 60 * 1000);
  if (list.length >= 8) return false;
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return true;
}

function clean(list: unknown) {
  return Array.isArray(list) ? list.map((item) => String(item).trim()).filter(Boolean).slice(0, 5) : [];
}

export const askHealthAi = createServerFn({ method: "POST" })
  .validator((input: { question: string; lang: "en" | "hi" }) => ({
    question: String(input?.question ?? "").slice(0, 400),
    lang: input?.lang === "hi" ? ("hi" as const) : ("en" as const),
  }))
  .handler(async ({ data }): Promise<{ answer?: AiAnswer; unavailable?: boolean; busy?: boolean; reason?: string }> => {
    const question = data.question.trim();
    if (question.length < 3) return { unavailable: true };
    const token = process.env.AI_GATEWAY_API_KEY || getRequestHeader("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN;
    if (!token) return { unavailable: true, reason: "no-token" };
    const ip = String(getRequestHeader("x-forwarded-for") || "local").split(",")[0].trim();
    if (!allowed(ip)) return { busy: true };

    try {
      const response = await fetch(GATEWAY, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 700,
          temperature: 0.2,
          messages: [
            { role: "system", content: RULES + (data.lang === "hi" ? "\nWrite every string in simple Hindi (Devanagari)." : "\nWrite in simple English.") },
            { role: "user", content: question },
          ],
        }),
      });
      if (!response.ok) {
        const detail = (await response.text().catch(() => "")).slice(0, 160).replace(/[A-Za-z0-9_-]{30,}/g, "…");
        console.warn("[ask] gateway", response.status, detail);
        return { unavailable: true, reason: `gateway-${response.status}: ${detail}` };
      }
      const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const raw = body.choices?.[0]?.message?.content ?? "";
      const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
      const parsed = JSON.parse(json) as Partial<AiAnswer>;
      return {
        answer: {
          summary: String(parsed.summary ?? "").trim(),
          now: clean(parsed.now),
          doctor: clean(parsed.doctor),
          urgent: clean(parsed.urgent),
          offTopic: Boolean(parsed.offTopic),
        },
      };
    } catch (error) {
      console.warn("[ask] failed", error instanceof Error ? error.message : error);
      return { unavailable: true, reason: `error: ${error instanceof Error ? error.message.slice(0, 120) : "unknown"}` };
    }
  });
