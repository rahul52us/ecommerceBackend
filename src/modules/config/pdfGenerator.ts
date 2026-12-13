import PDFDocument from "pdfkit";
import moment from "moment";
import { adultTeeth, childTeeth } from "./teethData";

const calculateAge = (dob: any) => {
  if (!dob) return "";
  const birthDate = new Date(dob);
  if (isNaN(birthDate.getTime())) return "";
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
};

/**
 * GENERATE FULL PATIENT ACCOUNT STATEMENT PDF
 * Preserved your original logic completely.
 */
export const generateStatementPDF = (data: any, stream: any) => {
  const { patient, clinic, records } = data;
  const doc = new PDFDocument({
    margin: 0,
    size: "A4",
    bufferPages: true
  });

  doc.pipe(stream);

  // --- STYLE TOKENS ---
  const COLORS = {
    brand: "#1e3a8a",
    brandLight: "#3b82f6",
    textMain: "#111827",
    textMuted: "#4b5563",
    bgLight: "#f8fafc",
    zebra: "#f1f5f9",
    success: "#059669",
    danger: "#dc2626",
    border: "#e2e8f0",
    white: "#ffffff"
  };

  // --- DIMENSIONS ---
  const PAGE_WIDTH = 595.28;
  const MARGIN = 20;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  // --- HELPER: PREMIUM CARD ---
  const drawCompactCard = (x: number, y: number, w: number, h: number, label: string, value: string, color: string) => {
    doc.save();
    doc.fillColor(COLORS.bgLight).roundedRect(x, y, w, h, 8).fill();
    doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(x, y, w, h, 8).stroke();

    doc.fillColor(color).circle(x + 12, y + 16, 2.5).fill();

    doc.fillColor(COLORS.textMuted).fontSize(8.5).font("Helvetica-Bold").text(label, x + 22, y + 12);
    doc.fillColor(COLORS.textMain).fontSize(12).font("Helvetica-Bold").text(value, x + 22, y + 24);
    doc.restore();
  };

  // --- COMPACT HEADER ---
  const headerHeight = 110;
  // doc.rect(0, 0, PAGE_WIDTH, headerHeight).fill(COLORS.brand);

  // Clinic Info (Left Side) - Using company_name from schema
  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(20)
    .text(clinic?.company_name?.toUpperCase() || "DENTAL CLINIC", MARGIN, 25)
    .fontSize(8.5)
    .font("Helvetica")
    .opacity(0.8)
    .text(`${clinic?.addressInfo?.[0]?.address || ""} ${clinic?.addressInfo?.[0]?.city ? '| ' + clinic?.addressInfo?.[0]?.city : ""}`, MARGIN, 52);

  // Statement & Patient Info (Right Side)
  const rightAlignX = PAGE_WIDTH - MARGIN - 250;
  const pInfo = patient?.profile_details?.personalInfo || {};
  let ageStr = calculateAge(pInfo.dob);
  if (ageStr) ageStr = `${ageStr}Y`;

  let sexStr = "";
  if (pInfo.gender === 1) sexStr = "Male";
  else if (pInfo.gender === 2) sexStr = "Female";
  else if (pInfo.gender === 3) sexStr = "Other";

  const addressObj = pInfo.addresses || {};
  const patientAddress = addressObj.residential || addressObj.office || addressObj.other || "";

  const metaArr = [];
  if (ageStr) metaArr.push(ageStr);
  if (sexStr) metaArr.push(sexStr);

  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("ACCOUNT STATEMENT", rightAlignX, 25, { align: "right", width: 250 })
    .opacity(0.8)
    .fontSize(10)
    .text(patient?.name?.toUpperCase() || "N/A", rightAlignX, 48, { align: "right", width: 250 })
    .fontSize(8.5)
    .font("Helvetica")
    .text(metaArr.join(" | "), rightAlignX, 60, { align: "right", width: 250 })
    .text(patientAddress, rightAlignX, 72, { align: "right", width: 250, lineBreak: false, ellipsis: true })
    .text(`Generated On: ${moment().format('DD/MM/YYYY')}`, rightAlignX, 84, { align: "right", width: 250 });

  // --- SUMMARY CARDS ---
  // Pushed down to 195 to avoid physical stamp overlapping
  const contentY = 195;
  const totalBilled = records.reduce((sum: number, r: any) => sum + (r.amount - (r.discount || 0)), 0);
  const totalPaid = records.reduce((sum: number, r: any) => sum + (r.receivedAmount || 0), 0);
  const balance = totalBilled - totalPaid;

  const cardGap = 12;
  const cardW = (CONTENT_WIDTH - (cardGap * 2)) / 3;
  const cardH = 45;

  drawCompactCard(MARGIN, contentY, cardW, cardH, "TOTAL BILLED", `Rs. ${totalBilled.toLocaleString()}`, COLORS.textMain);
  drawCompactCard(MARGIN + cardW + cardGap, contentY, cardW, cardH, "TOTAL PAID", `Rs. ${totalPaid.toLocaleString()}`, COLORS.textMain);
  drawCompactCard(MARGIN + (cardW + cardGap) * 2, contentY, cardW, cardH, "BALANCE DUE", `Rs. ${balance.toLocaleString()}`, COLORS.textMain);

  // --- PREMIUM TABLE SECTION ---
  // Pushed down to 255
  const tableTop = 255;
  const rowH = 28;
  const headerH = 26;

  doc.save();
  // doc.fillColor(COLORS.brand).roundedRect(MARGIN, tableTop, CONTENT_WIDTH, headerH, 6).fill();
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(MARGIN, tableTop).lineTo(MARGIN + CONTENT_WIDTH, tableTop).stroke();
  doc.moveTo(MARGIN, tableTop + headerH).lineTo(MARGIN + CONTENT_WIDTH, tableTop + headerH).stroke();

  // Rebalanced Column Widths
  const colX = {
    date: MARGIN + 10,
    receipt: MARGIN + 60,
    tooth: MARGIN + 120,
    treatment: MARGIN + 155,
    doctor: MARGIN + 295,
    fees: MARGIN + 385,
    paid: MARGIN + 445,
    status: MARGIN + 500
  };

  doc
    .fillColor(COLORS.textMain)
    .fontSize(9.5)
    .font("Helvetica-Bold")
    .text("DATE", colX.date, tableTop + 9)
    .text("RCPT NO.", colX.receipt, tableTop + 9)
    .text("TOOTH", colX.tooth, tableTop + 9)
    .text("TREATMENT / PROCEDURE", colX.treatment, tableTop + 9)
    .text("DOCTOR", colX.doctor, tableTop + 9)
    .text("FEES", colX.fees, tableTop + 9, { width: 50, align: "right" })
    .text("PAID", colX.paid, tableTop + 9, { width: 50, align: "right" })
    .text("STATUS", colX.status, tableTop + 9, { width: 45, align: "center" });
  doc.restore();

  let y = tableTop + headerH;
  let rowCount = 0;

  records.forEach((record: any) => {
    const date = moment(record.createdAt).format('DD/MM/YYYY');
    const receiptNo = (record.paymentHistory || [])
      .map((p: any) => p.receiptNumber)
      .filter(Boolean)
      .join(", ") || "-";
    const treatment = (record.treatment as any)?.treatmentPlan || (record.treatment as any)?.treatmentName || record.workDoneNote || record.treatmentCode || "General Procedure";
    const toothStr = record.tooth || "N/A";
    const doctor = (record.doctor as any)?.name || "N/A";
    const bill = record.amount - (record.discount || 0);
    const paid = record.receivedAmount || 0;
    const isSettled = paid >= bill;

    // Calculate dynamic row height based on text content
    doc.font("Helvetica").fontSize(9.5);
    let maxH = 12;
    maxH = Math.max(maxH, doc.heightOfString(treatment, { width: 135 }));
    maxH = Math.max(maxH, doc.heightOfString(doctor, { width: 85 }));
    maxH = Math.max(maxH, doc.heightOfString(receiptNo, { width: 55 }));
    const currentDynamicRowH = Math.max(28, maxH + 16);

    // New Page Logic check before rendering row
    if (y + currentDynamicRowH > 770) {
      doc.addPage({ margin: 0 });
      y = 40;
      doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, y, CONTENT_WIDTH, 20, 4).stroke();
      doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold").text("CONTINUED STATEMENT...", colX.date, y + 6);
      y += 24;
    }

    // Zebra Striping
    if (rowCount % 2 !== 0) {
      doc.fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, currentDynamicRowH).fill();
    }

    // Bottom Border
    doc.lineWidth(0.2).strokeColor(COLORS.border).moveTo(MARGIN, y + currentDynamicRowH).lineTo(MARGIN + CONTENT_WIDTH, y + currentDynamicRowH).stroke();

    // Data Row
    doc
      .fillColor(COLORS.textMain)
      .fontSize(9.5)
      .font("Helvetica-Bold")
      .text(date, colX.date, y + 9)
      .font("Helvetica")
      .text(receiptNo, colX.receipt, y + 9, { width: 55 })
      .text(toothStr, colX.tooth, y + 9, { width: 30 })
      .text(treatment, colX.treatment, y + 9, { width: 135 })
      .fillColor(COLORS.textMuted)
      .text(doctor, colX.doctor, y + 9, { width: 85 })
      .fillColor(COLORS.textMain)
      .font("Helvetica-Bold")
      .text(bill.toLocaleString(), colX.fees, y + 9, { width: 50, align: "right" })
      .text(paid.toLocaleString(), colX.paid, y + 9, { width: 50, align: "right" });

    // Status Badge
    const badgeW = 40;
    const badgeH = 13;
    const badgeX = colX.status + (45 - badgeW) / 2;
    const badgeY = y + (currentDynamicRowH - badgeH) / 2;

    doc.save();
    doc.fillColor(isSettled ? COLORS.success : COLORS.danger).roundedRect(badgeX, badgeY, badgeW, badgeH, 3).fill();
    doc.fillColor(COLORS.white).fontSize(6).font("Helvetica-Bold").text(isSettled ? "SETTLED" : "DUE", badgeX, badgeY + 4, { width: badgeW, align: "center" });
    doc.restore();

    y += currentDynamicRowH;
    rowCount++;
  });

  // --- FOOTER ---
  const footerY = 795;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, footerY).lineTo(MARGIN + CONTENT_WIDTH, footerY).stroke();

  doc
    .fillColor(COLORS.textMuted)
    .fontSize(8.5)
    .font("Helvetica")
    .text(`Statement generated by ${clinic?.company_name || "Clinic System"}`, MARGIN, footerY + 10, { align: "left" })
    .text(`Page Count: ${doc.bufferedPageRange().count}`, PAGE_WIDTH - MARGIN - 100, footerY + 10, { align: "right", width: 100 });

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fillColor(COLORS.textMuted).fontSize(8.5).text(`Page ${i + 1} of ${pages.count}`, 0, footerY + 10, { align: "center", width: PAGE_WIDTH });
  }

  doc.end();
};

/**
 * GENERATE RECEIPTS LOG PDF
 */
export const generateReceiptsLogPDF = (data: any, stream: any) => {
  const { clinic, patient, records } = data;
  const doc = new PDFDocument({ margin: 0, size: "A4", bufferPages: true });

  doc.pipe(stream);

  const COLORS = {
    brand: "#0f172a",
    textMain: "#1e293b",
    textMuted: "#64748b",
    bgLight: "#f8fafc",
    zebra: "#f1f5f9",
    border: "#e2e8f0",
    success: "#10b981",
    danger: "#ef4444",
    white: "#ffffff"
  };

  const PAGE_WIDTH = 595.28;
  const MARGIN = 30;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  // --- HEADER ---
  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(18).text("RECEIPTS LOG", MARGIN, 35);
  doc.fontSize(10).opacity(0.7).font("Helvetica").text(`Generated on: ${moment().format('DD/MM/YYYY')}`, MARGIN, 60);

  // Clinic & Patient Info (Top Right)
  doc.opacity(1).fontSize(14).font("Helvetica-Bold").text(`${patient?.name || "N/A"}`, PAGE_WIDTH - MARGIN - 250, 35, { align: "right", width: 250 });
  doc.fontSize(9).font("Helvetica").opacity(0.8).text(clinic?.company_name || "DENTAL CLINIC", PAGE_WIDTH - MARGIN - 250, 55, { align: "right", width: 250 });

  let y = 110;
  const tableHeaderH = 24;
  const rowH = 24;
  const colX = {
    date: MARGIN + 5,
    receipt: MARGIN + 70,
    treatment: MARGIN + 140,
    mode: MARGIN + 290,
    bill: MARGIN + 380,
    paid: MARGIN + 460
  };

  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_WIDTH, y).stroke();
  doc.moveTo(MARGIN, y + tableHeaderH).lineTo(MARGIN + CONTENT_WIDTH, y + tableHeaderH).stroke();

  doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold")
    .text("DATE", colX.date, y + 8)
    .text("RECEIPT NO.", colX.receipt, y + 8)
    .text("TREATMENT", colX.treatment, y + 8)
    .text("MODE", colX.mode, y + 8)
    .text("BILL", colX.bill, y + 8, { width: 60, align: "right" })
    .text("PAID", colX.paid, y + 8, { width: 60, align: "right" });

  y += tableHeaderH + 5;
  let count = 0;

  records.forEach((record: any) => {
    if (count % 2 !== 0) doc.fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, rowH).fill();
    doc.lineWidth(0.1).strokeColor(COLORS.border).moveTo(MARGIN, y + rowH).lineTo(MARGIN + CONTENT_WIDTH, y + rowH).stroke();

    const date = moment(record.createdAt).format('DD/MM/YYYY');
    const receiptNo = record.receiptNumber || "N/A";

    let moduleStr = (record.type || "Receipt").toUpperCase();
    if (moduleStr === "WORKDONE") moduleStr = "STATEMENT";
    else if (moduleStr === "ACCOUNTABILITY" || moduleStr === "RECEIPT") moduleStr = "PAYMENT";

    const workdone = record.workDone as any;
    const accountability = record.accountability as any;

    let billStr = "-";
    let paidStr = "-";
    let paymentModeStr = "-";
    let treatmentStr = "-";

    if (workdone) {
       treatmentStr = (workdone.treatment as any)?.treatmentName || workdone.workDoneNote || workdone.treatmentCode || "General Procedure";
       billStr = `Rs. ${(workdone.amount - (workdone.discount || 0)).toLocaleString()}`;

       if (moduleStr === "PAYMENT" && workdone.paymentHistory && workdone.paymentHistory.length > 0) {
         // Find all specific payments in the history array that match this receipt number
         const specificPayments = workdone.paymentHistory.filter((p: any) => p.receiptNumber === receiptNo);

         if (specificPayments && specificPayments.length > 0) {
           const totalForReceipt = specificPayments.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
           paidStr = `Rs. ${totalForReceipt.toLocaleString()}`;
           const modes = [...new Set(specificPayments.map((p: any) => p.paymentMethod || "Cash"))];
           paymentModeStr = modes.join(", ");
         } else {
           // Fallback if matching receipt number isn't found (e.g. legacy data)
           paidStr = `Rs. ${workdone.receivedAmount.toLocaleString()}`;
           paymentModeStr = "Multiple / Mixed";
         }
       } else if (workdone.receivedAmount > 0) {
         // Fallback for statements
         paidStr = `Rs. ${workdone.receivedAmount.toLocaleString()}`;
         paymentModeStr = "Multiple / Mixed";
       }
    }

    doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica")
      .text(date, colX.date, y + 8)
      .font("Helvetica-Bold").text(receiptNo, colX.receipt, y + 8).font("Helvetica")
      .text(treatmentStr, colX.treatment, y + 8, { width: 140, height: 12, ellipsis: true })
      .fillColor(COLORS.textMuted).text(paymentModeStr, colX.mode, y + 8)
      .fillColor(COLORS.textMain).text(billStr, colX.bill, y + 8, { width: 60, align: "right" })
      .fillColor(COLORS.success).text(paidStr, colX.paid, y + 8, { width: 60, align: "right" });

    y += rowH;
    count++;

    if (y > 750) {
      doc.addPage({ margin: 0 });
      y = 40;
      doc.lineWidth(1).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_WIDTH, y).stroke();
      doc.moveTo(MARGIN, y + tableHeaderH).lineTo(MARGIN + CONTENT_WIDTH, y + tableHeaderH).stroke();
      doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold")
        .text("DATE", colX.date, y + 8)
        .text("RECEIPT NO.", colX.receipt, y + 8)
        .text("TREATMENT", colX.treatment, y + 8)
        .text("MODE", colX.mode, y + 8)
        .text("BILL", colX.bill, y + 8, { width: 60, align: "right" })
        .text("PAID", colX.paid, y + 8, { width: 60, align: "right" });
      y += tableHeaderH + 5;
    }
  });

  const footerY = 795;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, footerY).lineTo(MARGIN + CONTENT_WIDTH, footerY).stroke();
  doc.fillColor(COLORS.textMuted).fontSize(8.5).font("Helvetica")
    .text(`Generated by ${clinic?.company_name || "Clinic System"}`, MARGIN, footerY + 10);

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fillColor(COLORS.textMuted).fontSize(8.5).text(`Page ${i + 1} of ${pages.count}`, 0, footerY + 10, { align: "center", width: PAGE_WIDTH });
  }

  doc.end();
};

