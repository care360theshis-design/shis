import { useEffect, useState } from "react";
import { loadBmiSummary, type BmiCounts } from "@/lib/shis/desk";

type Lang = "en" | "hi";
type Key = keyof BmiCounts;

/** Fixed order: slot 1..4 of the chart palette, clockwise from the top. */
const GROUPS: { key: Key; en: string; hi: string; rangeEn: string; rangeHi: string }[] = [
  { key: "normal", en: "Healthy", hi: "स्वस्थ", rangeEn: "-2 SD to +1 SD", rangeHi: "-2 SD से +1 SD" },
  { key: "overweight", en: "Overweight", hi: "अधिक वज़न", rangeEn: "+1 SD to +2 SD", rangeHi: "+1 SD से +2 SD" },
  { key: "obese", en: "Obese", hi: "मोटापा", rangeEn: "above +2 SD", rangeHi: "+2 SD से ऊपर" },
  { key: "thin", en: "Thin", hi: "कम वज़न", rangeEn: "below -2 SD", rangeHi: "-2 SD से नीचे" },
];

/** Shown until enough children are measured; clearly labelled as a sample. */
const SAMPLE: BmiCounts = { normal: 62, overweight: 17, obese: 9, thin: 12 };

const COPY = {
  en: {
    title: "BMI of ages 12 to 15 (Classes 9 and 10)",
    real: (n: number) => `Latest medical-room measurement of ${n} children, compared with the WHO 2007 BMI-for-age reference.`,
    sample: "Sample figures. Real numbers appear here once at least 10 children in Classes 9 and 10 have been measured.",
    sampleTag: "Sample",
    children: "children",
    note: "Each group depends on the child's age and sex, not on one BMI number. A screening line, not a diagnosis.",
    showTable: "Show as table",
    showChart: "Show as chart",
    group: "Group",
    range: "WHO range",
    share: "Share",
    count: "Children",
    loading: "Loading…",
  },
  hi: {
    title: "12 से 15 वर्ष (कक्षा 9 और 10) का BMI",
    real: (n: number) => `${n} बच्चों का मेडिकल रूम में लिया गया पिछला माप, WHO 2007 BMI-for-age मानक से तुलना।`,
    sample: "नमूना आँकड़े। कक्षा 9 और 10 के कम से कम 10 बच्चों का माप होने पर यहाँ असली आँकड़े दिखेंगे।",
    sampleTag: "नमूना",
    children: "बच्चे",
    note: "हर समूह बच्चे की उम्र और लिंग पर निर्भर है, सिर्फ़ BMI संख्या पर नहीं। यह जाँच की रेखा है, निदान नहीं।",
    showTable: "तालिका में देखें",
    showChart: "चार्ट में देखें",
    group: "समूह",
    range: "WHO सीमा",
    share: "हिस्सा",
    count: "बच्चे",
    loading: "लोड हो रहा है…",
  },
};

const SIZE = 240;
const C = SIZE / 2;
const OUTER = 112;
const INNER = 70;

function point(radius: number, turn: number) {
  const angle = turn * Math.PI * 2 - Math.PI / 2;
  return [C + radius * Math.cos(angle), C + radius * Math.sin(angle)];
}

/** One donut segment from turn a to turn b (0..1, clockwise from the top). */
function arc(a: number, b: number) {
  if (b - a >= 0.9999) b = a + 0.9999;
  const large = b - a > 0.5 ? 1 : 0;
  const [x0, y0] = point(OUTER, a);
  const [x1, y1] = point(OUTER, b);
  const [x2, y2] = point(INNER, b);
  const [x3, y3] = point(INNER, a);
  return `M${x0} ${y0}A${OUTER} ${OUTER} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${INNER} ${INNER} 0 ${large} 0 ${x3} ${y3}Z`;
}

const pct = (value: number, total: number) => (total ? Math.round((value / total) * 100) : 0);

