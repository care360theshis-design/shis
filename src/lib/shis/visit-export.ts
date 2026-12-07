// Builds a parent's download of their own child's medical room visits, as a real .xlsx or .pdf file.
// No libraries: the .xlsx is a small zip of XML parts, and the .pdf is drawn with the built-in Helvetica font.

export type ExportVisit = {
  visited_at: string;
  symptoms?: string[] | null;
  injuries?: string[] | null;
  temperature?: string | null;
  notes?: string | null;
  action?: string | null;
  notice_kind?: string | null;
  alert_status?: string | null;
  approved_by?: string | null;
  approved_at?: string | null;
  parent_ack?: string | null;
  parent_reply?: string | null;
};

export type ExportChild = { name: string; admissionNumber: string; class: string; section: string };

export type ExportPeriod = "day" | "week" | "month";

export const PERIOD_LABEL: Record<ExportPeriod, string> = { day: "Today", week: "Last 7 days", month: "Last 30 days" };

const ACK_LABEL: Record<string, string> = {
  none: "",
  seen: "Seen",
  contacted_school: "Contacted school",
  contacted: "Contacted school",
  call: "Asked for a call",
  coming: "Coming to school",
  received: "Received",
  responded: "Replied",
};

export function periodStart(period: ExportPeriod, now = new Date()) {
  if (period === "day") return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return new Date(now.getTime() - (period === "week" ? 7 : 30) * 86400000);
}

export function visitsIn<T extends ExportVisit>(visits: T[], period: ExportPeriod, now = new Date()) {
  const start = periodStart(period, now).getTime();
  return visits
    .filter((row) => {
      const at = new Date(row.visited_at).getTime();
      return at >= start && at <= now.getTime() + 60000;
    })
    .sort((a, b) => new Date(a.visited_at).getTime() - new Date(b.visited_at).getTime());
}

type Row = {
  date: string;
  time: string;
  symptoms: string;
  injuries: string;
  temperature: string;
  note: string;
  action: string;
  notice: string;
  approved: string;
  response: string;
};

function rowsFor(visits: ExportVisit[]): Row[] {
  return visits.map((visit) => {
    const at = new Date(visit.visited_at);
    const sent = visit.alert_status === "sent";
    const approvedAt = visit.approved_at ? new Date(visit.approved_at) : null;
    const ack = ACK_LABEL[visit.parent_ack || "none"] ?? "";
    return {
      date: at.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }),
      time: at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }),
      symptoms: (visit.symptoms || []).join(", "),
      injuries: (visit.injuries || []).join(", "),
      temperature: visit.temperature || "Not taken",
      note: visit.notes || "",
      action: visit.action || "",
      notice: sent ? (visit.notice_kind === "emergency" ? "Emergency notice sent" : "Notice sent") : "Recorded only",
      approved: sent ? [visit.approved_by || "Medical room", approvedAt ? approvedAt.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : ""].filter(Boolean).join(", ") : "",
      response: [ack, visit.parent_reply || ""].filter(Boolean).join(": "),
    };
  });
}

function fileBase(child: ExportChild, period: ExportPeriod, now: Date) {
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const span = period === "day" ? "today" : period === "week" ? "7-days" : "30-days";
  return `${child.admissionNumber}-visits-${span}-${day}`;
}

function rangeText(period: ExportPeriod, now: Date) {
  const start = periodStart(period, now);
  const fmt = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return period === "day" ? fmt(now) : `${fmt(start)} to ${fmt(now)}`;
}

function save(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Excel (.xlsx) ---------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A zip with no compression, which is all an .xlsx needs. */
function zip(files: { name: string; text: string }[]) {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = enc.encode(file.name);
    const data = enc.encode(file.text);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of all) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

const xml = (value: string) =>
  value.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] as string).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