/**
 * GENERATE SINGLE TREATMENT RECEIPT PDF
 * New separate PDF logic for row-level downloads.
 */
export const generateSingleRecordPDF = (data: any, stream: any) => {
  const { patient, clinic, records } = data;
  const record = records[0];

  const doc = new PDFDocument({
    margin: 0,
    size: "A4",
    bufferPages: true
  });

  doc.pipe(stream);

  const COLORS = {
    brand: "#1e3a8a",
    brandLight: "#3b82f6",
    textMain: "#111827",
    textMuted: "#4b5563",
    bgLight: "#f8fafc",
    success: "#059669",
    danger: "#dc2626",
    border: "#e2e8f0",
    white: "#ffffff"
  };

  const PAGE_WIDTH = 595.28;
  const MARGIN = 40;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  // --- HEADER ---
  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(24).text("TREATMENT RECEIPT", MARGIN, 35);
  doc.fontSize(10).opacity(0.8).text(`Date: ${moment().format('DD/MM/YYYY')}`, MARGIN, 65);

  // Clinic Info (Top Right)
  doc.opacity(1).fontSize(14).text(clinic?.company_name?.toUpperCase() || "DENTAL CLINIC", PAGE_WIDTH - MARGIN - 200, 40, { align: "right", width: 200 });
  doc.fontSize(9).font("Helvetica").opacity(0.8).text(clinic?.addressInfo?.[0]?.address || "", PAGE_WIDTH - MARGIN - 200, 60, { align: "right", width: 200 });

  // --- PATIENT CARD ---
  let y = 160;

  const pInfo = patient?.profile_details?.personalInfo || {};
  let ageStr = "";
  if (pInfo.dob) {
    const ageDiffMs = Date.now() - new Date(pInfo.dob).getTime();
    if (ageDiffMs > 0) {
      const ageDate = new Date(ageDiffMs);
      const age = Math.abs(ageDate.getUTCFullYear() - 1970);
      if (age > 0) ageStr = `${age}Y`;
    }
  }

  let sexStr = "";
  if (pInfo.gender === 1) sexStr = "Male";
  else if (pInfo.gender === 2) sexStr = "Female";
  else if (pInfo.gender === 3) sexStr = "Other";

  const addressObj = pInfo.addresses || {};
  const address = addressObj.residential || addressObj.office || addressObj.other || "";

  const title = pInfo.title ? (pInfo.title.label || pInfo.title) : "";
  const fullName = `${title ? title + " " : ""}${patient?.name || "N/A"}`.trim();

  const metaArr = [];
  // Removed mobile number entirely per user request
  if (ageStr) metaArr.push(`${ageStr}`);
  if (sexStr) metaArr.push(`${sexStr}`);

  const cardHeight = address ? 100 : 80;
  doc.fillColor(COLORS.bgLight).roundedRect(MARGIN, y, CONTENT_WIDTH, cardHeight, 10).fill();
  doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, y, CONTENT_WIDTH, cardHeight, 10).stroke();

  doc.fillColor(COLORS.textMuted).fontSize(9.5).font("Helvetica-Bold").text("PATIENT DETAILS", MARGIN + 20, y + 12);
  doc.fillColor(COLORS.textMain).fontSize(16).text(fullName, MARGIN + 20, y + 25);
  doc.fillColor(COLORS.textMuted).fontSize(9).font("Helvetica").text(metaArr.join("  |  "), MARGIN + 20, y + 48);
  if (address) {
    doc.text(`Address: ${address}`, MARGIN + 20, y + 63, { width: CONTENT_WIDTH - 40 });
  }

  y += cardHeight + 20;

  // Doctor Name
  const doctorName = (record.doctor as any)?.name || "N/A";
  doc.fillColor(COLORS.textMuted).fontSize(9.5).font("Helvetica-Bold").text("DOCTOR", MARGIN + 15, y);
  y += 12;
  doc.fillColor(COLORS.textMain).fontSize(13).font("Helvetica-Bold").text(`Dr. ${doctorName}`, MARGIN + 15, y);
  y += 30;

  // --- TREATMENT DETAILS ---
  const treatName = record.treatmentInfo?.name || record.workDoneNote || "-";
  const treatCode = record.treatmentCode || "-";
  const tooth = record.tooth || "-";

  doc.fillColor(COLORS.textMuted).fontSize(9).font("Helvetica-Bold").text("TREATMENT DETAILS", MARGIN + 15, y);
  y += 14;
  doc.fillColor(COLORS.textMain).fontSize(14).font("Helvetica-Bold").text(treatName, MARGIN + 15, y, { width: CONTENT_WIDTH - 30 });

  const metaTreat = [];
  if (treatCode !== "-") metaTreat.push(`Code: ${treatCode}`);
  if (tooth !== "-") metaTreat.push(`Tooth: ${tooth}`);
  if (metaTreat.length > 0) {
    // We calculate height of the treatName string to properly space the next line since we increased the font
    y += doc.heightOfString(treatName, { width: CONTENT_WIDTH - 30 }) + 4;
    doc.fillColor(COLORS.textMuted).fontSize(10).font("Helvetica-Bold").text(metaTreat.join("  |  "), MARGIN + 15, y);
  }
  y += 35;


  // --- PAYMENT HISTORY ---
  doc.fillColor(COLORS.textMuted).fontSize(9.5).font("Helvetica-Bold").text("PAYMENT TIMELINE", MARGIN, y);
  y += 15;

  const colX = { date: MARGIN + 10, receipt: MARGIN + 90, method: MARGIN + 180, amount: MARGIN + 250 };
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_WIDTH, y).stroke();
  doc.moveTo(MARGIN, y + 20).lineTo(MARGIN + CONTENT_WIDTH, y + 20).stroke();
  doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold")
    .text("DATE", colX.date, y + 6)
    .text("RECEIPT NO", colX.receipt, y + 6)
    .text("METHOD", colX.method, y + 6)
    .text("AMOUNT", colX.amount, y + 6, { width: 100, align: "right" });
  y += 20;

  const payments = record.paymentHistory || [];
  payments.forEach((p: any, idx: number) => {
    if (idx % 2 !== 0) doc.fillColor(COLORS.bgLight).rect(MARGIN, y, CONTENT_WIDTH, 20).fill();
    doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica")
      .text(moment(p.date).format('DD/MM/YYYY'), colX.date, y + 6)
      .text(p.receiptNumber || "-", colX.receipt, y + 6)
      .text(p.paymentMethod || "Cash", colX.method, y + 6)
      .font("Helvetica-Bold").text(`Rs. ${p.amount.toLocaleString()}`, colX.amount, y + 6, { width: 100, align: "right" });
    y += 20;
  });

  // --- FINAL SUMMARY ---
  y += 30;
  const summaryW = 200;
  const summaryX = PAGE_WIDTH - MARGIN - summaryW;

  const bill = record.amount - (record.discount || 0);
  const paid = record.receivedAmount || 0;
  const balance = bill - paid;

  const drawRow = (label: string, value: string, isTotal = false) => {
    doc.fillColor(isTotal ? COLORS.textMain : COLORS.textMuted).fontSize(isTotal ? 12 : 9).font(isTotal ? "Helvetica-Bold" : "Helvetica").text(label, summaryX, y);
    doc.text(value, summaryX + 100, y, { align: "right", width: 100 });
    y += isTotal ? 25 : 18;
  };

  drawRow("Gross Amount:", `Rs. ${record.amount.toLocaleString()}`);
  drawRow("", `Rs. ${(record.discount || 0).toLocaleString()}`);
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(summaryX, y).lineTo(summaryX + 200, y).stroke();
  y += 10;
  drawRow("Total Billed:", `Rs. ${bill.toLocaleString()}`, true);
  drawRow("Total Paid:", `Rs. ${paid.toLocaleString()}`);
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(summaryX, y).lineTo(summaryX + 200, y).stroke();
  y += 5;
  drawRow("BALANCE DUE:", `Rs. ${balance.toLocaleString()}`, true);

  // --- FOOTER ---
  doc.fontSize(9.5).fillColor(COLORS.textMuted).text("Thank you for choosing our services.", 0, 780, { align: "center", width: PAGE_WIDTH });

  doc.end();
};

/**
 * GENERATE DOCTOR-SPECIFIC WORK DONE REPORT PDF
 */
export const generateDoctorWorkDonePDF = (data: any, stream: any) => {
  const { doctor, clinic, records } = data;
  const doc = new PDFDocument({ margin: 0, size: "A4", bufferPages: true });

  doc.pipe(stream);

  const COLORS = {
    brand: "#0f172a", // Darker for professional look
    brandLight: "#334155",
    accent: "#3b82f6",
    textMain: "#1e293b",
    textMuted: "#64748b",
    bgLight: "#f8fafc",
    zebra: "#f1f5f9",
    success: "#10b981",
    danger: "#ef4444",
    border: "#e2e8f0",
    white: "#ffffff"
  };

  const PAGE_WIDTH = 595.28;
  const MARGIN = 30;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  // --- HEADER ---
  // doc.rect(0, 0, PAGE_WIDTH, 120).fill(COLORS.brand);
  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(18).text("DOCTOR PERFORMANCE REPORT", MARGIN, 35);
  doc.fontSize(10).opacity(0.7).font("Helvetica").text(`Generated on: ${moment().format('DD/MM/YYYY')}`, MARGIN, 60);

  // Doctor & Clinic Info (Top Right)
  doc.opacity(1).fontSize(14).font("Helvetica-Bold").text(`Dr. ${doctor?.name || "N/A"}`, PAGE_WIDTH - MARGIN - 250, 35, { align: "right", width: 250 });
  doc.fontSize(9).font("Helvetica").opacity(0.8).text(clinic?.company_name || "DENTAL CLINIC", PAGE_WIDTH - MARGIN - 250, 55, { align: "right", width: 250 });
  doc.text(clinic?.addressInfo?.[0]?.address || "", PAGE_WIDTH - MARGIN - 250, 70, { align: "right", width: 250 });

  // --- SUMMARY CARDS ---
  let y = 140;
  const totalBilled = records.reduce((sum: number, r: any) => sum + (r.amount - (r.discount || 0)), 0);
  const totalPaid = records.reduce((sum: number, r: any) => sum + (r.receivedAmount || 0), 0);
  const totalCount = records.length;

  const cardW = (CONTENT_WIDTH - 20) / 3;
  const drawStat = (x: number, label: string, value: string, color: string) => {
    doc.fillColor(COLORS.bgLight).roundedRect(x, y, cardW, 50, 8).fill();
    doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(x, y, cardW, 50, 8).stroke();
    doc.fillColor(COLORS.textMuted).fontSize(8.5).font("Helvetica-Bold").text(label, x + 15, y + 12);
    doc.fillColor(color).fontSize(13).text(value, x + 15, y + 25);
  };

  drawStat(MARGIN, "TOTAL PROCEDURES", totalCount.toString(), COLORS.textMain);
  drawStat(MARGIN + cardW + 10, "TOTAL REVENUE", `Rs. ${totalBilled.toLocaleString()}`, COLORS.textMain);
  drawStat(MARGIN + (cardW + 10) * 2, "TOTAL COLLECTED", `Rs. ${totalPaid.toLocaleString()}`, COLORS.textMain);

  // --- DATA TABLE ---
  y += 75;
  const tableHeaderH = 24;
  const rowH = 24;
  const colX = { date: MARGIN + 10, patient: MARGIN + 80, treatment: MARGIN + 230, amount: MARGIN + 400, status: MARGIN + 470 };

  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_WIDTH, y).stroke();
  doc.moveTo(MARGIN, y + tableHeaderH).lineTo(MARGIN + CONTENT_WIDTH, y + tableHeaderH).stroke();

  doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold")
    .text("DATE", colX.date, y + 8)
    .text("PATIENT", colX.patient, y + 8)
    .text("TREATMENT", colX.treatment, y + 8)
    .text("BILL", colX.amount, y + 8, { width: 60, align: "right" })
    .text("STATUS", colX.status, y + 8, { width: 60, align: "center" });

  y += tableHeaderH + 5;
  let count = 0;

  records.forEach((record: any) => {
    if (count % 2 !== 0) doc.fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, rowH).fill();
    doc.lineWidth(0.1).strokeColor(COLORS.border).moveTo(MARGIN, y + rowH).lineTo(MARGIN + CONTENT_WIDTH, y + rowH).stroke();

    const date = moment(record.createdAt).format('DD/MM/YYYY');
    const patName = (record.patient as any)?.name || "Unknown";
    const treatment = (record.treatment as any)?.treatmentPlan || record.workDoneNote || "General";
    const bill = record.amount - (record.discount || 0);
    const paid = record.receivedAmount || 0;
    const isPaid = paid >= bill;

    doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica")
      .text(date, colX.date, y + 8)
      .text(patName.toUpperCase(), colX.patient, y + 8, { width: 140, ellipsis: true })
      .text(treatment, colX.treatment, y + 8, { width: 160, ellipsis: true })
      .font("Helvetica-Bold").text(bill.toLocaleString(), colX.amount, y + 8, { width: 60, align: "right" });

    // Mini Status
    doc.fillColor(isPaid ? COLORS.success : COLORS.danger).fontSize(8.5).text(isPaid ? "PAID" : "DUE", colX.status, y + 8, { width: 60, align: "center" });

    y += rowH;
    count++;

    if (y > 750) {
      doc.addPage({ margin: 0 });
      y = 40;
      doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_WIDTH, y).stroke();
      y += 10;
    }
  });

  // --- FOOTER ---
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fillColor(COLORS.textMuted).fontSize(8.5).font("Helvetica").text(`Page ${i + 1} of ${pages.count}  |  Confidential Doctor Report`, 0, 810, { align: "center", width: PAGE_WIDTH });
  }

  doc.end();
};

/**
 * GENERATE DOCTOR ACCOUNTABILITY / PAYOUT REPORT PDF
 */
export const generateAccountabilityPDF = (data: any, stream: any) => {
  const { records, clinic, doctor } = data;
  const doc = new PDFDocument({ margin: 0, size: "A4", bufferPages: true });

  doc.pipe(stream);

  const COLORS = {
    brand: "#4f46e5", // Indigo for finance look
    brandLight: "#818cf8",
    textMain: "#1e293b",
    textMuted: "#64748b",
    bgLight: "#f8fafc",
    zebra: "#f1f5f9",
    success: "#059669",
    orange: "#ea580c",
    border: "#e2e8f0",
    white: "#ffffff"
  };

  const PAGE_WIDTH = 595.28;
  const MARGIN = 30;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  // --- HEADER ---
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(MARGIN, 95).lineTo(MARGIN + CONTENT_WIDTH, 95).stroke();
  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(18).text("COMMISSION LEDGER & PAYOUTS", MARGIN, 35);
  doc.fontSize(10).opacity(0.8).font("Helvetica").text(`Generated on: ${moment().format('DD/MM/YYYY')}`, MARGIN, 60);

  // Doctor & Clinic Info
  doc.opacity(1).fontSize(14).font("Helvetica-Bold").text(`Dr. ${doctor?.name || "N/A"}`, PAGE_WIDTH - MARGIN - 250, 35, { align: "right", width: 250 });
  doc.fontSize(9).font("Helvetica").opacity(0.8).text(clinic?.company_name || "DENTAL CLINIC", PAGE_WIDTH - MARGIN - 250, 55, { align: "right", width: 250 });

  // --- SUMMARY CARDS ---
  let y = 140;
  const totalShare = records.reduce((sum: number, r: any) => sum + (r.doctorShareAmount || 0), 0);
  const totalPaid = records.filter((r: any) => r.payoutStatus === "PAID").reduce((sum: number, r: any) => sum + (r.doctorShareAmount || 0), 0);
  const totalPending = totalShare - totalPaid;

  const cardW = (CONTENT_WIDTH - 20) / 3;
  const drawStat = (x: number, label: string, value: string, color: string) => {
    doc.fillColor(COLORS.bgLight).roundedRect(x, y, cardW, 50, 8).fill();
    doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(x, y, cardW, 50, 8).stroke();
    doc.fillColor(COLORS.textMuted).fontSize(8.5).font("Helvetica-Bold").text(label, x + 15, y + 12);
    doc.fillColor(color).fontSize(13).text(value, x + 15, y + 25);
  };

  drawStat(MARGIN, "TOTAL EARNED", `Rs. ${totalShare.toLocaleString()}`, COLORS.textMain);
  drawStat(MARGIN + cardW + 10, "TOTAL PAID", `Rs. ${totalPaid.toLocaleString()}`, COLORS.textMain);
  drawStat(MARGIN + (cardW + 10) * 2, "TOTAL PENDING", `Rs. ${totalPending.toLocaleString()}`, COLORS.textMain);

  // --- DATA TABLE ---
  y += 75;
  const tableHeaderH = 24;
  const rowH = 24;
  const colX = { date: MARGIN + 10, patient: MARGIN + 80, treatment: MARGIN + 210, bill: MARGIN + 360, share: MARGIN + 430, status: MARGIN + 500 };

  doc.fillColor(COLORS.bgLight).roundedRect(MARGIN, y, CONTENT_WIDTH, tableHeaderH, 4).fill();
  doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, y, CONTENT_WIDTH, tableHeaderH, 4).stroke();
  doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold")
    .text("DATE", colX.date, y + 8)
    .text("PATIENT", colX.patient, y + 8)
    .text("TREATMENT", colX.treatment, y + 8)
    .text("TOTAL", colX.bill, y + 8, { width: 60, align: "right" })
    .text("SHARE", colX.share, y + 8, { width: 60, align: "right" })
    .text("STATUS", colX.status, y + 8, { width: 55, align: "center" });

  y += tableHeaderH + 5;
  let count = 0;

  records.forEach((record: any) => {
    if (count % 2 !== 0) doc.fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, rowH).fill();
    doc.lineWidth(0.1).strokeColor(COLORS.border).moveTo(MARGIN, y + rowH).lineTo(MARGIN + CONTENT_WIDTH, y + rowH).stroke();

    const date = moment(record.createdAt).format('DD/MM/YYYY');
    const patName = (record.patient as any)?.name || "N/A";
    const treatment = record.treatmentName || "General";
    const bill = record.totalAmount || 0;
    const share = record.doctorShareAmount || 0;
    const status = record.payoutStatus || "PENDING";

    doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica")
      .text(date, colX.date, y + 8)
      .text(patName.toUpperCase(), colX.patient, y + 8, { width: 120, ellipsis: true })
      .text(treatment, colX.treatment, y + 8, { width: 140, ellipsis: true })
      .text(bill.toLocaleString(), colX.bill, y + 8, { width: 60, align: "right" })
      .font("Helvetica-Bold").text(share.toLocaleString(), colX.share, y + 8, { width: 60, align: "right" });

    // Status Mini Badge
    doc.fillColor(status === "PAID" ? COLORS.success : COLORS.orange).fontSize(8.5).text(status, colX.status, y + 8, { width: 55, align: "center" });

    y += rowH;
    count++;

    if (y > 750) {
      doc.addPage({ margin: 0 });
      y = 40;
    }
  });

  // --- FOOTER ---
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fillColor(COLORS.textMuted).fontSize(8.5).font("Helvetica").text(`Page ${i + 1} of ${pages.count}  |  Generated by ${clinic?.company_name || "Dental Clinic System"}`, 0, 810, { align: "center", width: PAGE_WIDTH });
  }

  doc.end();
};