export function BmiPie({ lang }: { lang: Lang }) {
  const text = COPY[lang];
  const hi = lang === "hi";
  const [data, setData] = useState<{ counts: BmiCounts; measured: number; sample: boolean } | null>(null);
  const [active, setActive] = useState<Key | null>(null);
  const [asTable, setAsTable] = useState(false);

  useEffect(() => {
    let alive = true;
    loadBmiSummary()
      .then((body) => {
        if (!alive) return;
        setData(body.counts ? { counts: body.counts, measured: body.measured, sample: false } : { counts: SAMPLE, measured: 100, sample: true });
      })
      .catch(() => alive && setData({ counts: SAMPLE, measured: 100, sample: true }));
    return () => {
      alive = false;
    };
  }, []);

  if (!data) {
    return (
      <article className="cb-panel bmi-card p-6" aria-busy="true">
        <h2 className="bmi-title">{text.title}</h2>
        <p className="bmi-sub">{text.loading}</p>
      </article>
    );
  }

  const total = GROUPS.reduce((sum, group) => sum + data.counts[group.key], 0);
  let start = 0;
  const slices = GROUPS.map((group, index) => {
    const value = data.counts[group.key];
    const from = start;
    const to = total ? start + value / total : start;
    start = to;
    return { ...group, slot: index + 1, value, from, to, share: pct(value, total) };
  });
  const focus = slices.find((slice) => slice.key === active) ?? null;

  return (
    <article className="cb-panel bmi-card p-6" data-tone="health">
      <div className="bmi-head">
        <div className="min-w-0">
          <h2 className="bmi-title">
            {text.title}
            {data.sample ? <span className="bmi-tag">{text.sampleTag}</span> : null}
          </h2>
          <p className="bmi-sub">{data.sample ? text.sample : text.real(data.measured)}</p>
        </div>
        <button type="button" className="cb-secondary bmi-toggle" onClick={() => setAsTable((value) => !value)} aria-pressed={asTable}>
          {asTable ? text.showChart : text.showTable}
        </button>
      </div>

      {asTable ? (
        <table className="bmi-table">
          <thead>
            <tr>
              <th scope="col">{text.group}</th>
              <th scope="col">{text.range}</th>
              <th scope="col" className="num">{text.share}</th>
              {data.sample ? null : <th scope="col" className="num">{text.count}</th>}
            </tr>
          </thead>
          <tbody>
            {slices.map((slice) => (
              <tr key={slice.key}>
                <th scope="row">
                  <span className="bmi-swatch" data-slot={slice.slot} aria-hidden="true" />
                  {hi ? slice.hi : slice.en}
                </th>
                <td>{hi ? slice.rangeHi : slice.rangeEn}</td>
                <td className="num">{slice.share}%</td>
                {data.sample ? null : <td className="num">{slice.value}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="bmi-body">
          <svg
            className="bmi-svg"
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            role="img"
            aria-label={`${text.title}. ${slices.map((slice) => `${hi ? slice.hi : slice.en} ${slice.share}%`).join(", ")}.`}
            onMouseLeave={() => setActive(null)}
          >
            {slices.map((slice) =>
              slice.value > 0 ? (
                <path
                  key={slice.key}
                  d={arc(slice.from, slice.to)}
                  className="bmi-slice"
                  data-slot={slice.slot}
                  data-dim={active && active !== slice.key ? "" : undefined}
                  tabIndex={0}
                  aria-label={`${hi ? slice.hi : slice.en}: ${slice.share}%`}
                  onMouseEnter={() => setActive(slice.key)}
                  onFocus={() => setActive(slice.key)}
                  onBlur={() => setActive(null)}
                />
              ) : null,
            )}
            {slices.map((slice) => {
              if (slice.share < 8) return null;
              const [x, y] = point((OUTER + INNER) / 2, (slice.from + slice.to) / 2);
              return (
                <text key={slice.key} x={x} y={y} className="bmi-in" data-slot={slice.slot} textAnchor="middle" dominantBaseline="central" aria-hidden="true">
                  {slice.share}%
                </text>
              );
            })}
            <text x={C} y={C - 10} className="bmi-centre-big" textAnchor="middle" dominantBaseline="central" aria-hidden="true">
              {focus ? `${focus.share}%` : data.sample ? "100%" : data.measured}
            </text>
            <text x={C} y={C + 16} className="bmi-centre-small" textAnchor="middle" dominantBaseline="central" aria-hidden="true">
              {focus ? (hi ? focus.hi : focus.en) : data.sample ? text.sampleTag : text.children}
            </text>
          </svg>

          <ul className="bmi-legend">
            {slices.map((slice) => (
              <li
                key={slice.key}
                data-dim={active && active !== slice.key ? "" : undefined}
                onMouseEnter={() => setActive(slice.key)}
                onMouseLeave={() => setActive(null)}
              >
                <span className="bmi-swatch" data-slot={slice.slot} aria-hidden="true" />
                <span className="bmi-name">{hi ? slice.hi : slice.en}</span>
                <span className="bmi-val">
                  {slice.share}%{data.sample ? "" : ` · ${slice.value}`}
                </span>
                <span className="bmi-range">{hi ? slice.rangeHi : slice.rangeEn}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="bmi-note">{text.note}</p>
    </article>
  );
}
