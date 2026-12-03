import PDFDocument from "pdfkit";
import type { Severity } from "@oluso/catalogue";
import type { ComparedFinding, Report } from "./types.ts";

const colours = {
  text: "#18181b",
  muted: "#52525b",
  border: "#e4e4e7",
  accent: "#0f5132",
  code: "#f4f4f5"
};

const severityStyle: Record<Severity, { fill: string; text: string; label: string }> = {
  critical: { fill: "#ffe4e6", text: "#9f1239", label: "Critical" },
  high: { fill: "#ffedd5", text: "#9a3412", label: "High" },
  medium: { fill: "#fef9c3", text: "#854d0e", label: "Medium" },
  low: { fill: "#e0f2fe", text: "#075985", label: "Low" },
  info: { fill: "#f4f4f5", text: "#52525b", label: "Info" }
};

const statusLabel = { new: "New", persisting: "Still there", fixed: "Fixed" } as const;

export const disclaimer =
  "Oluso tests only for the issues in its published check catalogue, and only on the domain you proved you control. A report with no findings does not mean the site is secure. The NDPA notes are general information, not legal advice.";

export function pdfSafe(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/₦/g, "NGN ")
    .replace(/\u00a0/g, " ")
    .split("")
    .map((char) => {
      const code = char.charCodeAt(0);
      return code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 126) || (code >= 161 && code <= 255) || code === 0x2026 ? char : "?";
    })
    .join("");
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Lagos" });
}

export function renderReportPdf(report: Report): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margins: { top: 56, bottom: 56, left: 56, right: 56 }, info: { Title: `Oluso report for ${report.domain}`, Author: "Oluso" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));
  const width = doc.page.width - 112;
  const t = (text: string) => pdfSafe(text);

  doc.fillColor(colours.accent).font("Helvetica-Bold").fontSize(20).text("Oluso");
  doc.moveDown(0.2).fillColor(colours.text).fontSize(14).text(t(`Security report for ${report.domain}`));
  doc.font("Helvetica").fontSize(10).fillColor(colours.muted).text(t(`Scanned ${formatDate(report.scannedAt)}`));
  doc.moveDown(1);

  const levels: Severity[] = ["critical", "high", "medium", "low"];
  const boxWidth = (width - 30) / 4;
  const top = doc.y;
  levels.forEach((level, index) => {
    const x = 56 + index * (boxWidth + 10);
    doc.roundedRect(x, top, boxWidth, 52, 6).lineWidth(0.75).strokeColor(colours.border).stroke();
    doc.font("Helvetica-Bold").fontSize(18).fillColor(severityStyle[level].text).text(String(report.counts[level]), x + 12, top + 9);
    doc.font("Helvetica").fontSize(9).fillColor(colours.muted).text(severityStyle[level].label, x + 12, top + 33);
  });
  doc.x = 56;
  doc.y = top + 66;

  if (report.comparison) {
    const since = report.previousScanAt ? ` since the scan on ${formatDate(report.previousScanAt)}` : "";
    doc.font("Helvetica").fontSize(10).fillColor(colours.text)
      .text(t(`${report.comparison.new} new, ${report.comparison.persisting} persisting and ${report.comparison.fixed} fixed${since}.`), { width });
    doc.moveDown(0.8);
  }

  if (report.findings.length === 0) {
    doc.font("Helvetica").fontSize(11).fillColor(colours.text).text("Oluso did not find any of the issues it checks for.", { width });
  }

  report.findings.forEach((finding, index) => renderFinding(doc, finding, index + 1, width));

  if (report.fixed.length) {
    section(doc, "Fixed since the last scan", width);
    for (const finding of report.fixed) {
      doc.font("Helvetica").fontSize(10).fillColor(colours.text).text(t(`${finding.checkId}  ${finding.title}: ${finding.resource}`), { width });
    }
  }

  if (report.manualReview.length) {
    section(doc, "Needs a manual check", width);
    for (const item of report.manualReview) {
      doc.font("Helvetica").fontSize(10).fillColor(colours.text).text(t(`${item.checkId} (${item.resource}): ${item.note}`), { width });
      doc.moveDown(0.3);
    }
  }

  if (report.notes.length) {
    section(doc, "Scan notes", width);
    for (const note of report.notes) doc.font("Helvetica").fontSize(9).fillColor(colours.muted).text(t(note), { width }).moveDown(0.2);
  }

  section(doc, "About this report", width);
  doc.font("Helvetica").fontSize(9).fillColor(colours.muted).text(disclaimer, { width });

  doc.end();
  return done;
}

