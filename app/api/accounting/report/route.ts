import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import fs from "fs/promises";
import path from "path";

const money = (n: number) => `PHP ${Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateText = (v: string) => v ? new Date(v).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "2-digit" }) : "—";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const report = String(body.report || "Financial Report");
    const period = String(body.period || "Selected period");
    const company = body.company || {};
    const summary = body.summary || {};
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const columns = Array.isArray(body.columns) ? body.columns : [];

    const pdf = await PDFDocument.create();
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const logoPath = path.join(process.cwd(), "public", "dwlogo.jpg");
    try {
      const logoBytes = await fs.readFile(logoPath);
      const logo = await pdf.embedJpg(logoBytes);
      const scale = Math.min(105 / logo.width, 52 / logo.height);
      const w = logo.width * scale, h = logo.height * scale;
      let page = pdf.addPage([842, 595]);
      let y = 560;
      page.drawImage(logo, { x: 42, y: y - h + 8, width: w, height: h });
      page.drawText(String(company.name || "Delight Works Advertising Signages"), { x: 165, y: 550, size: 15, font: bold, color: rgb(0.05, 0.10, 0.20) });
      page.drawText(String(company.address || ""), { x: 165, y: 533, size: 8, font: regular, color: rgb(0.35, 0.38, 0.42) });
      page.drawText([company.contact, company.email].filter(Boolean).join("  •  "), { x: 165, y: 520, size: 8, font: regular, color: rgb(0.35, 0.38, 0.42) });
      page.drawText(report, { x: 42, y: 482, size: 18, font: bold, color: rgb(0.04, 0.09, 0.17) });
      page.drawText(period, { x: 42, y: 466, size: 9, font: regular, color: rgb(0.35, 0.38, 0.42) });
      page.drawLine({ start: { x: 42, y: 454 }, end: { x: 800, y: 454 }, thickness: 1, color: rgb(0.82, 0.84, 0.87) });

      let sy = 430;
      const summaryEntries = Object.entries(summary).slice(0, 8);
      const cardW = 180, cardH = 48;
      summaryEntries.forEach(([label, value], i) => {
        const col = i % 4, row = Math.floor(i / 4);
        const x = 42 + col * 190, yy = sy - row * 62;
        page.drawRectangle({ x, y: yy - cardH + 5, width: cardW, height: cardH, color: rgb(0.97, 0.98, 0.99), borderColor: rgb(0.88, 0.89, 0.91), borderWidth: 0.6 });
        page.drawText(String(label).slice(0, 25), { x: x + 9, y: yy - 12, size: 7, font: bold, color: rgb(0.38, 0.40, 0.43) });
        page.drawText(String(value).slice(0, 27), { x: x + 9, y: yy - 31, size: 11, font: bold, color: rgb(0.05, 0.10, 0.20) });
      });
      y = sy - Math.ceil(summaryEntries.length / 4) * 62 - 10;

      const sections = Array.isArray(body.sections) && body.sections.length
        ? body.sections
        : [{ title: report, columns, rows }];
      const drawTableHeader = (p: any, yy: number, sectionColumns: any[]) => {
        let x = 42;
        p.drawRectangle({ x: 42, y: yy - 18, width: 758, height: 20, color: rgb(0.06, 0.12, 0.21) });
        sectionColumns.forEach((c: any) => {
          const width = Number(c.width || 100);
          p.drawText(String(c.label || c.key).slice(0, Math.max(6, Math.floor(width / 5.1))), { x: x + 4, y: yy - 12, size: 6.5, font: bold, color: rgb(1, 1, 1) });
          x += width;
        });
      };
      for (const section of sections) {
        if (y < 90) { page.drawText("DW AdSign • Accounting report", { x: 42, y: 20, size: 6.5, font: regular, color: rgb(0.45, 0.47, 0.50) }); page = pdf.addPage([842, 595]); y = 555; }
        page.drawText(String(section.title || "Report section"), { x: 42, y, size: 11, font: bold, color: rgb(0.05, 0.10, 0.20) });
        y -= 15;
        const sectionColumns = Array.isArray(section.columns) ? section.columns : columns;
        const sectionRows = Array.isArray(section.rows) ? section.rows : [];
        drawTableHeader(page, y, sectionColumns);
        y -= 22;
        for (const row of sectionRows) {
          if (y < 45) {
            page.drawText("DW AdSign • Accounting report", { x: 42, y: 20, size: 6.5, font: regular, color: rgb(0.45, 0.47, 0.50) });
            page = pdf.addPage([842, 595]); y = 555;
            page.drawText(String(section.title || "Report section"), { x: 42, y, size: 11, font: bold, color: rgb(0.05, 0.10, 0.20) });
            y -= 15; drawTableHeader(page, y, sectionColumns); y -= 22;
          }
          let x = 42;
          sectionColumns.forEach((c: any) => {
            const width = Number(c.width || 100);
            let value = row[c.key];
            if (c.type === "money") value = money(Number(value || 0));
            else if (c.type === "date") value = dateText(String(value || ""));
            value = String(value ?? "—");
            page.drawText(value.slice(0, Math.max(7, Math.floor(width / 5.4))), { x: x + 4, y, size: 6.2, font: regular, color: rgb(0.12, 0.14, 0.17) });
            x += width;
          });
          page.drawLine({ start: { x: 42, y: y - 4 }, end: { x: 800, y: y - 4 }, thickness: 0.35, color: rgb(0.90, 0.91, 0.93) });
          y -= 16;
        }
        y -= 16;
      }
      page.drawText("Generated by DW AdSign CRM • Accounting", { x: 42, y: 20, size: 6.5, font: regular, color: rgb(0.45, 0.47, 0.50) });
    } catch {
      const page = pdf.addPage([842, 595]);
      page.drawText("DW AdSign", { x: 42, y: 550, size: 18, font: bold });
      page.drawText(report, { x: 42, y: 520, size: 16, font: bold });
    }

    const bytes = await pdf.save();
    return new NextResponse(bytes as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="dw-adsign-${report.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf"`
      }
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to generate report." }, { status: 500 });
  }
}