/**
 * GENERATE INDIVIDUAL PAYMENT RECEIPT PDF
 */
export const generatePaymentReceiptPDF = (data: any, stream: any) => {
  const { patient, clinic, record, payment } = data;
  const WIDTH = 340;
  const HEIGHT = 450; // Reduced height to save space
  const doc = new PDFDocument({ margin: 0, size: [WIDTH, HEIGHT] });

  doc.pipe(stream);

  const COLORS = {
    textMain: "#111827",
    textMuted: "#6b7280",
    border: "#d1d5db",
    white: "#ffffff"
  };

  // --- WHITE RECEIPT BODY ---
  doc.rect(0, 0, WIDTH, HEIGHT).fill(COLORS.white);

  // --- CLINIC HEADER (TOP) ---
  let y = 30;
  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(16).text(clinic?.company_name?.toUpperCase() || "DENTAL CLINIC", 0, y, { align: "center", width: WIDTH });
  y += 18;
  doc.fontSize(9).font("Helvetica").fillColor(COLORS.textMuted).text(clinic?.addressInfo?.[0]?.address || "", 30, y, { align: "center", width: WIDTH - 60 });

  y += 20;
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(30, y).lineTo(WIDTH - 30, y).stroke();
  y += 15;

  // --- RECEIPT DETAILS ---
  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(18).text("RECEIPT", 0, y, { align: "center", width: WIDTH });
  y += 20;
  doc.fontSize(9.5).font("Helvetica").fillColor(COLORS.textMuted).text("OFFICIAL PAYMENT ACKNOWLEDGMENT", 0, y, { align: "center", width: WIDTH });
  y += 12;
  doc.fontSize(9).font("Helvetica-Bold").fillColor(COLORS.textMain).text(`No: ${record.receiptNumber || "N/A"}`, 0, y, { align: "center", width: WIDTH });

  y += 20;
  doc.lineWidth(1).dash(2, { space: 2 }).strokeColor(COLORS.border).moveTo(30, y).lineTo(WIDTH - 30, y).stroke();
  doc.undash();

  // --- PATIENT INFO ---
  y += 15;
  const drawRow = (label: string, value: string, currentY: number) => {
    doc.fillColor(COLORS.textMuted).fontSize(9.5).font("Helvetica-Bold").text(label.toUpperCase(), 40, currentY);
    doc.fillColor(COLORS.textMain).fontSize(10).font("Helvetica-Bold").text(value, WIDTH - 160, currentY, { width: 120, align: "right" });
    return currentY + 25;
  };

  y = drawRow("Patient", patient?.name || "N/A", y);
  y = drawRow("Patient ID", patient?.code || "N/A", y);
  y = drawRow("Date", moment(payment.date).format('DD/MM/YYYY'), y);

  y += 5;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(40, y).lineTo(WIDTH - 40, y).stroke();
  y += 15;

  // --- BILLING ITEM ---
  doc.fillColor(COLORS.textMuted).fontSize(9.5).font("Helvetica-Bold").text("ITEM DESCRIPTION", 40, y);
  doc.text("AMOUNT", WIDTH - 90, y, { width: 50, align: "right" });
  y += 20;

  const itemY = y;
  doc.fillColor(COLORS.textMain).fontSize(12).text(`Rs. ${payment.amount.toLocaleString()}`, WIDTH - 120, itemY, { width: 80, align: "right" });
  doc.fillColor(COLORS.textMain).fontSize(11).font("Helvetica-Bold").text(record.treatmentName, 40, itemY, { width: 180 });

  y = doc.y + 8;
  doc.fillColor(COLORS.textMuted).fontSize(9).font("Helvetica").text(`Dr. ${record.doctorName}  |  Tooth: ${record.tooth}`, 40, y);

  // --- TOTAL SECTION ---
  y = doc.y + 20;
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(30, y).lineTo(WIDTH - 30, y).stroke();
  y += 10;
  doc.fillColor(COLORS.textMain).fontSize(11).font("Helvetica-Bold").text("TOTAL PAID", 40, y + 2);
  doc.fontSize(16).text(`Rs. ${payment.amount.toLocaleString()}`, WIDTH - 150, y, { width: 110, align: "right" });

  y += 22;
  doc.fillColor(COLORS.textMuted).fontSize(9.5).font("Helvetica-Bold").text(`METHOD: ${(payment.paymentMethod || "CASH").toUpperCase()}`, 40, y);
  // doc.text(`ID: ${String(payment._id || "TXN").toUpperCase().substring(0, 10)}`, WIDTH - 140, y, { width: 100, align: "right" });

  y += 15;
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(30, y).lineTo(WIDTH - 30, y).stroke();

  doc.end();
};

/**
 * GENERATE SPECIALIZED WORK DONE CLINICAL REPORT WITH PRESCRIPTIONS
 */
export const generateWorkDoneReportPDF = (data: any, stream: any) => {
  const { patient, clinic, records, prescriptions: customPrescriptions, topPadding = 0, bottomPadding = 0, reportType = "both" } = data;
  const record = records[0] || {};
  const doc = new PDFDocument({
    margin: 0,
    size: "A4",
    bufferPages: true
  });

  doc.pipe(stream);

  const COLORS = {
    brand: "#1e3a8a",
    textMain: "#000000",
    textMuted: "#4b5563",
    border: "#000000",
    white: "#ffffff",
    danger: "#dc2626"
  };

  const PAGE_WIDTH = 595.28;
  const MARGIN = 40;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  let y = Number(topPadding) > 0 ? Number(topPadding) : 40;

  // --- REPORT TITLE BAR ---
  y += 15; // Extra padding from top border

  const getPageBottomLimit = () => doc.bufferedPageRange().count === 1 ? 780 : 780 - Number(bottomPadding);

  console.log('the patient are', patient)

  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11);
  const tObj1 = patient?.profile_details?.personalInfo?.title;
  const tVal1 = tObj1 ? (tObj1.label || tObj1) : "";
  const tStr1 = tVal1 && tVal1.trim() !== "" ? `${tVal1} ` : "";
  const nStr1 = patient?.name?.toUpperCase() || "N/A";
  doc.text(`Work Done on  ${moment(record.createdAt || Date.now()).format('DD/MM/YYYY')}  For  ${tStr1}${nStr1}`, MARGIN, y);

  y += 18; // Extra padding between the two lines

  const pInfo = patient?.profile_details?.personalInfo || {};
  let ageStr = "";
  if (pInfo.dob) {
    const ageDiffMs = Date.now() - new Date(pInfo.dob).getTime();
    if (ageDiffMs > 0) {
      const ageDate = new Date(ageDiffMs);
      const age = Math.abs(ageDate.getUTCFullYear() - 1970);
      if (age > 0) ageStr = `${age}Y`;
    }
  }

  let sexStr = "";
  if (pInfo.gender === 1) sexStr = "Male";
  else if (pInfo.gender === 2) sexStr = "Female";
  else if (pInfo.gender === 3) sexStr = "Other";

  const addressObj = pInfo.addresses || {};
  const address = addressObj.residential || addressObj.office || addressObj.other || "";

  const metaArr = [];
  if (ageStr) metaArr.push(`${ageStr}`);
  if (sexStr) metaArr.push(`${sexStr}`);
  if (address) metaArr.push(`Address: ${address}`);

  if (metaArr.length > 0) {
    const metaText = metaArr.join("   |   ");
    doc.font("Helvetica").fontSize(9).fillColor(COLORS.textMuted);
    const textHeight = doc.heightOfString(metaText, { width: PAGE_WIDTH - 2 * MARGIN });
    doc.text(metaText, MARGIN, y, { width: PAGE_WIDTH - 2 * MARGIN });
    y += textHeight + 12; // Extra padding from bottom border
  } else {
    y += 10;
  }

  y += 25;

  if (reportType === "both" || reportType === "workdone_only") {
    // --- DOCTOR & PATIENT NOTES ---
    const docName = (record?.doctor as any)?.name || "N/A";
    const formattedDoc = docName?.toLowerCase().startsWith("dr") ? docName : `Dr. ${docName}`;
    const examName = (record?.examiningDoctor as any)?.name;
    const formattedExam = examName ? (examName.toLowerCase().startsWith("dr") ? ` And ${examName}` : ` And Dr. ${examName}`) : "";
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text(`${formattedDoc}${formattedExam}`, MARGIN, y);
    y += 18;

    // --- NOTE & TOOTH DETAILS ON SAME LINE ---
    let noteText = record.workDoneNote || "";
    let toothDesc = "";
    if (record.tooth) {
      const toothId = String(record.tooth);
      let toothObj = adultTeeth.find((t: any) => t.id === toothId) || childTeeth.find((t: any) => t.id === toothId);
      if (toothObj) {
        toothDesc = `${toothId} ${toothObj.name.toUpperCase()}`;
      } else {
        toothDesc = `${record.tooth} ${record.side || ""} ${record.position || ""}`.trim().toUpperCase();
      }
    }

  if (noteText && toothDesc) {
    doc.font("Helvetica-Bold").fontSize(10).text(`${toothDesc}    `, MARGIN, y, { continued: true })
       .font("Helvetica-Oblique").text(noteText);
    y += doc.heightOfString(`${toothDesc}    ${noteText}`, { width: CONTENT_WIDTH }) + 10;
  } else if (noteText) {
    doc.font("Helvetica-Oblique").fontSize(10).text(noteText, MARGIN, y, { width: CONTENT_WIDTH });
    y += doc.heightOfString(noteText, { width: CONTENT_WIDTH }) + 10;
  } else if (toothDesc) {
    doc.font("Helvetica-Bold").fontSize(10).text(toothDesc, MARGIN, y, { width: CONTENT_WIDTH });
    y += doc.heightOfString(toothDesc, { width: CONTENT_WIDTH }) + 10;
    } else {
      y += 10;
    }
  }

  // --- PRESCRIPTION SECTION ---
  if ((reportType === "both" || reportType === "prescription_only") && customPrescriptions && customPrescriptions.length > 0) {
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text("Prescription:", MARGIN, y);
    y += 20;

  console.log('the prescription is', customPrescriptions)
  const prescriptionsToUse = customPrescriptions || [];
  prescriptionsToUse.forEach((p: any, index: number) => {
    // PRE-CALCULATE HEIGHT of the next item
    let itemHeight = 18 + 15 + 14 + 16 + 15; // Base height (Brand + Meta + Salt + Dose + Border/Gap)
    if (p.description) {
      itemHeight += 12 + doc.heightOfString(p.description, { width: CONTENT_WIDTH - 25 }) + 10;
    } else {
      itemHeight += 5;
    }

    // If this item will exceed the bottom limit, start a new page BEFORE printing it
    if (y + itemHeight > getPageBottomLimit()) {
      doc.addPage({ margin: 0 });
      y = 50;
      doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text("Prescription (cont.):", MARGIN, y);
      y += 25;
    }

    doc.font("Helvetica-Bold").fontSize(10).fillColor(COLORS.textMain).text(`${index + 1}.)`, MARGIN, y);

    // Brand Name and Type (Pushed right to avoid number overlap)
    doc.fillColor(COLORS.danger).font("Helvetica-Bold").text(`${p.form || ""} - ${p.brandName || ""}`, MARGIN + 25, y, { continued: true });

    // Dosage Summary (printed immediately after the Brand Name)
    const qtyText = `   ( ${p.details || "*__*"} ) ( ${p.doseNo || 0} ${p.form || "Tablet"} Total )${p.noOfDays ? ` ( ${p.noOfDays} Days )` : ""}`;
    doc.fillColor(COLORS.textMain).text(qtyText);
    y += 18;

    doc.font("Helvetica-Oblique").fontSize(9).fillColor(COLORS.textMuted);
    doc.text(`( ${p.category || "General"} )  -  ( ${p.companyName || "N/A"} )`, MARGIN + 25, y);
    y += 15;

    doc.font("Helvetica-Bold").fontSize(9).fillColor(COLORS.textMain);
    doc.text(`BASIC SALT: `, MARGIN + 25, y, { continued: true }).font("Helvetica").text(p.basicSalt || "N/A");
    y += 14;

    doc.font("Helvetica-Bold").text(`DOSE: `, MARGIN + 25, y, { continued: true }).font("Helvetica").text(`${p.dosage || "N/A"}${p.noOfDays ? ` (for ${p.noOfDays} Days)` : ""}`);
    y += 16;

    if (p.description) {
      doc.font("Helvetica-Bold").fontSize(9).text(`Instructions:`, MARGIN + 25, y);
      y += 12;
      doc.font("Helvetica").fontSize(9).text(p.description, MARGIN + 25, y, { width: CONTENT_WIDTH - 25 });
      y += doc.heightOfString(p.description, { width: CONTENT_WIDTH - 25 }) + 10;
    } else {
      y += 5;
    }

    doc.lineWidth(0.2).strokeColor("#dddddd").moveTo(MARGIN + 25, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
    y += 15;
  });
  }

  // Remove manual empty space as requested
  y += 10;

  const todayStr = moment().format('DD/MM/YYYY');
  const validAppts = data.nextAppointments ? data.nextAppointments.filter((a: string) => !a.startsWith(todayStr)) : [];

  if (validAppts.length > 0) {
    if (y + 40 + (validAppts.length * 15) > 780 - Number(bottomPadding)) {
      doc.addPage({ margin: 0 });
      y = 50;
    }
    doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
    y += 15;
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(10).text(`NEXT APPOINTMENT (${validAppts.length}): `, MARGIN, y);
    y += 18;
    validAppts.forEach((apptStr: string) => {
      doc.fillColor(COLORS.textMain).font("Helvetica-Bold").text(`• ${apptStr}`, MARGIN + 10, y);
      y += 15;
    });
    y += 5;
  }

  if (doc.bufferedPageRange().count === 1 && y > 780 - Number(bottomPadding)) {
    doc.addPage({ margin: 0 });
  }

  doc.end();
};

/**
 * GENERATE SPECIALIZED WORK DONE CLINICAL REPORT WITH PRESCRIPTIONS FOR MULTIPLE FILTERED RECORDS
 */