function section(doc: PDFKit.PDFDocument, title: string, width: number) {
  if (doc.y > doc.page.height - 140) doc.addPage();
  doc.moveDown(0.8);
  doc.font("Helvetica-Bold").fontSize(12).fillColor(colours.text).text(title, 56, doc.y, { width });
  doc.moveDown(0.4);
}

function renderFinding(doc: PDFKit.PDFDocument, finding: ComparedFinding, number: number, width: number) {
  const t = (text: string) => pdfSafe(text);
  if (doc.y > doc.page.height - 200) doc.addPage();
  doc.moveDown(0.6);
  const style = severityStyle[finding.severity];
  const y = doc.y;
  doc.font("Helvetica-Bold").fontSize(8);
  const pillWidth = doc.widthOfString(style.label.toUpperCase()) + 14;
  doc.roundedRect(56, y, pillWidth, 15, 7).fillColor(style.fill).fill();
  doc.fillColor(style.text).text(style.label.toUpperCase(), 63, y + 4);
  doc.font("Helvetica").fontSize(8).fillColor(colours.muted)
    .text(`${statusLabel[finding.status]}${finding.confidence === "likely" ? "  ·  Likely" : ""}`, 56 + pillWidth + 8, y + 4);
  doc.x = 56;
  doc.y = y + 22;

  doc.font("Helvetica-Bold").fontSize(11.5).fillColor(colours.text).text(t(`${number}. ${finding.title}`), { width });
  doc.font("Courier").fontSize(9).fillColor(colours.muted).text(t(finding.resource), { width });
  doc.moveDown(0.4);

  label(doc, "What we found");
  body(doc, t(finding.evidence), width);
  if (finding.personalDataFields.length) body(doc, t(`Personal data fields: ${finding.personalDataFields.join(", ")}.`), width);
  label(doc, "Why it matters");
  body(doc, t(finding.whyItMatters), width);
  if (finding.ndpaNote) body(doc, t(`NDPA 2023: ${finding.ndpaNote}`), width);

  label(doc, "How to fix");
  finding.remediation.steps.forEach((step, index) => body(doc, t(`${index + 1}. ${step}`), width));
  if (finding.remediation.snippet) {
    doc.moveDown(0.2);
    const code = t(finding.remediation.snippet.code);
    doc.font("Courier").fontSize(8.5);
    const height = doc.heightOfString(code, { width: width - 16 }) + 12;
    if (doc.y + height > doc.page.height - 56) doc.addPage();
    const top = doc.y;
    doc.rect(56, top, width, height).fillColor(colours.code).fill();
    doc.fillColor(colours.text).text(code, 64, top + 6, { width: width - 16 });
    doc.x = 56;
    doc.y = top + height + 4;
  }

  doc.font("Helvetica").fontSize(8).fillColor(colours.muted)
    .text(t(`${finding.checkId}  ·  ${finding.owasp.map((o) => `${o.id} ${o.name}`).join(", ")}  ·  ${finding.cwe.join(", ")}  ·  NDPA ${finding.ndpa.map((n) => n.section).join(", ")}`), 56, doc.y, { width });
  doc.moveDown(0.4);
  doc.moveTo(56, doc.y).lineTo(56 + width, doc.y).lineWidth(0.5).strokeColor(colours.border).stroke();
}

function label(doc: PDFKit.PDFDocument, text: string) {
  doc.moveDown(0.3).font("Helvetica-Bold").fontSize(9).fillColor(colours.accent).text(text.toUpperCase());
}

function body(doc: PDFKit.PDFDocument, text: string, width: number) {
  doc.font("Helvetica").fontSize(10).fillColor(colours.text).text(text, 56, doc.y, { width, lineGap: 1.5 });
}