function column(index: number) {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

export function buildVisitsXlsx(child: ExportChild, visits: ExportVisit[], period: ExportPeriod, now = new Date()) {
  const rows = rowsFor(visits);
  const head = ["Date", "Time", "Symptoms", "Injuries", "Temperature", "Note", "Action taken", "Notice", "Approved by", "Your response"];
  const widths = [20, 10, 28, 22, 13, 34, 30, 22, 26, 28];
  const lines: { cells: string[]; style: number }[] = [
    { cells: [`${child.name}: medical room visits`], style: 1 },
    { cells: [`Admission ${child.admissionNumber}, Class ${child.class}${child.section}. ${PERIOD_LABEL[period]}: ${rangeText(period, now)}.`], style: 0 },
    { cells: [rows.length === 1 ? "1 visit." : `${rows.length} visits.`], style: 0 },
    { cells: [], style: 0 },
    { cells: head, style: 2 },
    ...rows.map((row) => ({
      cells: [row.date, row.time, row.symptoms, row.injuries, row.temperature, row.note, row.action, row.notice, row.approved, row.response],
      style: 3,
    })),
  ];
  if (rows.length === 0) lines.push({ cells: ["No visits in this period."], style: 0 });
  lines.push({ cells: [], style: 0 }, { cells: ["SHIS, School Health Intelligence System. For this child only. This is not a diagnosis."], style: 0 });

  const sheetRows = lines
    .map((line, r) => {
      const cells = line.cells
        .map((value, c) => (value === "" && line.style !== 2 && line.style !== 3 ? "" : `<c r="${column(c)}${r + 1}" t="inlineStr" s="${line.style}"><is><t xml:space="preserve">${xml(value)}</t></is></c>`))
        .join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("")}</cols><sheetData>${sheetRows}</sheetData></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF1E4D3A"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E4D3A"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFC9BFA8"/></left><right style="thin"><color rgb="FFC9BFA8"/></right><top style="thin"><color rgb="FFC9BFA8"/></top><bottom style="thin"><color rgb="FFC9BFA8"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  return zip([
    {
      name: "[Content_Types].xml",
      text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    },
    {
      name: "_rels/.rels",
      text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Visits" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    { name: "xl/styles.xml", text: styles },
    { name: "xl/worksheets/sheet1.xml", text: sheet },
  ]);
}

/* ---------- PDF ---------- */

const WIN_ANSI: Record<string, number> = { "—": 0x97, "–": 0x96, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "…": 0x85, "€": 0x80 };

/** Text as Helvetica can show it: Latin letters stay, anything else (such as Hindi) becomes "?". */
function ansi(text: string) {
  let out = "";
  for (const ch of text.replace(/[  ]/g, " ")) {
    const code = ch.codePointAt(0) ?? 63;
    if (WIN_ANSI[ch]) out += String.fromCharCode(WIN_ANSI[ch]);
    else if (code >= 32 && code < 256 && !(code >= 127 && code < 160)) out += ch;
    else out += "?";
  }
  return out;
}

function charWidth(ch: string) {
  if (" ".includes(ch)) return 0.278;
  if ("il.,;:'|!jI".includes(ch)) return 0.24;
  if ("ftr()[]-".includes(ch)) return 0.34;
  if ("mwMW".includes(ch)) return 0.86;
  if (ch >= "A" && ch <= "Z") return 0.68;
  if (ch >= "0" && ch <= "9") return 0.556;
  return 0.54;
}

function textWidth(text: string, size: number, bold = false) {
  let w = 0;
  for (const ch of text) w += charWidth(ch);
  return w * size * (bold ? 1.06 : 1);
}

function wrap(text: string, width: number, size: number, bold = false) {
  const lines: string[] = [];
  for (const para of (text || "").split(/\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size, bold) <= width) line = next;
      else {
        if (line) lines.push(line);
        let rest = word;
        while (textWidth(rest, size, bold) > width && rest.length > 1) {
          let cut = rest.length - 1;
          while (cut > 1 && textWidth(rest.slice(0, cut), size, bold) > width) cut--;
          lines.push(rest.slice(0, cut));
          rest = rest.slice(cut);
        }
        line = rest;
      }
    }
    lines.push(line);
  }
  return lines.length ? lines : [""];
}

const pdfText = (text: string) => ansi(text).replace(/[\\()]/g, (ch) => `\\${ch}`);