export const generateFilteredWorkDoneReportPDF = (data: any, stream: any) => {
  const { patient, clinic, records, prescriptions: customPrescriptions, topPadding = 0, bottomPadding = 0, reportType = "both" } = data;
  const safeRecords = Array.isArray(records) ? records : (records ? [records] : []);
  const doc = new PDFDocument({
    margin: 0,
    size: "A4",
    bufferPages: true
  });

  doc.pipe(stream);

  const COLORS = {
    brand: "#1e3a8a",
    textMain: "#000000",
    textMuted: "#4b5563",
    border: "#000000",
    white: "#ffffff",
    danger: "#dc2626"
  };

  const PAGE_WIDTH = 595.28;
  const MARGIN = 40;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  let y = Number(topPadding) > 0 ? Number(topPadding) : 40;

  // --- REPORT TITLE BAR ---
  y += 15; // Extra padding from top border

  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11);
  const titleDate = safeRecords.length > 0 ? moment(safeRecords[0].createdAt || Date.now()).format('DD/MM/YYYY') : moment().format('DD/MM/YYYY');
  const tObj2 = patient?.profile_details?.personalInfo?.title;
  const tVal2 = tObj2 ? (tObj2.label || tObj2) : "";
  const tStr2 = tVal2 && tVal2.trim() !== "" ? `${tVal2} ` : "";
  const nStr2 = patient?.name?.toUpperCase() || "N/A";
  doc.text(`Work Done on  ${titleDate}  For  ${tStr2}${nStr2}`, MARGIN, y);

  y += 18; // Extra padding between the two lines

  const pInfo = patient?.profile_details?.personalInfo || {};
  let ageStr = "";
  if (pInfo.dob) {
    const ageDiffMs = Date.now() - new Date(pInfo.dob).getTime();
    if (ageDiffMs > 0) {
      const ageDate = new Date(ageDiffMs);
      const age = Math.abs(ageDate.getUTCFullYear() - 1970);
      if (age > 0) ageStr = `${age}Y`;
    }
  }

  let sexStr = "";
  if (pInfo.gender === 1) sexStr = "Male";
  else if (pInfo.gender === 2) sexStr = "Female";
  else if (pInfo.gender === 3) sexStr = "Other";

  const addressObj = pInfo.addresses || {};
  const address = addressObj.residential || addressObj.office || addressObj.other || "";

  const metaArr = [];
  if (ageStr) metaArr.push(`${ageStr}`);
  if (sexStr) metaArr.push(`${sexStr}`);
  if (address) metaArr.push(`Address: ${address}`);

  if (metaArr.length > 0) {
    const metaText = metaArr.join("   |   ");
    doc.font("Helvetica").fontSize(9).fillColor(COLORS.textMuted);
    const textHeight = doc.heightOfString(metaText, { width: PAGE_WIDTH - 2 * MARGIN });
    doc.text(metaText, MARGIN, y, { width: PAGE_WIDTH - 2 * MARGIN });
    y += textHeight + 12; // Extra padding from bottom border
  } else {
    y += 10;
  }

  y += 25;

  const getPageBottomLimit = () => doc.bufferedPageRange().count === 1 ? 780 : 780 - Number(bottomPadding);

  if (reportType === "both" || reportType === "workdone_only") {
    // --- DOCTOR & PATIENT NOTES (Grouped by Doctor) ---
    const recordsByDoctor: { [key: string]: any[] } = {};
    safeRecords.forEach((record: any) => {
      let doctorName = (record.doctor as any)?.name || "N/A";
      let formattedDoc = doctorName.toLowerCase().startsWith("dr") ? doctorName : `Dr. ${doctorName}`;
      let examName = (record.examiningDoctor as any)?.name;
      if (examName) {
          formattedDoc += examName.toLowerCase().startsWith("dr") ? ` And ${examName}` : ` And Dr. ${examName}`;
      }
      if (!recordsByDoctor[formattedDoc]) {
        recordsByDoctor[formattedDoc] = [];
      }
      recordsByDoctor[formattedDoc].push(record);
    });

  Object.keys(recordsByDoctor).forEach((doctorName, docIndex) => {
    if (docIndex > 0) {
      doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 15;
    }

    if (y > getPageBottomLimit() - 40) {
      doc.addPage({ margin: 0 });
      y = 50;
    }

    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text(doctorName, MARGIN, y);
    y += 18;

    let lastDateStr = "";
    recordsByDoctor[doctorName].forEach((record: any, recIndex: number) => {
      // Add Date for this record
      const recordDate = moment(record.createdAt || Date.now()).format('DD/MM/YYYY');

      let noteText = record.workDoneNote || "";
      let toothDesc = "";
      if (record.tooth) {
        const toothId = String(record.tooth);
        let toothObj = adultTeeth.find((t: any) => t.id === toothId) || childTeeth.find((t: any) => t.id === toothId);
        if (toothObj) {
          toothDesc = `${toothId} ${toothObj.name.toUpperCase()}`;
        } else {
          toothDesc = `${record.tooth} ${record.side || ""} ${record.position || ""}`.trim().toUpperCase();
        }
      }

      const showDate = recordDate !== lastDateStr;

      // Estimate height needed for this record
      let recordHeight = (showDate ? 14 : 0) + 10; // Date height (if shown) + bottom padding
      if (noteText && toothDesc) recordHeight += doc.heightOfString(`${toothDesc}    ${noteText}`, { width: CONTENT_WIDTH });
      else if (noteText) recordHeight += doc.heightOfString(noteText, { width: CONTENT_WIDTH });
      else if (toothDesc) recordHeight += doc.heightOfString(toothDesc, { width: CONTENT_WIDTH });

      if (y + recordHeight > getPageBottomLimit()) {
        doc.addPage({ margin: 0 });
        y = 50;
        doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text(`${doctorName} (cont.)`, MARGIN, y);
        y += 18;
      }

      if (recIndex > 0) {
        y += 5; // Spacing between records of the same doctor
      }

      if (showDate) {
        doc.font("Helvetica-Bold").fontSize(9).fillColor(COLORS.textMuted).text(recordDate, MARGIN, y);
        y += 14;
        lastDateStr = recordDate;
      }

      doc.fillColor(COLORS.textMain); // Reset color to main text color for following fields

      // --- NOTE & TOOTH DETAILS ON SAME LINE ---
      if (noteText && toothDesc) {
        doc.font("Helvetica-Bold").fontSize(10).text(`${toothDesc}    `, MARGIN, y, { continued: true })
           .font("Helvetica-Oblique").text(noteText);
        y += doc.heightOfString(`${toothDesc}    ${noteText}`, { width: CONTENT_WIDTH }) + 10;
      } else if (noteText) {
        doc.font("Helvetica-Oblique").fontSize(10).text(noteText, MARGIN, y, { width: CONTENT_WIDTH });
        y += doc.heightOfString(noteText, { width: CONTENT_WIDTH }) + 10;
      } else if (toothDesc) {
        doc.font("Helvetica-Bold").fontSize(10).text(toothDesc, MARGIN, y, { width: CONTENT_WIDTH });
        y += doc.heightOfString(toothDesc, { width: CONTENT_WIDTH }) + 10;
      } else {
        y += 10;
      }
    });
  });
  }

  // --- PRESCRIPTION SECTION ---
  if ((reportType === "both" || reportType === "prescription_only") && customPrescriptions && customPrescriptions.length > 0) {
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text("Prescription:", MARGIN, y);
    y += 20;

    const prescriptionsToUse = customPrescriptions || [];
    prescriptionsToUse.forEach((p: any, index: number) => {

      console.log('the p are', p)
      // PRE-CALCULATE HEIGHT of the next item
      let itemHeight = 18 + 15 + 14 + 16 + 15; // Base height (Brand + Meta + Salt + Dose + Border/Gap)
      if (p.description) {
        itemHeight += 12 + doc.heightOfString(p.description, { width: CONTENT_WIDTH - 25 }) + 10;
      } else {
        itemHeight += 5;
      }

      // If this item will exceed the bottom limit, start a new page BEFORE printing it
      if (y + itemHeight > getPageBottomLimit()) {
        doc.addPage({ margin: 0 });
        y = 50;
        doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text("Prescription (cont.):", MARGIN, y);
        y += 25;
      }

      doc.font("Helvetica-Bold").fontSize(10).fillColor(COLORS.textMain).text(`${index + 1}.)`, MARGIN, y);

      // Brand Name and Type (Pushed right to avoid number overlap)
      doc.fillColor(COLORS.danger).font("Helvetica-Bold").text(`${p.form || ""} - ${p.brandName || ""}`, MARGIN + 25, y, { continued: true });

      // Dosage Summary (printed immediately after the Brand Name)
      const qtyText = `   ( ${p.details || "*__*"} ) ( ${p.doseNo || 0} ${p.form || "Tablet"} Total )${p.noOfDays ? ` ( ${p.noOfDays} Days )` : ""}`;
      doc.fillColor(COLORS.textMain).text(qtyText);
      y += 18;

      doc.font("Helvetica-Oblique").fontSize(9).fillColor(COLORS.textMuted);
      doc.text(`( ${p.category || "General"} )  -  ( ${p.companyName || "N/A"} )`, MARGIN + 25, y);
      y += 15;

      doc.font("Helvetica-Bold").fontSize(9).fillColor(COLORS.textMain);
      doc.text(`BASIC SALT: `, MARGIN + 25, y, { continued: true }).font("Helvetica").text(p.basicSalt || "N/A");
      y += 14;

      doc.font("Helvetica-Bold").text(`DOSE: `, MARGIN + 25, y, { continued: true }).font("Helvetica").text(`${p.dosage || "N/A"}${p.noOfDays ? ` (for ${p.noOfDays} Days)` : ""}`);
      y += 16;

      if (p.description) {
        doc.font("Helvetica-Bold").fontSize(9).text(`Instructions:`, MARGIN + 25, y);
        y += 12;
        doc.font("Helvetica").fontSize(9).text(p.description, MARGIN + 25, y, { width: CONTENT_WIDTH - 25 });
        y += doc.heightOfString(p.description, { width: CONTENT_WIDTH - 25 }) + 10;
      } else {
        y += 5;
      }

      doc.lineWidth(0.2).strokeColor("#dddddd").moveTo(MARGIN + 25, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 15;
    });

    // Remove manual empty space as requested
    y += 10;
  }

  const todayStr = moment().format('DD/MM/YYYY');
  const validAppts = data.nextAppointments ? data.nextAppointments.filter((a: string) => !a.startsWith(todayStr)) : [];

  if (validAppts.length > 0) {
    if (y + 40 + (validAppts.length * 15) > 780 - Number(bottomPadding)) {
      doc.addPage({ margin: 0 });
      y = 50;
    }
    doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
    y += 15;
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(10).text(`NEXT APPOINTMENT (${validAppts.length}): `, MARGIN, y);
    y += 18;
    validAppts.forEach((apptStr: string) => {
      doc.fillColor(COLORS.textMain).font("Helvetica-Bold").text(`• ${apptStr}`, MARGIN + 10, y);
      y += 15;
    });
    y += 5;
  }

  if (doc.bufferedPageRange().count === 1 && y > 780 - Number(bottomPadding)) {
    doc.addPage({ margin: 0 });
  }

  doc.end();
};

/**
 * GENERATE DAILY WORK DONE REPORT (BULK)
 * Lists all procedures for a specific day and adds a single prescription list.
 */
