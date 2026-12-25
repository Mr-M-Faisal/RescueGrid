import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";

const ink = "153635",
  accent = "006F65",
  pale = "E7F4F0";
const conditions =
  "Surge compresses six hours into three. Closure blocks station 2. Outage removes unit 1. Restrictions last six hours.";
const methods =
  "A distance / B road time / C joint assignment / D joint plus relocation. 20 matched seeds, 500 calls each. Four units.";
function metadata(report) {
  const { filters: f } = report;
  return [
    ["Report", report.id],
    ["Snapshot UTC", report.created_at.toISOString()],
    ["Period PKT", (f.from || "First record") + " to " + (f.to || "Snapshot")],
    ["Zone", f.zone || "All"],
    ["Category", f.category || "All"],
    ["Status", f.status || "All"],
    [
      "Response",
      "First scene arrival from original report. Pending cases have no response time.",
    ],
    [
      "Queue",
      "Reported or waiting for at least one unit. Pending does not imply unserved.",
    ],
    [
      "Fleet",
      "Selected mission minutes divided by all duty minutes in the period.",
    ],
    [
      "Hospitals",
      "Decision and receipt times are medians. An accepted hold can expire.",
    ],
    [
      "Unavailable",
      "Blank values indicate missing observations or no denominator.",
    ],
    ["Research", "Separate synthetic data. Operational filters do not apply."],
    ["Study", f.study || "No comparison"],
    ...(f.study
      ? [
          ["Policies", methods],
          ["Conditions", conditions],
          [
            "Intervals",
            "Paired D minus C, 95% bootstrap limits. Percentages differ in percentage points.",
          ],
        ]
      : []),
  ];
}
async function workbook(report) {
  const book = new ExcelJS.Workbook();
  book.creator = "RescueGrid simulation";
  book.created = report.created_at;
  for (const data of [
    {
      name: "Read me",
      columns: ["Simulation only", "RescueGrid report"],
      rows: metadata(report),
    },
    ...report.snapshot,
  ]) {
    const sheet = book.addWorksheet(data.name, {
      views: [{ state: "frozen", ySplit: 1 }],
      pageSetup: {
        orientation: "landscape",
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    });
    sheet.addRow(data.columns);
    for (const row of data.rows) sheet.addRow(row);
    sheet.columns.forEach((column, i) => {
      column.width = Math.min(
        65,
        Math.max(
          14,
          data.columns[i].length + 5,
          ...data.rows.map((r) => String(r[i] ?? "").length + 3),
        ),
      );
    });
    sheet.eachRow((row, n) => {
      row.height = n === 1 ? 25 : data.name === "Read me" ? 40 : 20;
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.font = {
          name: "Calibri",
          size: 11,
          bold: n === 1,
          color: { argb: "FF" + (n === 1 ? "FFFFFF" : ink) },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: {
            argb: "FF" + (n === 1 ? accent : n % 2 ? pale : "FFFFFF"),
          },
        };
        cell.alignment = { vertical: "middle", wrapText: true };
      });
    });
    if (data.name !== "Read me")
      sheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: data.columns.length },
      };
  }
  return book.xlsx.writeBuffer();
}
function pdf(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 0,
      autoFirstPage: false,
      info: { Title: "RescueGrid simulation report " + report.id },
    });
    const chunks = [];
    doc.on("data", (b) => chunks.push(b));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    const width = 770;
    let y = 0,
      page = 0;
    function text(value, x, top, w, size = 10, color = ink, bold = false) {
      doc
        .font(bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(size)
        .fillColor("#" + color)
        .text(String(value ?? "-"), x, top, { width: w, lineBreak: false });
    }
    function begin(title) {
      doc.addPage();
      text("RESCUEGRID   /   SIMULATION ONLY", 36, 26, 370, 10, accent, true);
      text(
        "Report #" +
          report.id +
          "    /    " +
          report.created_at.toISOString() +
          "    /    " +
          ++page,
        540,
        26,
        270,
        9,
      );
      text(title, 36, 48, width, 20, ink, true);
      doc.rect(36, 555, width, 1).fill("#" + accent);
      text(
        "Fictional exercise data     /     Times in PKT unless indicated     /     Dash means unavailable",
        36,
        565,
        width,
        9,
      );
      y = 84;
    }
    begin("Operations summary");
    const overview = report.snapshot[0];
    overview.rows.forEach(([label, value], i) => {
      const x = 36 + (i % 4) * 194,
        top = 84 + Math.floor(i / 4) * 66;
      doc.roundedRect(x, top, 187, 59, 5).fill("#" + pale);
      text(label, x + 10, top + 9, 167, 10, ink, true);
      text(value, x + 10, top + 26, 167, 17, accent, true);
    });
    y = 291;
    for (const [k, v] of metadata(report).slice(2)) {
      text(k, 36, y, 100, 9, accent, true);
      text(v, 145, y, 661, 9);
      y += 16;
    }
    for (const sheet of report.snapshot.slice(1)) {
      const widths = sheet.columns.map((key, i) =>
        Math.max(
          key.length + 3,
          ...sheet.rows.map((row) =>
            Math.min(40, String(row[i] ?? "").length + 2),
          ),
        ),
      );
      const total = widths.reduce((a, b) => a + b, 0);
      const cols = widths.map((w) => (width * w) / total);
      function line(row, header, alternate) {
        doc.font(header ? "Helvetica-Bold" : "Helvetica").fontSize(9);
        const height = Math.max(
          21,
          ...row.map(
            (value, i) =>
              doc.heightOfString(String(value ?? "-"), {
                width: cols[i] - 10,
              }) + 10,
          ),
        );
        if (y + height > 545) {
          begin(sheet.name + " (continued)");
          line(sheet.columns, true);
        }
        if (header || alternate)
          doc.rect(36, y, width, height).fill("#" + (header ? accent : pale));
        let x = 36;
        row.forEach((value, i) => {
          doc
            .font(header ? "Helvetica-Bold" : "Helvetica")
            .fontSize(9)
            .fillColor(header ? "#FFFFFF" : "#" + ink)
            .text(String(value ?? "-"), x + 5, y + 5, { width: cols[i] - 10 });
          x += cols[i];
        });
        y += height;
      }
      begin(
        sheet.name +
          (report.filters.study &&
          ["Sensitivity", "Paired runs", "Zone coverage"].includes(sheet.name)
            ? "   /   Study #" + report.filters.study + "   /   4 units"
            : ""),
      );
      line(sheet.columns, true);
      sheet.rows.forEach((row, i) => line(row, false, i % 2 === 0));
      if (!sheet.rows.length) text("No matching records", 36, y + 10, width);
    }
    doc.end();
  });
}
export const renderReport = (report, format) =>
  format === "pdf" ? pdf(report) : workbook(report);