export function buildVisitsPdf(child: ExportChild, visits: ExportVisit[], period: ExportPeriod, now = new Date()) {
  const rows = rowsFor(visits);
  const W = 595.28;
  const H = 841.89;
  const M = 40;
  const green = "0.118 0.302 0.227";
  const cols = [
    { title: "When", width: 92 },
    { title: "What was noted", width: 190 },
    { title: "Temp.", width: 52 },
    { title: "Notice and action", width: 181 },
  ];
  const pages: string[] = [];
  let ops: string[] = [];
  let y = 0;

  const text = (x: number, yy: number, value: string, size = 9, bold = false, color = "0.07 0.13 0.11") =>
    ops.push(`BT ${color} rg /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(2)} ${yy.toFixed(2)} Td (${pdfText(value)}) Tj ET`);

  const header = () => {
    let x = M;
    ops.push(`${green} rg ${M} ${(y - 18).toFixed(2)} ${W - 2 * M} 18 re f`);
    for (const col of cols) {
      text(x + 5, y - 12.5, col.title, 8.5, true, "1 1 1");
      x += col.width;
    }
    y -= 18;
  };

  const newPage = (first: boolean) => {
    if (ops.length) pages.push(ops.join("\n"));
    ops = [];
    y = H - M;
    if (first) {
      text(M, y - 8, "SHIS  |  School Health Intelligence System", 8.5, false, "0.36 0.44 0.39");
      text(M, y - 30, `${child.name}: medical room visits`, 17, true, green);
      text(M, y - 47, `Admission ${child.admissionNumber}  |  Class ${child.class}${child.section}`, 10);
      text(M, y - 61, `${PERIOD_LABEL[period]}: ${rangeText(period, now)}  |  ${rows.length === 1 ? "1 visit" : `${rows.length} visits`}`, 10);
      ops.push(`0.91 0.66 0.49 RG 1.2 w ${M} ${(y - 70).toFixed(2)} m ${W - M} ${(y - 70).toFixed(2)} l S`);
      y -= 84;
    } else {
      text(M, y - 8, `${child.name}: medical room visits (continued)`, 9, true, green);
      y -= 20;
    }
    header();
  };

  newPage(true);

  if (rows.length === 0) {
    text(M + 5, y - 16, "No visits in this period.", 10);
    y -= 26;
  }

  rows.forEach((row, index) => {
    const noted = [
      row.symptoms ? `Symptoms: ${row.symptoms}` : "",
      row.injuries ? `Injuries: ${row.injuries}` : "",
      row.note ? `Note: ${row.note}` : "",
    ].filter(Boolean).join("\n") || "Nothing noted";
    const notice = [row.notice + (row.approved ? `, approved by ${row.approved}` : ""), row.action ? `Action: ${row.action}` : "", row.response ? `Your response: ${row.response}` : ""]
      .filter(Boolean)
      .join("\n");
    const cells = [
      { lines: [row.date, row.time], boldFirst: true },
      { lines: wrap(noted, cols[1].width - 10, 8.5) },
      { lines: wrap(row.temperature, cols[2].width - 10, 8.5) },
      { lines: wrap(notice, cols[3].width - 10, 8.5) },
    ];
    const lead = 11;
    const height = Math.max(...cells.map((cell) => cell.lines.length)) * lead + 10;
    if (y - height < M + 24) newPage(false);
    if (index % 2 === 1) ops.push(`0.965 0.953 0.918 rg ${M} ${(y - height).toFixed(2)} ${W - 2 * M} ${height.toFixed(2)} re f`);
    let x = M;
    cells.forEach((cell, c) => {
      cell.lines.forEach((line, i) => text(x + 5, y - 13 - i * lead, line, 8.5, c === 0 && i === 0));
      x += cols[c].width;
    });
    ops.push(`0.79 0.75 0.66 RG 0.5 w ${M} ${(y - height).toFixed(2)} m ${W - M} ${(y - height).toFixed(2)} l S`);
    y -= height;
  });

  text(M, Math.max(y - 22, M), "For this child only. This is a record of visits, not a diagnosis.", 8, false, "0.36 0.44 0.39");
  pages.push(ops.join("\n"));

  // Page numbers.
  const total = pages.length;
  const numbered = pages.map((content, i) => `${content}\nBT 0.36 0.44 0.39 rg /F1 8 Tf ${(W - M - 50).toFixed(2)} 24 Td (Page ${i + 1} of ${total}) Tj ET`);

  const objects: string[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  const kids: string[] = [];
  numbered.forEach((content, i) => {
    const pageId = 5 + i * 2;
    const contentId = pageId + 1;
    kids.push(`${pageId} 0 R`);
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });
  objects[2] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${total} >>`;

  let out = "%PDF-1.4\n%âãÏÓ\n";
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info << /Title (${pdfText(`${child.name} medical room visits`)}) /Producer (SHIS) >> >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}

export function downloadVisits(kind: "xlsx" | "pdf", child: ExportChild, all: ExportVisit[], period: ExportPeriod) {
  const now = new Date();
  const visits = visitsIn(all, period, now);
  const base = fileBase(child, period, now);
  if (kind === "xlsx") save(buildVisitsXlsx(child, visits, period, now), `${base}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  else save(buildVisitsPdf(child, visits, period, now), `${base}.pdf`, "application/pdf");
}