export const generateDailyWorkDoneReportPDF = (data: any, stream: any) => {
  const { records = [], patient, date: reportDateParam, prescriptions: customPrescriptions, topPadding = 150, bottomPadding = 50, reportType = "both" } = data;

  console.log(records)
  const doc = new PDFDocument({ margin: 0, size: "A4", bufferPages: true });
  doc.pipe(stream);

  const COLORS = {
    brand: "#1e3a8a",
    textMain: "#111827",
    textMuted: "#6b7280",
    border: "#e5e7eb",
  };

  const PAGE_WIDTH = 595.28;
  const MARGIN = 40;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  let y = Number(topPadding);

  // --- Header & Patient Details ---
  const title = reportType === "prescription"
    ? "Daily Prescription Report"
    : "Daily Treatment Summary";

  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(14).text(title, MARGIN, y);
  y += 22;

  const patientToUse = patient || (records.length > 0 ? records[0].patient : null);

  if (patientToUse) {
    const reportDate = reportDateParam ? moment(reportDateParam).format('DD/MM/YYYY') : (records.length > 0 ? moment(records[0].createdAt).format('DD/MM/YYYY') : moment().format('DD/MM/YYYY'));

    // Patient Info Row
    doc.font("Helvetica-Bold").fontSize(10).fillColor(COLORS.textMain).text("Patient:", MARGIN, y, { continued: true });
    const tObj3 = patientToUse?.title;
    const tVal3 = tObj3 ? (tObj3.label || tObj3) : "";
    const tStr3 = tVal3 && tVal3.trim() !== "" ? `${tVal3} ` : "";
    doc.font("Helvetica").text(` ${tStr3}${patientToUse?.name || "N/A"}`, { continued: true });
    doc.font("Helvetica-Bold").text("    Age/Sex:", { continued: true });
    doc.font("Helvetica").text(` ${calculateAge(patientToUse?.profile_details?.personalInfo?.dob) || "N/A"} / ${patientToUse?.profile_details?.personalInfo?.gender ? patientToUse?.profile_details?.personalInfo?.gender === 1 ? "Male" : "Female" : "N/A"}`, { continued: true });
    doc.font("Helvetica-Bold").text("    Date:", { continued: true });
    doc.font("Helvetica").text(` ${reportDate}`);
    y += 15;

    // Address Row
    if (patientToUse?.profile_details?.personalInfo?.address) {
      doc.font("Helvetica-Bold").fontSize(10).text("Address: ", MARGIN, y, { continued: true });
      doc.font("Helvetica").text(patientToUse.profile_details?.personalInfo?.address, { width: CONTENT_WIDTH - 50 });
      y += doc.heightOfString(patientToUse.profile_details.personalInfo?.address, { width: CONTENT_WIDTH - 50 }) + 10;
    } else {
      y += 10;
    }

    y += 15;
  }

  // --- Procedures List ---
  if (reportType !== "prescription" && records.length > 0) {
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text("Procedures Performed:", MARGIN, y);
    y += 20;

  records.forEach((record: any, index: number) => {
    // Check height for procedure entry
    let procHeight = 50;
    if (record.workDoneNote) procHeight += 20;

    if (y + procHeight > (780 - Number(bottomPadding))) {
      doc.addPage({ margin: 0 });
      y = 50;
      doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text("Procedures Performed (cont.):", MARGIN, y);
      y += 25;
    }

    // Procedure Title
    doc.font("Helvetica-Bold").fontSize(10).fillColor(COLORS.textMain).text(`${index + 1}. ${record.treatment?.treatmentPlan || record.workDoneNote || "General Procedure"}`, MARGIN + 10, y);
    y += 15;

    // Doctor & Tooth Info
    doc.font("Helvetica-Bold").fontSize(9).fillColor(COLORS.textMuted);
    const docName = record.doctor?.name || "N/A";
    const formattedDoc = docName.toLowerCase().startsWith("dr") ? docName : `Dr. ${docName}`;
    const examName = record.examiningDoctor?.name;
    const formattedExam = examName ? (examName.toLowerCase().startsWith("dr") ? ` And ${examName}` : ` And Dr. ${examName}`) : "";
    doc.text(`Doctor: `, MARGIN + 25, y, { continued: true }).font("Helvetica").text(`${formattedDoc}${formattedExam}`, { continued: true });
    doc.font("Helvetica-Bold").text(`    Tooth: `, { continued: true }).font("Helvetica").text(record.tooth || "N/A");
    y += 15;

    if (record.workDoneNote) {
      doc.font("Helvetica-Oblique").fontSize(9).fillColor(COLORS.textMuted).text(`Note: ${record.workDoneNote}`, MARGIN + 25, y, { width: CONTENT_WIDTH - 25 });
      y += doc.heightOfString(record.workDoneNote, { width: CONTENT_WIDTH - 25 }) + 10;
    } else {
      y += 5;
    }

    doc.lineWidth(0.2).strokeColor("#dddddd").moveTo(MARGIN + 10, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
    y += 15;
  });

  y += 15;
  }

  // --- Prescription Section ---
  if (reportType !== "procedures" && customPrescriptions && customPrescriptions.length > 0) {
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text("Combined Prescription:", MARGIN, y);
    y += 20;

    customPrescriptions.forEach((p: any, index: number) => {
      let itemHeight = 18 + 15 + 14 + 16 + 15;
      if (p.description) itemHeight += 12 + doc.heightOfString(p.description, { width: CONTENT_WIDTH - 25 }) + 10;
      else itemHeight += 5;

      if (y + itemHeight > (780 - Number(bottomPadding))) {
        doc.addPage({ margin: 0 });
        y = 50;
        doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(11).text("Combined Prescription (cont.):", MARGIN, y);
        y += 25;
      }

      doc.font("Helvetica-Bold").fontSize(10).fillColor(COLORS.textMain).text(`${index + 1}.)`, MARGIN, y);
      doc.fillColor(COLORS.textMain).font("Helvetica-Bold").text(`${p.type || ""} ${p.brandName || ""}`, MARGIN + 25, y, { continued: true });

      const qtyText = `   ( ${p.details || "*__*"} ) ( ${p.doseNo || 0} ${p.form || "Tablet"} Total )${p.noOfDays ? ` ( ${p.noOfDays} Days )` : ""}`;
      doc.fillColor(COLORS.textMain).text(qtyText);
      y += 18;

      doc.font("Helvetica-Oblique").fontSize(9).fillColor(COLORS.textMuted);
      doc.text(`( ${p.category || "General"} )  -  ( ${p.companyName || "N/A"} )`, MARGIN + 25, y);
      y += 15;

      doc.font("Helvetica-Bold").fontSize(9).fillColor(COLORS.textMain);
      doc.text(`BASIC SALT: `, MARGIN + 25, y, { continued: true }).font("Helvetica").text(p.basicSalt || "N/A");
      y += 14;

      doc.font("Helvetica-Bold").text(`DOSE: `, MARGIN + 25, y, { continued: true }).font("Helvetica").text(`${p.dosage || "N/A"}${p.noOfDays ? ` (for ${p.noOfDays} Days)` : ""}`);
      y += 16;

      if (p.description) {
        doc.font("Helvetica-Bold").fontSize(9).text(`Instructions:`, MARGIN + 25, y);
        y += 12;
        doc.font("Helvetica").fontSize(9).text(p.description, MARGIN + 25, y, { width: CONTENT_WIDTH - 25 });
        y += doc.heightOfString(p.description, { width: CONTENT_WIDTH - 25 }) + 10;
      } else {
        y += 5;
      }

      doc.lineWidth(0.2).strokeColor("#dddddd").moveTo(MARGIN + 25, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
      y += 15;
    });
  }

  // Remove manual empty space as requested
  y += 10;

  const todayStr = moment().format('DD/MM/YYYY');
  const validAppts = data.nextAppointments ? data.nextAppointments.filter((a: string) => !a.startsWith(todayStr)) : [];

  if (validAppts.length > 0) {
    if (y + 40 + (validAppts.length * 15) > 780 - Number(bottomPadding)) {
      doc.addPage({ margin: 0 });
      y = 50;
    }
    doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
    y += 15;
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(10).text(`NEXT APPOINTMENT (${validAppts.length}): `, MARGIN, y);
    y += 18;
    validAppts.forEach((apptStr: string) => {
      doc.fillColor(COLORS.textMain).font("Helvetica-Bold").text(`• ${apptStr}`, MARGIN + 10, y);
      y += 15;
    });
    y += 5;
  }

  if (doc.bufferedPageRange().count === 1 && y > 780 - Number(bottomPadding)) {
    doc.addPage({ margin: 0 });
  }

  doc.end();
};

/**
 * GENERATE WORK DONE TABLE PDF
 */
export const generateTableDataPDF = (data: any, stream: any) => {
  const { patient, clinic, records } = data;
  const doc = new PDFDocument({
    margin: 0,
    size: "A4",
    bufferPages: true
  });

  doc.pipe(stream);

  // --- STYLE TOKENS ---
  const COLORS = {
    brand: "#1e3a8a",
    brandLight: "#3b82f6",
    textMain: "#111827",
    textMuted: "#4b5563",
    bgLight: "#f8fafc",
    zebra: "#f1f5f9",
    success: "#059669",
    danger: "#dc2626",
    border: "#e2e8f0",
    white: "#ffffff"
  };

  // --- DIMENSIONS ---
  const PAGE_WIDTH = 595.28;
  const MARGIN = 20;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  // --- COMPACT HEADER ---
  const headerHeight = 110;

  // Clinic Info (Left Side) - Using company_name from schema
  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(20)
    .text(clinic?.company_name?.toUpperCase() || "DENTAL CLINIC", MARGIN, 25)
    .fontSize(8.5)
    .font("Helvetica")
    .opacity(0.8)
    .text(`${clinic?.addressInfo?.[0]?.address || ""} ${clinic?.addressInfo?.[0]?.city ? '| ' + clinic?.addressInfo?.[0]?.city : ""}`, MARGIN, 52);

  // Statement & Patient Info (Right Side)
  const rightAlignX = PAGE_WIDTH - MARGIN - 250;
  const pInfo = patient?.profile_details?.personalInfo || {};
  let ageStr = calculateAge(pInfo.dob);
  if (ageStr) ageStr = `${ageStr}Y`;

  let sexStr = "";
  if (pInfo.gender === 1) sexStr = "Male";
  else if (pInfo.gender === 2) sexStr = "Female";
  else if (pInfo.gender === 3) sexStr = "Other";

  const addressObj = pInfo.addresses || {};
  const patientAddress = addressObj.residential || addressObj.office || addressObj.other || "";

  const metaArr = [];
  if (ageStr) metaArr.push(ageStr);
  if (sexStr) metaArr.push(sexStr);

  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("WORK DONE REPORT", rightAlignX, 25, { align: "right", width: 250 })
    .opacity(0.8)
    .fontSize(10)
    .text(((patient?.title ? patient.title + " " : "") + (patient?.name || "N/A")).toUpperCase(), rightAlignX, 48, { align: "right", width: 250 })
    .fontSize(8.5)
    .font("Helvetica")
    .text(metaArr.join(" | "), rightAlignX, 60, { align: "right", width: 250 })
    .text(patientAddress, rightAlignX, 72, { align: "right", width: 250, lineBreak: false, ellipsis: true })
    .text(`Generated On: ${moment().format('DD/MM/YYYY')}`, rightAlignX, 96, { align: "right", width: 250 });

  // --- PREMIUM TABLE SECTION ---
  const tableTop = 135;
  const rowH = 28;
  const headerH = 26;

  doc.save();
  doc.lineWidth(1).strokeColor(COLORS.textMain).roundedRect(MARGIN, tableTop, CONTENT_WIDTH, headerH, 6).stroke();

  // Rebalanced Column Widths
  const colX = {
    sit: MARGIN + 5,
    date: MARGIN + 45,
    tooth: MARGIN + 95,
    treatment: MARGIN + 132,
    doctor: MARGIN + 288,
    fees: MARGIN + 364,
    discount: MARGIN + 414,
    paid: MARGIN + 466,
    status: MARGIN + 512
  };

  doc
    .fillColor(COLORS.textMain)
    .fontSize(9.5)
    .font("Helvetica-Bold")
    .text("SITTING", colX.sit, tableTop + 9)
    .text("DATE", colX.date, tableTop + 9)
    .text("TOOTH", colX.tooth, tableTop + 9)
    .text("TREATMENT / PROCEDURE", colX.treatment, tableTop + 9)
    .text("DOCTOR", colX.doctor, tableTop + 9)
    .text("FEES", colX.fees, tableTop + 9, { width: 46, align: "right" })
    .text("DISCOUNT", colX.discount, tableTop + 9, { width: 48, align: "right" })
    .text("PAID", colX.paid, tableTop + 9, { width: 42, align: "right" })
    .text("STATUS", colX.status, tableTop + 9, { width: 43, align: "center" });
  doc.restore();

  let y = tableTop + headerH;
  let rowCount = 0;

  records.forEach((record: any) => {
    const sitStr = record.sittingNo ? String(record.sittingNo) : "-";
    const date = moment(record.createdAt).format('DD/MM/YYYY');
    const treatment = (record.treatment as any)?.treatmentName || record.workDoneNote || record.treatmentCode || "General Procedure";
    const toothStr = record.tooth || "N/A";
    const doctor = (record.doctor as any)?.name || "N/A";
    const actualFee = record.amount || 0;
    const discount = record.discount || 0;
    const paid = record.receivedAmount || 0;
    const bill = actualFee - discount;
    const isSettled = paid >= bill;

    // Calculate dynamic height
    doc.font("Helvetica").fontSize(9.5);
    let maxH = 12;
    maxH = Math.max(maxH, doc.heightOfString(toothStr, { width: 32 }));
    maxH = Math.max(maxH, doc.heightOfString(treatment, { width: 150 }));
    maxH = Math.max(maxH, doc.heightOfString(doctor, { width: 72 }));
    const currentDynamicRowH = Math.max(28, maxH + 16);

    // Zebra Striping
    if (rowCount % 2 !== 0) {
      doc.fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, currentDynamicRowH).fill();
    }

    // Bottom Border
    doc.lineWidth(0.2).strokeColor(COLORS.border).moveTo(MARGIN, y + currentDynamicRowH).lineTo(MARGIN + CONTENT_WIDTH, y + currentDynamicRowH).stroke();

    // Data Row
    doc
      .fillColor(COLORS.textMain)
      .fontSize(9.5)
      .font("Helvetica-Bold")
      .text(sitStr, colX.sit, y + 9)
      .text(date, colX.date, y + 9)
      .font("Helvetica")
      .text(toothStr, colX.tooth, y + 9, { width: 32 })
      .text(treatment, colX.treatment, y + 9, { width: 150 })
      .fillColor(COLORS.textMuted)
      .text(doctor, colX.doctor, y + 9, { width: 72 })
      .fillColor(COLORS.textMain)
      .font("Helvetica-Bold")
      .text(actualFee.toLocaleString(), colX.fees, y + 9, { width: 46, align: "right" })
      .text(discount > 0 ? discount.toLocaleString() : "0", colX.discount, y + 9, { width: 48, align: "right" })
      .text(paid.toLocaleString(), colX.paid, y + 9, { width: 42, align: "right" });

    // Status Badge
    const badgeW = 40;
    const badgeH = 13;
    const badgeX = colX.status + (43 - badgeW) / 2;
    const badgeY = y + (currentDynamicRowH - badgeH) / 2;

    doc.save();
    doc.fillColor(isSettled ? COLORS.success : COLORS.danger).roundedRect(badgeX, badgeY, badgeW, badgeH, 3).fill();
    doc.fillColor(COLORS.white).fontSize(6).font("Helvetica-Bold").text(isSettled ? "SETTLED" : "DUE", badgeX, badgeY + 4, { width: badgeW, align: "center" });
    doc.restore();

    y += currentDynamicRowH;
    rowCount++;

    // New Page Logic
    if (y > 770 && rowCount < records.length) {
      doc.addPage({ margin: 0 });
      y = 40;
      doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, y, CONTENT_WIDTH, 20, 4).stroke();
      doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold").text("CONTINUED...", colX.date, y + 6);
      y += 24;
    }
  });

  // --- FOOTER ---
  const footerY = 795;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, footerY).lineTo(MARGIN + CONTENT_WIDTH, footerY).stroke();

  doc
    .fillColor(COLORS.textMuted)
    .fontSize(8.5)
    .font("Helvetica")
    .text(`Generated by ${clinic?.company_name || "Clinic System"}`, MARGIN, footerY + 10, { align: "left", lineBreak: false })
    .text(`Page Count: ${doc.bufferedPageRange().count}`, PAGE_WIDTH - MARGIN - 100, footerY + 10, { align: "right", width: 100, lineBreak: false });

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fillColor(COLORS.textMuted).fontSize(8.5).text(`Page ${i + 1} of ${pages.count}`, 0, 815, { align: "center", width: PAGE_WIDTH, lineBreak: false });
  }

  doc.end();
};

/**
 * GENERATE GLOBAL WORK DONE TABLE PDF
 */
export const generateGlobalTableDataPDF = (data: any, stream: any) => {
  const { clinic, records } = data;
  const doc = new PDFDocument({
    margin: 0,
    size: "A4",
    bufferPages: true
  });

  doc.pipe(stream);

  // --- STYLE TOKENS ---
  const COLORS = {
    brand: "#1e3a8a",
    brandLight: "#3b82f6",
    textMain: "#111827",
    textMuted: "#4b5563",
    bgLight: "#f8fafc",
    zebra: "#f1f5f9",
    success: "#059669",
    danger: "#dc2626",
    border: "#e2e8f0",
    white: "#ffffff"
  };

  // --- DIMENSIONS ---
  const PAGE_WIDTH = 595.28;
  const MARGIN = 20;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  // --- COMPACT HEADER ---
  const headerHeight = 110;

  // Clinic Info (Left Side)
  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(20)
    .text(clinic?.company_name?.toUpperCase() || "DENTAL CLINIC", MARGIN, 25)
    .fontSize(8.5)
    .font("Helvetica")
    .opacity(0.8)
    .text(`${clinic?.addressInfo?.[0]?.address || ""} ${clinic?.addressInfo?.[0]?.city ? '| ' + clinic?.addressInfo?.[0]?.city : ""}`, MARGIN, 52);

  // Statement & Patient Info (Right Side)
  const rightAlignX = PAGE_WIDTH - MARGIN - 250;

  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("GLOBAL WORK DONE REPORT", rightAlignX, 25, { align: "right", width: 250 })
    .opacity(0.8)
    .fontSize(10)
    .text("ALL PATIENTS", rightAlignX, 48, { align: "right", width: 250 })
    .fontSize(8.5)
    .font("Helvetica")
    .text(`Generated On: ${moment().format('DD/MM/YYYY')}`, rightAlignX, 96, { align: "right", width: 250 });

  // --- PREMIUM TABLE SECTION ---
  const tableTop = 135;
  const rowH = 28;
  const headerH = 26;

  doc.save();
  doc.lineWidth(1).strokeColor(COLORS.textMain).roundedRect(MARGIN, tableTop, CONTENT_WIDTH, headerH, 6).stroke();

  // Rebalanced Column Widths for Global
  const colX = {
    date: MARGIN + 5,
    patient: MARGIN + 55,
    tooth: MARGIN + 145,
    treatment: MARGIN + 185,
    doctor: MARGIN + 315,
    fees: MARGIN + 395,
    paid: MARGIN + 445,
    status: MARGIN + 500
  };

  doc
    .fillColor(COLORS.textMain)
    .fontSize(9.5)
    .font("Helvetica-Bold")
    .text("DATE", colX.date, tableTop + 9)
    .text("PATIENT", colX.patient, tableTop + 9)
    .text("TOOTH", colX.tooth, tableTop + 9)
    .text("TREATMENT", colX.treatment, tableTop + 9)
    .text("DOCTOR", colX.doctor, tableTop + 9)
    .text("FEES", colX.fees, tableTop + 9, { width: 50, align: "right" })
    .text("PAID", colX.paid, tableTop + 9, { width: 50, align: "right" })
    .text("STATUS", colX.status, tableTop + 9, { width: 45, align: "center" });
  doc.restore();

  let y = tableTop + headerH;
  let rowCount = 0;

  records.forEach((record: any) => {
    const date = moment(record.createdAt).format('DD/MM/YYYY');
    const patientName = (record.patient as any)?.name || "N/A";
    const treatment = (record.treatment as any)?.treatmentName || record.workDoneNote || record.treatmentCode || "General Procedure";
    const toothStr = record.tooth || "N/A";
    const doctor = (record.doctor as any)?.name || "N/A";
    const bill = record.amount - (record.discount || 0);
    const paid = record.receivedAmount || 0;
    const clinicalStatus = (record.status || "complete").toLowerCase();

    // Calculate dynamic height
    doc.font("Helvetica").fontSize(9.5);
    let maxH = 12;
    doc.font("Helvetica-Bold");
    maxH = Math.max(maxH, doc.heightOfString(patientName, { width: 85 }));
    doc.font("Helvetica");
    maxH = Math.max(maxH, doc.heightOfString(toothStr, { width: 35 }));
    maxH = Math.max(maxH, doc.heightOfString(treatment, { width: 125 }));
    maxH = Math.max(maxH, doc.heightOfString(doctor, { width: 75 }));
    const currentDynamicRowH = Math.max(28, maxH + 16);

    // Zebra Striping
    if (rowCount % 2 !== 0) {
      doc.fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, currentDynamicRowH).fill();
    }

    // Bottom Border
    doc.lineWidth(0.2).strokeColor(COLORS.border).moveTo(MARGIN, y + currentDynamicRowH).lineTo(MARGIN + CONTENT_WIDTH, y + currentDynamicRowH).stroke();

    // Data Row
    doc
      .fillColor(COLORS.textMain)
      .fontSize(9.5)
      .font("Helvetica-Bold")
      .text(date, colX.date, y + 9)
      .text(patientName, colX.patient, y + 9, { width: 85 })
      .font("Helvetica")
      .text(toothStr, colX.tooth, y + 9, { width: 35 })
      .text(treatment, colX.treatment, y + 9, { width: 125 })
      .fillColor(COLORS.textMuted)
      .text(doctor, colX.doctor, y + 9, { width: 75 })
      .fillColor(COLORS.textMain)
      .font("Helvetica-Bold")
      .text(bill.toLocaleString(), colX.fees, y + 9, { width: 50, align: "right" })
      .text(paid.toLocaleString(), colX.paid, y + 9, { width: 50, align: "right" });

    // Status Badge
    const badgeW = 45;
    const badgeH = 13;
    const badgeX = colX.status + (45 - badgeW) / 2;
    const badgeY = y + (currentDynamicRowH - badgeH) / 2;

    let statusColor = COLORS.success;
    if (clinicalStatus === "pending") statusColor = "#f59e0b"; // amber for pending
    if (clinicalStatus === "incomplete") statusColor = COLORS.danger;

    doc.save();
    doc.fillColor(statusColor).roundedRect(badgeX, badgeY, badgeW, badgeH, 3).fill();
    doc.fillColor(COLORS.white).fontSize(6).font("Helvetica-Bold").text(clinicalStatus.toUpperCase(), badgeX, badgeY + 4, { width: badgeW, align: "center" });
    doc.restore();

    y += currentDynamicRowH;
    rowCount++;

    // New Page Logic
    if (y > 770 && rowCount < records.length) {
      doc.addPage({ margin: 0 });
      y = 40;
      doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, y, CONTENT_WIDTH, 20, 4).stroke();
      doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold").text("CONTINUED...", colX.date, y + 6);
      y += 24;
    }
  });

  // --- FOOTER ---
  const footerY = 795;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, footerY).lineTo(MARGIN + CONTENT_WIDTH, footerY).stroke();

  doc
    .fillColor(COLORS.textMuted)
    .fontSize(8.5)
    .font("Helvetica")
    .text(`Generated by ${clinic?.company_name || "Clinic System"}`, MARGIN, footerY + 10, { align: "left", lineBreak: false })
    .text(`Page Count: ${doc.bufferedPageRange().count}`, PAGE_WIDTH - MARGIN - 100, footerY + 10, { align: "right", width: 100, lineBreak: false });

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fillColor(COLORS.textMuted).fontSize(8.5).text(`Page ${i + 1} of ${pages.count}`, 0, 815, { align: "center", width: PAGE_WIDTH, lineBreak: false });
  }

  doc.end();
};

/**
 * GENERATE TREATMENT TABLE PDF
 */
export const generateTreatmentTableDataPDF = (data: any, stream: any) => {
  const { patient, clinic, records } = data;
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    bufferPages: true,
  });

  doc.pipe(stream);

  const PAGE_WIDTH = 595.28;
  const PAGE_HEIGHT = 841.89;
  const MARGIN = 40;
  const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

  // --- BRANDING & COLORS ---
  const COLORS = {
    brand: "#7E22CE",
    brandLight: "#F3E8FF",
    textMain: "#1E293B",
    textMuted: "#64748B",
    border: "#E2E8F0",
    zebra: "#F8FAFC",
    success: "#10B981",
    warning: "#F59E0B",
    danger: "#EF4444",
    white: "#FFFFFF"
  };

  // --- HEADER SECTION ---
  // Moved line down to 180 to make room for physical stamp in the center
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(MARGIN, 180).lineTo(PAGE_WIDTH - MARGIN, 180).stroke();

  // Clinic Info (Left Side)
  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(22)
    .text(clinic?.company_name?.toUpperCase() || "DENTAL CLINIC", MARGIN, 25);

  // Statement & Patient Info (Right Side)
  const pInfo = patient?.profile_details?.personalInfo || {};
  let ageStr = calculateAge(pInfo.dob);
  if (ageStr) ageStr = `${ageStr}Y`;

  let sexStr = "";
  if (pInfo.gender === 1) sexStr = "Male";
  else if (pInfo.gender === 2) sexStr = "Female";
  else if (pInfo.gender === 3) sexStr = "Other";

  const addressObj = pInfo.addresses || {};
  const patientAddress = addressObj.residential || addressObj.office || addressObj.other || "";

  const metaArr = [];
  if (ageStr) metaArr.push(ageStr);
  if (sexStr) metaArr.push(sexStr);

  const rightAlignX = PAGE_WIDTH - MARGIN - 250;
  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("TREATMENT REPORT", rightAlignX, 25, { align: "right", width: 250 })
    .fillColor(COLORS.textMain)
    .fontSize(10)
    .text(patient?.name?.toUpperCase() || "N/A", rightAlignX, 48, { align: "right", width: 250 });

  let currentY = 60;
  doc.fillColor(COLORS.textMuted).fontSize(8.5).font("Helvetica");

  const metaStr = metaArr.join(" | ");
  if (metaStr) {
    doc.text(metaStr, rightAlignX, currentY, { align: "right", width: 250 });
    currentY += 12;
  }

  if (patientAddress) {
    doc.text(patientAddress, rightAlignX, currentY, { align: "right", width: 250, lineBreak: false, ellipsis: true });
    currentY += 12;
  }

  doc.text(`Generated On: ${moment().format('DD/MM/YYYY')}`, rightAlignX, currentY, { align: "right", width: 250 });

  // --- PREMIUM TABLE SECTION ---
  // Moved tableTop down to 190 to make room for physical stamp
  const tableTop = 190;
  const rowH = 28;
  const headerH = 26;

  doc.save();
  doc.fillColor("#F1F5F9").roundedRect(MARGIN, tableTop, CONTENT_WIDTH, headerH, 6).fill();

  const colX = {
    sit: MARGIN + 5,
    date: MARGIN + 45,
    tooth: MARGIN + 95,
    notes: MARGIN + 135,
    estimate: MARGIN + 315,
    doctor: MARGIN + 395,
    status: MARGIN + 470
  };

  doc
    .fillColor(COLORS.textMain)
    .fontSize(9.5)
    .font("Helvetica-Bold")
    .text("SITTING", colX.sit, tableTop + 9)
    .text("DATE", colX.date, tableTop + 9)
    .text("TOOTH", colX.tooth, tableTop + 9)
    .text("NOTES", colX.notes, tableTop + 9)
    .text("ESTIMATE", colX.estimate, tableTop + 9)
    .text("DOCTOR", colX.doctor, tableTop + 9)
    .text("STATUS", colX.status, tableTop + 9, { width: 45, align: "center" });
  doc.restore();

  let y = tableTop + headerH;
  let rowCount = 0;

  records.forEach((record: any) => {
    const sitStr = record.sittingNo ? String(record.sittingNo) : "-";
    const date = record.treatmentDate ? moment(record.treatmentDate).format('DD/MM/YYYY') : moment(record.createdAt).format('DD/MM/YYYY');
    const notesStr = record.notes || "N/A";
    let estimateStr = "N/A";
    if (record.estimateMin || record.estimateMax) {
      estimateStr = `Rs. ${record.estimateMin || 0} - Rs. ${record.estimateMax || 0}`;
    }
    const toothStr = record.tooth || "N/A";
    const doctor = (record.doctor as any)?.name || "N/A";
    const status = record.status || "N/A";

    doc.font("Helvetica").fontSize(9.5);
    const notesHeight = doc.heightOfString(notesStr, { width: 175 });
    const estimateHeight = doc.heightOfString(estimateStr, { width: 75 });
    const currentRowH = Math.max(rowH, notesHeight + 16, estimateHeight + 16);

    // New Page Logic
    if (y + currentRowH > 770 && rowCount > 0) {
      doc.addPage({ margin: 0 });
      y = 40;
      doc.fillColor("#F1F5F9").roundedRect(MARGIN, y, CONTENT_WIDTH, 20, 4).fill();
      doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold").text("CONTINUED...", colX.date, y + 6);
      y += 24;
    }

    // Zebra Striping
    if (rowCount % 2 !== 0) {
      doc.fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, currentRowH).fill();
    }

    // Bottom Border
    doc.lineWidth(0.2).strokeColor(COLORS.border).moveTo(MARGIN, y + currentRowH).lineTo(MARGIN + CONTENT_WIDTH, y + currentRowH).stroke();

    let statusColor = COLORS.warning;
    if (status.toLowerCase() === 'complete') statusColor = COLORS.success;
    if (status.toLowerCase() === 'incomplete') statusColor = COLORS.danger;

    // Data Row
    doc
      .fillColor(COLORS.textMain)
      .fontSize(9.5)
      .font("Helvetica-Bold")
      .text(sitStr, colX.sit, y + 9)
      .text(date, colX.date, y + 9)
      .font("Helvetica")
      .text(toothStr, colX.tooth, y + 9, { width: 35, height: currentRowH - 10, ellipsis: true })
      .text(notesStr, colX.notes, y + 9, { width: 175, lineBreak: true })
      .text(estimateStr, colX.estimate, y + 9, { width: 75, lineBreak: true })
      .fillColor(COLORS.textMuted)
      .text(doctor, colX.doctor, y + 9, { width: 70, height: currentRowH - 10, ellipsis: true });

    // Status Badge
    const badgeW = 45;
    const badgeH = 13;
    const badgeX = colX.status + (45 - badgeW) / 2;
    const badgeY = y + 7.5;

    doc.save();
    doc.fillColor(statusColor).roundedRect(badgeX, badgeY, badgeW, badgeH, 3).fill();
    doc.fillColor(COLORS.white).fontSize(6).font("Helvetica-Bold").text(status.toUpperCase(), badgeX, badgeY + 4, { width: badgeW, align: "center" });
    doc.restore();

    y += currentRowH;
    rowCount++;
  });

  // --- FOOTER ---
  const footerY = 795;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, footerY).lineTo(MARGIN + CONTENT_WIDTH, footerY).stroke();

  doc
    .fillColor(COLORS.textMuted)
    .fontSize(8.5)
    .font("Helvetica")
    .text(`Generated by ${clinic?.company_name || "Clinic System"}`, MARGIN, footerY + 10, { align: "left", lineBreak: false })
    .text(`Page Count: ${doc.bufferedPageRange().count}`, PAGE_WIDTH - MARGIN - 100, footerY + 10, { align: "right", width: 100, lineBreak: false });

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    // Removed purple top/bottom bars for a cleaner print
  }

  doc.end();
};



export const generateGlobalAccountabilityPDF = (data: any, stream: any, selectedColumns?: string[], fromDate?: string, toDate?: string) => {
  const PDFDocument = require("pdfkit");
  const { summary, records } = data;
  const doc = new PDFDocument({
    margin: 0,
    size: "A4",
    layout: "landscape",
    bufferPages: true
  });

  doc.pipe(stream);

  // --- STYLE TOKENS ---
  const COLORS = {
    brand: "#1e3a8a",
    brandLight: "#3b82f6",
    textMain: "#111827",
    textMuted: "#4b5563",
    bgLight: "#f8fafc",
    zebra: "#f1f5f9",
    success: "#059669",
    danger: "#dc2626",
    border: "#e2e8f0",
    white: "#ffffff"
  };

  // --- DIMENSIONS ---
  const PAGE_WIDTH = 841.89;
  const PAGE_HEIGHT = 595.28;
  const MARGIN = 20;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  // --- COMPACT HEADER ---
  const headerHeight = 85;

  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(20)
    .text("Account Report", MARGIN, 25);

  const rightAlignX = PAGE_WIDTH - MARGIN - 250;

  // Deduplicate records by _id so split rows don't double-count
  const uniqueRecordsMap = new Map<string, any>();
  records.forEach((r: any) => {
    if (!uniqueRecordsMap.has(String(r._id))) {
      uniqueRecordsMap.set(String(r._id), r);
    }
  });
  const uniqueRecords = Array.from(uniqueRecordsMap.values());
  const pdfTotalBilled = uniqueRecords.reduce((sum: number, r: any) => sum + Math.max(0, (r.amount || 0) - (r.discount || 0)), 0);
  const pdfTotalReceived = summary.totalPhysicalCollected || summary.totalPaid || 0; // Period received = sum of TXN payments + wallet additions in the date range
  const pdfTotalDue = uniqueRecords.reduce((sum: number, r: any) => sum + Math.max(0, r.balanceDue || 0), 0);

  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("SUMMARY", rightAlignX, 25, { align: "right", width: 250 })
    .fillColor(COLORS.textMuted)
    .opacity(1)
    .fontSize(10)
    .text(`Total Amt Rec.: Rs. ${pdfTotalReceived}`, rightAlignX, 45, { align: "right", width: 250 })
    .text(`Generated On: ${moment().format('DD/MM/YYYY')}`, rightAlignX, 57, { align: "right", width: 250 });

  // --- DYNAMIC COLUMNS SETUP ---
  const allColumns = [
    { key: "date", label: "Bill Date", width: 45 },
    { key: "receiptNumber", label: "RECEIPT", width: 40 },
    { key: "patient", label: "PATIENT", width: 60 },
    { key: "tooth", label: "TOOTH", width: 30 },
    { key: "treatmentCode", label: "CODE", width: 60 },
    { key: "treatment", label: "TREATMENT", width: 60 },
    { key: "doctor", label: "DOCTOR", width: 55 },
    { key: "fees", label: "FEES", width: 35 },
    { key: "discount", label: "DISC", width: 30 },
    { key: "paid", label: "PAID", width: 35 },
    { key: "lastPaid", label: "Pay Date", width: 45 },
    { key: "due", label: "DUE", width: 30 },
    { key: "walletBalance", label: "WALLET", width: 40 },
    { key: "paymentMode", label: "MODE", width: 50 },
    { key: "status", label: "STATUS", width: 40 }
  ];

  const columnsToRender = selectedColumns && selectedColumns.length > 0
    ? allColumns.filter(c => selectedColumns.includes(c.key))
    : allColumns;

  const colX: Record<string, number> = {};
  const colW: Record<string, number> = {};
  let currentX = MARGIN + 5;

  const totalDefaultWidth = columnsToRender.reduce((sum, c) => sum + c.width, 0);
  const extraSpace = Math.max(0, CONTENT_WIDTH - 10 - totalDefaultWidth);

  const expandBy = columnsToRender.length > 0 ? extraSpace / columnsToRender.length : 0;

  columnsToRender.forEach(c => {
    colX[c.key] = currentX;
    colW[c.key] = c.width + expandBy;
    currentX += colW[c.key];
  });

  // --- PREMIUM TABLE SECTION ---
  const tableTop = 110;
  const rowH = 28;
  const headerH = 26;

  doc.save();
  doc.fillColor(COLORS.zebra).roundedRect(MARGIN, tableTop, CONTENT_WIDTH, headerH, 4).fill();
  doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, tableTop, CONTENT_WIDTH, headerH, 4).stroke();

  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(6);
  columnsToRender.forEach(c => {
    doc.text(c.label, colX[c.key], tableTop + 9);
  });
  doc.restore();

  let y = tableTop + headerH + 5;
  let rowCount = 0;

  let sumFees = 0;
  let sumDisc = 0;
  let sumPaid = 0;
  let sumDue = 0;
  let sumWallet = 0;

  const drawHeaders = (currentY: number) => {
    doc.save();
    doc.fillColor(COLORS.zebra).roundedRect(MARGIN, currentY, CONTENT_WIDTH, headerH, 4).fill();
    doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, currentY, CONTENT_WIDTH, headerH, 4).stroke();
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(6);
    columnsToRender.forEach(c => {
      doc.text(c.label, colX[c.key], currentY + 9);
    });
    doc.restore();
  };

  records.forEach((row: any) => {
    const patientName = row.patientInfo?.name || "Unknown";
    const docName = row.doctorInfo?.name || "Unknown";
    const treatName = row.treatmentInfo?.name || row.workDoneNote || "-";
    const treatCode = row.treatmentCode || "-";
    const balDue = row.balanceDue || 0;
    const statusText = balDue < 0 ? "Advance" : balDue === 0 ? "Settled" : "Due";
    const statusColor = balDue < 0 ? "#7e22ce" : balDue === 0 ? COLORS.success : COLORS.danger;

    // Calculate dynamic row height based on text wrapping
    doc.font("Helvetica").fontSize(8.5);
    let maxH = 12; // Minimum approx 1 line
    if (colX.patient) {
      doc.font("Helvetica-Bold");
      maxH = Math.max(maxH, doc.heightOfString(patientName, { width: colW.patient - 5 }));
      doc.font("Helvetica");
    }
    if (colX.treatmentCode) maxH = Math.max(maxH, doc.heightOfString(treatCode, { width: colW.treatmentCode - 5 }));
    if (colX.treatment) maxH = Math.max(maxH, doc.heightOfString(treatName, { width: colW.treatment - 5 }));

    const currentDynamicRowH = Math.max(28, maxH + 16);

    if (y + currentDynamicRowH > PAGE_HEIGHT - 60) {
      doc.addPage();
      y = MARGIN;
      drawHeaders(y);
      y += headerH + 5;
    }

    if (rowCount % 2 !== 0) {
      doc.save().fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, currentDynamicRowH).fill().restore();
    }

    doc.fillColor(COLORS.textMain).font("Helvetica").fontSize(8.5);

    if (colX.date) doc.text(moment(row.createdAt).format('DD/MM/YYYY'), colX.date, y + 8);
    if (colX.patient) doc.font("Helvetica-Bold").text(patientName, colX.patient, y + 8, { width: colW.patient - 5 }).font("Helvetica");
    if (colX.tooth) doc.text((row.tooth || "-").slice(0, 10), colX.tooth, y + 8, { width: colW.tooth - 5, ellipsis: true });

    // These columns can now wrap dynamically to the next line
    if (colX.treatmentCode) doc.text(treatCode, colX.treatmentCode, y + 8, { width: colW.treatmentCode - 5 });
    if (colX.treatment) doc.text(treatName, colX.treatment, y + 8, { width: colW.treatment - 5 });

    if (colX.doctor) doc.text(docName.slice(0, 15), colX.doctor, y + 8, { width: colW.doctor - 5, ellipsis: true });

    if (colX.walletBalance) doc.fillColor("#7e22ce").text((row.patientInfo?.walletBalance || 0).toString(), colX.walletBalance, y + 8);

    if (colX.fees) {
      const feesAmount = row.amount || 0;
      doc.fillColor(COLORS.textMain).font("Helvetica-Bold").text(feesAmount.toString(), colX.fees, y + 8);
    }
    if (colX.discount) {
      doc.fillColor(COLORS.danger).font("Helvetica-Bold").text((row.discount || 0).toString(), colX.discount, y + 8);
    }
    if (colX.paid) doc.fillColor(COLORS.success).text((row.totalPaid || 0).toString(), colX.paid, y + 8);
    if (colX.receiptNumber) {
      const history = Array.isArray(row.paymentHistory) ? row.paymentHistory : (row.paymentHistory ? [row.paymentHistory] : []);
      const receiptNumbers = Array.from(new Set(history.map((p: any) => p.receiptNumber).filter(Boolean))).join(", ");
      doc.fillColor(COLORS.textMain).text(receiptNumbers || "-", colX.receiptNumber, y + 8, { width: colW.receiptNumber - 5, ellipsis: true });
    }
    if (colX.lastPaid) {
      const history = Array.isArray(row.paymentHistory) ? row.paymentHistory : (row.paymentHistory ? [row.paymentHistory] : []);
      const paymentDate = history.length > 0 && history[history.length - 1].date
        ? new Date(history[history.length - 1].date).toLocaleDateString('en-GB')
        : "-";
      doc.fillColor(COLORS.textMain).text(paymentDate, colX.lastPaid, y + 8);
    }
    if (colX.due) doc.fillColor(balDue > 0 ? COLORS.danger : COLORS.textMuted).text(balDue > 0 ? balDue.toString() : "0", colX.due, y + 8);

    if (colX.paymentMode) {
      let paymentModeStr = "-";
      const history = Array.isArray(row.paymentHistory) ? row.paymentHistory : (row.paymentHistory ? [row.paymentHistory] : []);
      if (history.length > 0 && history[history.length - 1].paymentMethod) {
        paymentModeStr = String(history[history.length - 1].paymentMethod).toUpperCase();
      }
      doc.text(paymentModeStr.slice(0, 25), colX.paymentMode, y + 8, { width: colW.paymentMode - 5, ellipsis: true });
    }

    if (colX.status) {
      doc.save();
      // Center the status vertically in the dynamic row
      const statusY = y + (currentDynamicRowH / 2) - 6;
      doc.fillColor(statusColor).roundedRect(colX.status, statusY, 35, 12, 3).fill();
      doc.fillColor(COLORS.white).fontSize(6).font("Helvetica-Bold").text(statusText.toUpperCase(), colX.status, statusY + 4, { width: 35, align: "center" });
      doc.restore();
    }

    y += currentDynamicRowH;
    rowCount++;

    sumFees += Number(row.amount || 0);
    sumDisc += Number(row.discount || 0);
    sumPaid += Number(row.totalPaid || 0);
    if (balDue > 0) sumDue += Number(balDue);
    // Wallet is an absolute current balance, summing it across rows is logically incorrect
    // but if we must display something, we leave it blank or show a dash in the totals.
  });

  // --- TOTALS ROW ---
  if (y + 30 > PAGE_HEIGHT - 60) {
    doc.addPage();
    y = MARGIN;
    drawHeaders(y);
    y += headerH + 5;
  }

  doc.save();
  doc.fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, 24).fill();
  doc.lineWidth(0.5).strokeColor(COLORS.border).rect(MARGIN, y, CONTENT_WIDTH, 24).stroke();
  doc.restore();
  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(8.5);

  // Use the first available column for the label
  const firstColX = colX.date || colX.patient || MARGIN + 10;
  doc.text("TOTALS", firstColX, y + 8);

  if (colX.fees) doc.text(sumFees.toLocaleString(), colX.fees, y + 8);
  if (colX.discount) doc.text(sumDisc.toLocaleString(), colX.discount, y + 8);
  if (colX.paid) doc.text(sumPaid.toLocaleString(), colX.paid, y + 8);
  if (colX.due) doc.text(sumDue.toLocaleString(), colX.due, y + 8);
  if (colX.walletBalance) doc.text("-", colX.walletBalance, y + 8); // Wallet balances shouldn't be summed

  y += 24;

  const footerY = PAGE_HEIGHT - 45;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, footerY).lineTo(MARGIN + CONTENT_WIDTH, footerY).stroke();

  doc
    .fillColor(COLORS.textMuted)
    .fontSize(8.5)
    .font("Helvetica")
    .text("Generated by Clinic System", MARGIN, footerY + 10, { align: "left", lineBreak: false })
    .text(`Page Count: ${doc.bufferedPageRange().count}`, PAGE_WIDTH - MARGIN - 100, footerY + 10, { align: "right", width: 100, lineBreak: false });

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    // Removed top and bottom blue accent bars for a clean print
  }

  doc.end();
};

export const generateLegacyWorkCompPDF = (data: any[], stream: any, fromDate?: string, toDate?: string) => {
  const PDFDocument = require("pdfkit");
  const moment = require("moment");
  const doc = new PDFDocument({
    margin: 0,
    size: "A4",
    bufferPages: true
  });

  doc.pipe(stream);

  // --- STYLE TOKENS ---
  const COLORS = {
    brand: "#1e3a8a",
    textMain: "#111827",
    textMuted: "#4b5563",
    bgLight: "#f8fafc",
    zebra: "#f1f5f9",
    success: "#059669",
    border: "#e2e8f0",
    white: "#ffffff"
  };

  const PAGE_WIDTH = 595.28;
  const PAGE_HEIGHT = 841.89;
  const MARGIN = 20;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);
  const headerHeight = 85;

  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(20)
    .text("Historical Work Done", MARGIN, 25);

  const rightAlignX = PAGE_WIDTH - MARGIN - 250;

  doc
    .fillColor(COLORS.textMuted)
    .opacity(1)
    .fontSize(10)
    .text(`Records: ${data.length} (Max 2000)`, rightAlignX, 45, { align: "right", width: 250 })
    .text(`Generated On: ${moment().format('DD/MM/YYYY')}`, rightAlignX, 57, { align: "right", width: 250 });

  const allColumns = [
    { key: "date", label: "DATE", width: 55 },
    { key: "patCode", label: "PAT CODE", width: 65 },
    { key: "patName", label: "PATIENT NAME", width: 100 },
    { key: "doctor", label: "DOCTOR", width: 80 },
    { key: "feeDue", label: "FEE DUE", width: 50 },
    { key: "feeDis", label: "FEE DIS", width: 50 },
    { key: "stage", label: "STAGE", width: 50 },
  ];

  const colX: Record<string, number> = {};
  const colW: Record<string, number> = {};
  let currentX = MARGIN + 5;

  const totalDefaultWidth = allColumns.reduce((sum, c) => sum + c.width, 0);
  const extraSpace = Math.max(0, CONTENT_WIDTH - 10 - totalDefaultWidth);
  const expandBy = allColumns.length > 0 ? extraSpace / allColumns.length : 0;

  allColumns.forEach(c => {
    colX[c.key] = currentX;
    colW[c.key] = c.width + expandBy;
    currentX += colW[c.key];
  });

  const tableTop = 110;
  const headerH = 26;

  const drawHeaders = (currentY: number) => {
    doc.save();
    doc.fillColor(COLORS.bgLight).roundedRect(MARGIN, currentY, CONTENT_WIDTH, headerH, 6).fill();
    doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, currentY, CONTENT_WIDTH, headerH, 6).stroke();
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(9.5);
    allColumns.forEach(c => {
      doc.text(c.label, colX[c.key], currentY + 8);
    });
    doc.restore();
  };

  drawHeaders(tableTop);

  let y = tableTop + headerH + 5;
  let rowCount = 0;

  data.forEach((row: any) => {
    const patientName = row.patientId?.name || "Unknown";
    const docName = row.doctorId?.name || row.legacyDocCode || "Unknown";

    doc.font("Helvetica").fontSize(9.5);
    let maxH = 12;
    doc.font("Helvetica-Bold");
    maxH = Math.max(maxH, doc.heightOfString(patientName, { width: colW.patName - 5 }));
    doc.font("Helvetica");

    const currentDynamicRowH = Math.max(28, maxH + 16);

    if (y + currentDynamicRowH > PAGE_HEIGHT - 60) {
      doc.addPage();
      y = MARGIN;
      drawHeaders(y);
      y += headerH + 5;
    }

    if (rowCount % 2 !== 0) {
      doc.save().fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, currentDynamicRowH).fill().restore();
    }

    doc.fillColor(COLORS.textMain).font("Helvetica").fontSize(9.5);

    doc.text(new Date(row.wrk_date).toLocaleDateString('en-IN'), colX.date, y + 8);
    doc.text(row.legacyPatCode, colX.patCode, y + 8, { width: colW.patCode - 5, ellipsis: true });
    doc.font("Helvetica-Bold").text(patientName, colX.patName, y + 8, { width: colW.patName - 5 }).font("Helvetica");
    doc.text(docName, colX.doctor, y + 8, { width: colW.doctor - 5, ellipsis: true });

    doc.font("Helvetica-Bold").text((row.fee_due || 0).toString(), colX.feeDue, y + 8).font("Helvetica");
    doc.text((row.fee_dis || 0).toString(), colX.feeDis, y + 8);

    doc.save();
    const stageY = y + (currentDynamicRowH / 2) - 6;
    doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(colX.stage, stageY, 25, 12, 3).stroke();
    doc.fillColor(COLORS.textMain).fontSize(6).font("Helvetica-Bold").text((row.treat_stage || "-"), colX.stage, stageY + 4, { width: 25, align: "center" });
    doc.restore();

    y += currentDynamicRowH;
    rowCount++;
  });

  const footerY = 795;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, footerY).lineTo(MARGIN + CONTENT_WIDTH, footerY).stroke();

  doc
    .fillColor(COLORS.textMuted)
    .fontSize(8.5)
    .font("Helvetica")
    .text("Generated by Clinic System", MARGIN, footerY + 10, { align: "left", lineBreak: false })
    .text(`Page Count: ${doc.bufferedPageRange().count}`, PAGE_WIDTH - MARGIN - 100, footerY + 10, { align: "right", width: 100, lineBreak: false });

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
  }

  doc.end();
};

const createLegacyPDFHeader = (doc: any, title: string, dataLength: number, PAGE_WIDTH: number, MARGIN: number, COLORS: any, moment: any) => {
  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(20)
    .text(title, MARGIN, 25);

  const rightAlignX = PAGE_WIDTH - MARGIN - 250;

  doc
    .fillColor(COLORS.textMuted)
    .opacity(1)
    .fontSize(10)
    .text(`Records: ${dataLength}`, rightAlignX, 45, { align: "right", width: 250 })
    .text(`Generated On: ${moment().format('DD/MM/YYYY')}`, rightAlignX, 57, { align: "right", width: 250 });
};

const renderLegacyTable = (doc: any, data: any[], allColumns: any[], rowRenderer: Function, COLORS: any, PAGE_WIDTH: number, PAGE_HEIGHT: number, MARGIN: number, CONTENT_WIDTH: number) => {
  const colX: Record<string, number> = {};
  const colW: Record<string, number> = {};
  let currentX = MARGIN + 5;

  const totalDefaultWidth = allColumns.reduce((sum, c) => sum + c.width, 0);
  const extraSpace = Math.max(0, CONTENT_WIDTH - 10 - totalDefaultWidth);
  const expandBy = allColumns.length > 0 ? extraSpace / allColumns.length : 0;

  allColumns.forEach(c => {
    colX[c.key] = currentX;
    colW[c.key] = c.width + expandBy;
    currentX += colW[c.key];
  });

  const tableTop = 110;
  const headerH = 26;

  const drawHeaders = (currentY: number) => {
    doc.save();
    doc.fillColor(COLORS.bgLight).roundedRect(MARGIN, currentY, CONTENT_WIDTH, headerH, 6).fill();
    doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, currentY, CONTENT_WIDTH, headerH, 6).stroke();
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(9.5);
    allColumns.forEach(c => {
      doc.text(c.label, colX[c.key], currentY + 8);
    });
    doc.restore();
  };

  drawHeaders(tableTop);

  let y = tableTop + headerH + 5;
  let rowCount = 0;

  data.forEach((row: any) => {
    const patientName = row.patientId?.name || "Unknown";
    const docName = row.doctorId?.name || row.legacyDocCode || "Unknown";

    doc.font("Helvetica").fontSize(9.5);
    let maxH = 12;
    doc.font("Helvetica-Bold");
    maxH = Math.max(maxH, doc.heightOfString(patientName, { width: colW.patName - 5 }));
    doc.font("Helvetica");

    const currentDynamicRowH = Math.max(28, maxH + 16);

    if (y + currentDynamicRowH > PAGE_HEIGHT - 60) {
      doc.addPage();
      y = MARGIN;
      drawHeaders(y);
      y += headerH + 5;
    }

    if (rowCount % 2 !== 0) {
      doc.save().fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, currentDynamicRowH).fill().restore();
    }

    doc.fillColor(COLORS.textMain).font("Helvetica").fontSize(9.5);
    rowRenderer(doc, row, patientName, docName, colX, colW, y, currentDynamicRowH, COLORS);

    y += currentDynamicRowH;
    rowCount++;
  });

  const footerY = 795;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, footerY).lineTo(MARGIN + CONTENT_WIDTH, footerY).stroke();

  doc
    .fillColor(COLORS.textMuted)
    .fontSize(8.5)
    .font("Helvetica")
    .text("Generated by Clinic System", MARGIN, footerY + 10, { align: "left", lineBreak: false })
    .text(`Page Count: ${doc.bufferedPageRange().count}`, PAGE_WIDTH - MARGIN - 100, footerY + 10, { align: "right", width: 100, lineBreak: false });

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
  }
};

const LEGACY_COLORS = {
  brand: "#1e3a8a",
  textMain: "#111827",
  textMuted: "#4b5563",
  bgLight: "#f8fafc",
  zebra: "#f1f5f9",
  success: "#059669",
  border: "#e2e8f0",
  white: "#ffffff"
};

export const generateLegacyToothWorkPDF = (data: any[], stream: any, fromDate?: string, toDate?: string) => {
  const PDFDocument = require("pdfkit");
  const moment = require("moment");
  const doc = new PDFDocument({ margin: 0, size: "A4", bufferPages: true });
  doc.pipe(stream);

  createLegacyPDFHeader(doc, "Historical Tooth Work", data.length, 595.28, 20, LEGACY_COLORS, moment);

  const allColumns = [
    { key: "date", label: "DATE", width: 60 },
    { key: "patCode", label: "PAT CODE", width: 70 },
    { key: "patName", label: "PATIENT NAME", width: 110 },
    { key: "doctor", label: "DOCTOR", width: 90 },
    { key: "tooth", label: "TOOTH", width: 50 },
    { key: "treatment", label: "TREATMENT", width: 100 },
  ];

  const rowRenderer = (doc: any, row: any, patientName: string, docName: string, colX: any, colW: any, y: number, h: number, COLORS: any) => {
    doc.text(row.wrkdate ? new Date(row.wrkdate).toLocaleDateString('en-IN') : "-", colX.date, y + 8);
    doc.text(row.legacyPatCode, colX.patCode, y + 8, { width: colW.patCode - 5, ellipsis: true });
    doc.font("Helvetica-Bold").text(patientName, colX.patName, y + 8, { width: colW.patName - 5 }).font("Helvetica");
    doc.text(docName, colX.doctor, y + 8, { width: colW.doctor - 5, ellipsis: true });
    doc.text((row.ToothNoS || "-"), colX.tooth, y + 8);
    doc.text((row.name || row.descript || "-"), colX.treatment, y + 8, { width: colW.treatment - 5, ellipsis: true });
  };

  renderLegacyTable(doc, data, allColumns, rowRenderer, LEGACY_COLORS, 595.28, 841.89, 20, 555.28);
  doc.end();
};

export const generateLegacyTransactionPDF = (data: any[], stream: any, fromDate?: string, toDate?: string) => {
  const PDFDocument = require("pdfkit");
  const moment = require("moment");
  const doc = new PDFDocument({ margin: 0, size: "A4", bufferPages: true });
  doc.pipe(stream);

  createLegacyPDFHeader(doc, "Historical Transactions", data.length, 595.28, 20, LEGACY_COLORS, moment);

  const allColumns = [
    { key: "date", label: "DATE", width: 60 },
    { key: "workDate", label: "WORK DATE", width: 60 },
    { key: "patCode", label: "PAT CODE", width: 70 },
    { key: "patName", label: "PATIENT NAME", width: 110 },
    { key: "doctor", label: "DOCTOR", width: 90 },
    { key: "feeRec", label: "FEE RECEIVED", width: 70 },
  ];

  const rowRenderer = (doc: any, row: any, patientName: string, docName: string, colX: any, colW: any, y: number, h: number, COLORS: any) => {
    doc.text(row.date ? new Date(row.date).toLocaleDateString('en-IN') : "-", colX.date, y + 8);
    doc.text(row.wrk_date ? new Date(row.wrk_date).toLocaleDateString('en-IN') : "-", colX.workDate, y + 8);
    doc.text(row.legacyPatCode, colX.patCode, y + 8, { width: colW.patCode - 5, ellipsis: true });
    doc.font("Helvetica-Bold").text(patientName, colX.patName, y + 8, { width: colW.patName - 5 }).font("Helvetica");
    doc.text(docName, colX.doctor, y + 8, { width: colW.doctor - 5, ellipsis: true });
    doc.font("Helvetica-Bold").fillColor(COLORS.success).text(`Rs. ${row.fee_rec || 0}`, colX.feeRec, y + 8).font("Helvetica").fillColor(COLORS.textMain);
  };

  renderLegacyTable(doc, data, allColumns, rowRenderer, LEGACY_COLORS, 595.28, 841.89, 20, 555.28);
  doc.end();
};

export const generateLegacyWorkFeePDF = (data: any[], stream: any, fromDate?: string, toDate?: string) => {
  const PDFDocument = require("pdfkit");
  const moment = require("moment");
  const doc = new PDFDocument({ margin: 0, size: "A4", bufferPages: true });
  doc.pipe(stream);

  createLegacyPDFHeader(doc, "Historical Fees", data.length, 595.28, 20, LEGACY_COLORS, moment);

  const allColumns = [
    { key: "workDate", label: "WORK DATE", width: 60 },
    { key: "patCode", label: "PAT CODE", width: 70 },
    { key: "patName", label: "PATIENT NAME", width: 110 },
    { key: "doctor", label: "DOCTOR", width: 90 },
    { key: "feeDue", label: "FEE DUE", width: 60 },
    { key: "feeDis", label: "FEE DIS", width: 60 },
    { key: "stage", label: "STAGE", width: 50 },
  ];

  const rowRenderer = (doc: any, row: any, patientName: string, docName: string, colX: any, colW: any, y: number, h: number, COLORS: any) => {
    doc.text(row.wrk_date ? new Date(row.wrk_date).toLocaleDateString('en-IN') : "-", colX.workDate, y + 8);
    doc.text(row.legacyPatCode, colX.patCode, y + 8, { width: colW.patCode - 5, ellipsis: true });
    doc.font("Helvetica-Bold").text(patientName, colX.patName, y + 8, { width: colW.patName - 5 }).font("Helvetica");
    doc.text(docName, colX.doctor, y + 8, { width: colW.doctor - 5, ellipsis: true });
    doc.font("Helvetica-Bold").text(row.fee_due?.toString() || "0", colX.feeDue, y + 8).font("Helvetica");
    doc.text(row.fee_dis?.toString() || "0", colX.feeDis, y + 8);

    // Stage logic
    const stageY = y + (h / 2) - 6;
    doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(colX.stage, stageY, 25, 12, 3).stroke();
    doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(8.5).text(row.treat_stage || "-", colX.stage, stageY + 3, { width: 25, align: "center" });
  };

  renderLegacyTable(doc, data, allColumns, rowRenderer, LEGACY_COLORS, 595.28, 841.89, 20, 555.28);
  doc.end();
};

export const generateTechnicianReportPDF = (data: any[], stream: any, filters: any = {}) => {
  const PDFDocument = require("pdfkit");
  const moment = require("moment");
  const doc = new PDFDocument({ margin: 0, size: "A4", bufferPages: true });
  doc.pipe(stream);

  createLegacyPDFHeader(doc, `Technician Report: ${filters.technicianName?.toUpperCase() || 'All'}`, data.length, 595.28, 20, LEGACY_COLORS, moment);

  const allColumns = [
    { key: "date", label: "DATE", width: 60 },
    { key: "patient", label: "PATIENT", width: 100 },
    { key: "category", label: "CATEGORY", width: 120 },
    { key: "teeth", label: "TEETH", width: 80 },
    { key: "unit", label: "UNIT", width: 50 },
    { key: "amount", label: "AMOUNT", width: 70 },
  ];

  const rowRenderer = (doc: any, row: any, _: string, __: string, colX: any, colW: any, y: number, h: number, COLORS: any) => {
    doc.text(row.date ? new Date(row.date).toLocaleDateString('en-IN') : "-", colX.date, y + 8);
    doc.font("Helvetica-Bold").text(row.patientName || "Unknown", colX.patient, y + 8, { width: colW.patient - 5, ellipsis: true }).font("Helvetica");
    doc.text(row.category || "-", colX.category, y + 8, { width: colW.category - 5, ellipsis: true });
    doc.text(row.teeth || "-", colX.teeth, y + 8, { width: colW.teeth - 5, ellipsis: true });
    doc.text(row.unit || "-", colX.unit, y + 8);
    doc.font("Helvetica-Bold").text(row.amount?.toString() || "0", colX.amount, y + 8).font("Helvetica");
  };

  renderLegacyTable(doc, data, allColumns, rowRenderer, LEGACY_COLORS, 595.28, 841.89, 20, 555.28);
  doc.end();
};

export const generateMonthlyPatientPDF = (data: any, stream: any, fromDate: string, toDate: string) => {
  const PDFDocument = require("pdfkit");
  const moment = require("moment");
  const { records, clinic } = data;
  const doc = new PDFDocument({ margin: 0, size: "A4", bufferPages: true });
  doc.pipe(stream);

  const COLORS = {
    brand: "#1e3a8a",
    textMain: "#111827",
    textMuted: "#4b5563",
    bgLight: "#f8fafc",
    border: "#e2e8f0",
    danger: "#dc2626",
    success: "#059669"
  };

  const PAGE_WIDTH = 595.28;
  const PAGE_HEIGHT = 841.89;
  const MARGIN = 30;
  const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

  const patientsMap = new Map();
  (records || []).forEach((record: any) => {
    const pId = record.patientInfo?._id?.toString();
    if (!pId) return;
    if (!patientsMap.has(pId)) {
      patientsMap.set(pId, {
        info: record.patientInfo,
        records: [],
        totalBilled: 0,
        totalPaid: 0,
        totalDiscount: 0,
        totalDue: 0,
        uniqueRecordsMap: new Map()
      });
    }
    const pData = patientsMap.get(pId);
    pData.records.push(record);

    const wdId = record.workDoneId?.toString() || record._id?.toString();
    if (wdId && !pData.uniqueRecordsMap.has(wdId)) {
      pData.uniqueRecordsMap.set(wdId, true);
      pData.totalBilled += (record.amount || 0);
      pData.totalDiscount += (record.discount || 0);
      pData.totalPaid += (record.totalPaid || 0);
      pData.totalDue += (record.balanceDue || 0);
    }
  });

  const patientArray = Array.from(patientsMap.values()).sort((a, b) => (a.info.name || "").localeCompare(b.info.name || ""));

  let y = 30;
  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > PAGE_HEIGHT - 40) {
      doc.addPage();
      y = 40;
    }
  };

  // Header
  doc.fillColor(COLORS.textMain).font("Helvetica-Bold").fontSize(20).text("Monthly Patient Report", MARGIN, y);
  y += 25;
  doc.fontSize(10).opacity(0.8).font("Helvetica").text(`Period: ${moment(fromDate).format('DD MMM YYYY')} to ${moment(toDate).format('DD MMM YYYY')}`, MARGIN, y);
  doc.opacity(1).fontSize(12).font("Helvetica-Bold").text(clinic?.company_name?.toUpperCase() || "DENTAL CLINIC", PAGE_WIDTH - MARGIN - 200, 30, { align: "right", width: 200 });
  y += 20;
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
  y += 20;

  if (patientArray.length === 0) {
    doc.fillColor(COLORS.textMuted).fontSize(12).text("No patient records found in this date range.", MARGIN, y);
  } else {
    // Table Header
    const colX = { sno: MARGIN, name: MARGIN + 30, pid: MARGIN + 180, billed: MARGIN + 280, paid: MARGIN + 370, bal: MARGIN + 460 };
    doc.fillColor(COLORS.bgLight).rect(MARGIN, y, CONTENT_WIDTH, 20).fill();
    doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold");
    doc.text("S.NO", colX.sno, y + 6);
    doc.text("PATIENT NAME", colX.name, y + 6);
    doc.text("PATIENT ID", colX.pid, y + 6);
    doc.text("TOTAL BILLED", colX.billed, y + 6, { width: 80, align: "right" });
    doc.text("TOTAL PAID", colX.paid, y + 6, { width: 80, align: "right" });
    doc.text("BALANCE DUE", colX.bal, y + 6, { width: 80, align: "right" });
    y += 20;

    let grandBilled = 0;
    let grandPaid = 0;
    let grandDue = 0;

    patientArray.forEach((pData: any, index: number) => {
      checkPageBreak(25);
      const title = pData.info?.title ? (pData.info.title.label || pData.info.title) : "";
      const pName = `${title ? title + " " : ""}${pData.info?.name || "N/A"}`.trim();
      const pid = pData.info?.code || pData.info?.patientId || "-";

      const grossBilled = pData.totalBilled - pData.totalDiscount;
      const netDue = pData.totalDue;
      const paid = pData.totalPaid;

      grandBilled += grossBilled;
      grandPaid += pData.totalPaid;
      grandDue += netDue;

      doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica");
      doc.text((index + 1).toString(), colX.sno, y + 6);
      doc.font("Helvetica-Bold").text(pName, colX.name, y + 6, { width: 140, ellipsis: true });
      doc.font("Helvetica").text(pid, colX.pid, y + 6);
      doc.text(grossBilled.toLocaleString(), colX.billed, y + 6, { width: 80, align: "right" });
      doc.text(pData.totalPaid.toLocaleString(), colX.paid, y + 6, { width: 80, align: "right" });
      doc.fillColor(netDue > 0 ? COLORS.danger : (netDue < 0 ? COLORS.success : COLORS.textMain));
      doc.text(netDue.toLocaleString(), colX.bal, y + 6, { width: 80, align: "right" });

      y += 20;
      doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).stroke();
    });

    // Grand Totals
    checkPageBreak(35);
    y += 5;
    doc.fillColor(COLORS.bgLight).rect(MARGIN, y, CONTENT_WIDTH, 25).fill();
    doc.fillColor(COLORS.textMain).fontSize(9).font("Helvetica-Bold");
    doc.text("GRAND TOTAL:", colX.pid, y + 8);
    doc.text(grandBilled.toLocaleString(), colX.billed, y + 8, { width: 80, align: "right" });
    doc.text(grandPaid.toLocaleString(), colX.paid, y + 8, { width: 80, align: "right" });
    doc.fillColor(grandDue > 0 ? COLORS.danger : (grandDue < 0 ? COLORS.success : COLORS.textMain));
    doc.text(grandDue.toLocaleString(), colX.bal, y + 8, { width: 80, align: "right" });
    y += 30;
  }

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fillColor(COLORS.textMuted).fontSize(8.5).text(`Page ${i + 1} of ${pages.count}`, 0, PAGE_HEIGHT - 20, { align: "center", width: PAGE_WIDTH });
  }

  doc.end();
};

/**
 * GENERATE GLOBAL TREATMENT TABLE PDF
 */
export const generateGlobalTreatmentTableDataPDF = (data: any, stream: any) => {
  const { clinic, records } = data;
  const doc = new PDFDocument({
    margin: 0,
    size: "A4",
    bufferPages: true
  });

  doc.pipe(stream);

  // --- STYLE TOKENS ---
  const COLORS = {
    brand: "#4c1d95", // purple theme for treatments
    brandLight: "#7c3aed",
    textMain: "#111827",
    textMuted: "#4b5563",
    bgLight: "#f8fafc",
    zebra: "#f5f3ff",
    success: "#059669",
    danger: "#dc2626",
    border: "#e2e8f0",
    white: "#ffffff"
  };

  const PAGE_WIDTH = 595.28;
  const MARGIN = 20;
  const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN * 2);

  const headerHeight = 90;
  doc.lineWidth(1).strokeColor(COLORS.border).moveTo(MARGIN, headerHeight).lineTo(MARGIN + CONTENT_WIDTH, headerHeight).stroke();

  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(20)
    .text(clinic?.company_name?.toUpperCase() || "DENTAL CLINIC", MARGIN, 25)
    .fontSize(8.5)
    .font("Helvetica")
    .opacity(0.8)
    .text(`${clinic?.addressInfo?.[0]?.address || ""} ${clinic?.addressInfo?.[0]?.city ? '| ' + clinic?.addressInfo?.[0]?.city : ""}`, MARGIN, 52);

  const rightAlignX = PAGE_WIDTH - MARGIN - 250;

  doc
    .fillColor(COLORS.textMain)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("GLOBAL TREATMENT REPORT", rightAlignX, 25, { align: "right", width: 250 })
    .opacity(0.8)
    .fontSize(10)
    .text("ALL PATIENTS", rightAlignX, 48, { align: "right", width: 250 })
    .fontSize(8.5)
    .font("Helvetica")
    .text(`Generated On: ${moment().format('DD/MM/YYYY')}`, rightAlignX, 65, { align: "right", width: 250 });

  const tableTop = 115;
  const rowH = 28;
  const headerH = 26;

  doc.save();
  doc.fillColor(COLORS.bgLight).roundedRect(MARGIN, tableTop, CONTENT_WIDTH, headerH, 6).fill();
  doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, tableTop, CONTENT_WIDTH, headerH, 6).stroke();

  const colX = {
    date: MARGIN + 10,
    patient: MARGIN + 80,
    tooth: MARGIN + 200,
    treatment: MARGIN + 250,
    doctor: MARGIN + 420,
    status: MARGIN + 500
  };

  doc
    .fillColor(COLORS.textMain)
    .fontSize(9.5)
    .font("Helvetica-Bold")
    .text("DATE", colX.date, tableTop + 9)
    .text("PATIENT", colX.patient, tableTop + 9)
    .text("TOOTH", colX.tooth, tableTop + 9)
    .text("TREATMENT", colX.treatment, tableTop + 9)
    .text("DOCTOR", colX.doctor, tableTop + 9)
    .text("STATUS", colX.status, tableTop + 9, { width: 45, align: "center" });
  doc.restore();

  let y = tableTop + headerH;
  let rowCount = 0;

  records.forEach((record: any) => {
    if (rowCount % 2 !== 0) {
      doc.fillColor(COLORS.zebra).rect(MARGIN, y, CONTENT_WIDTH, rowH).fill();
    }
    doc.lineWidth(0.2).strokeColor(COLORS.border).moveTo(MARGIN, y + rowH).lineTo(MARGIN + CONTENT_WIDTH, y + rowH).stroke();

    const date = moment(record.treatmentDate || record.createdAt).format('DD/MM/YYYY');
    const patientName = (record.patient as any)?.name || "N/A";
    const treatment = record.treatmentPlan || record.notes || "Clinical Note";
    const toothStr = record.tooth || "N/A";
    const doctor = (record.doctor as any)?.name || "N/A";
    const clinicalStatus = (record.status || "pending").toLowerCase();

    doc
      .fillColor(COLORS.textMain)
      .fontSize(9.5)
      .font("Helvetica-Bold")
      .text(date, colX.date, y + 9)
      .text(patientName, colX.patient, y + 9, { width: 110, height: 12, ellipsis: true })
      .font("Helvetica")
      .text(toothStr, colX.tooth, y + 9, { width: 40, height: 12, ellipsis: true })
      .text(treatment, colX.treatment, y + 9, { width: 160, height: 12, ellipsis: true })
      .fillColor(COLORS.textMuted)
      .text(doctor, colX.doctor, y + 9, { width: 75, height: 12, ellipsis: true });

    const badgeW = 45;
    const badgeH = 13;
    const badgeX = colX.status + (45 - badgeW) / 2;
    const badgeY = y + 7.5;

    let statusColor = COLORS.success;
    if (clinicalStatus === "pending") statusColor = "#f59e0b";
    if (clinicalStatus === "incomplete") statusColor = COLORS.danger;

    doc.save();
    doc.fillColor(statusColor).roundedRect(badgeX, badgeY, badgeW, badgeH, 3).fill();
    doc.fillColor(COLORS.white).fontSize(6).font("Helvetica-Bold").text(clinicalStatus.toUpperCase(), badgeX, badgeY + 4, { width: badgeW, align: "center" });
    doc.restore();

    y += rowH;
    rowCount++;

    if (y > 770 && rowCount < records.length) {
      doc.addPage({ margin: 0 });
      y = 40;
      doc.lineWidth(0.5).strokeColor(COLORS.border).roundedRect(MARGIN, y, CONTENT_WIDTH, 20, 4).stroke();
      doc.fillColor(COLORS.textMain).fontSize(9.5).font("Helvetica-Bold").text("CONTINUED...", colX.date, y + 6);
      y += 24;
    }
  });

  const footerY = 795;
  doc.lineWidth(0.5).strokeColor(COLORS.border).moveTo(MARGIN, footerY).lineTo(MARGIN + CONTENT_WIDTH, footerY).stroke();

  doc
    .fillColor(COLORS.textMuted)
    .fontSize(8.5)
    .font("Helvetica")
    .text(`Generated by ${clinic?.company_name || "Clinic System"}`, MARGIN, footerY + 10, { align: "left", lineBreak: false })
    .text(`Total Records: ${records.length}`, PAGE_WIDTH - MARGIN - 100, footerY + 10, { align: "right", width: 100, lineBreak: false });

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fillColor(COLORS.textMuted).fontSize(8.5).text(`Page ${i + 1} of ${pages.count}`, 0, 815, { align: "center", width: PAGE_WIDTH, lineBreak: false });
  }

  doc.end();
};
