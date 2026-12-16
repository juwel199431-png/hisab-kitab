export interface VoucherData {
  voucherNo?: string;
  id?: string;
  date: string;
  currency: 'BDT' | 'KWD';
  amount: number;
  type: 'income' | 'expense' | 'transfer' | 'loan';
  sectionNameBn?: string;
  sectionNameEn?: string;
  categoryNameBn?: string;
  categoryNameEn?: string;
  borrowerName?: string;
  bankName?: string;
  status?: 'paid' | 'unpaid';
  note?: string;
  recipientPhone?: string;
}

export interface StatementData {
  borrowerName: string;
  phone?: string;
  date: string;
  totalLent: number;
  totalCollected: number;
  remainingDue: number;
  currency: 'BDT' | 'KWD';
  dueDate?: string;
  recentTransactions?: Array<{
    date: string;
    type: string;
    amount: number;
    voucherNo?: string;
    note?: string;
  }>;
}

/**
 * Draws rounded rectangle with fallback for older browsers.
 */
function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  if (typeof (ctx as any).roundRect === 'function') {
    (ctx as any).roundRect(x, y, w, h, r);
  } else {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

/**
 * Draw a clean multi-line wrapped text inside maxWidth.
 */
function wrapAndFillText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ');
  let line = '';
  let curY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    const testWidth = metrics.width;
    if (testWidth > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, curY);
      line = words[n] + ' ';
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, curY);
  return curY + lineHeight;
}

/**
 * Pure HTML5 2D Canvas Generator for Transaction Audit Vouchers.
 * 100% reliable - Does NOT depend on html2canvas, CSS variables, or oklch.
 * Generates ultra-sharp, high-DPI (2x retina) PNG receipt card.
 */
export function drawVoucherCardCanvas(data: VoucherData): HTMLCanvasElement {
  const scale = 2;
  const width = 640;
  // Estimate height based on whether there's a note
  const hasNote = Boolean(data.note && data.note.trim());
  const baseHeight = hasNote ? 780 : 700;
  const height = baseHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer border & soft shadow
  ctx.save();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, 16, 16, width - 32, height - 32, 20);
  ctx.stroke();
  ctx.restore();

  // Top header banner background
  ctx.fillStyle = '#0f172a'; // Deep slate
  ctx.beginPath();
  drawRoundRect(ctx, 16, 16, width - 32, 88, 20);
  ctx.fill();
  // Flatten bottom corners of the header bar
  ctx.fillRect(16, 84, width - 32, 20);

  // Header Title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('হিসাব কিতাব • ডিজিটাল অডিট ভাউচার', 36, 52);

  // Subtitle
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('অফিসিয়াল লেনদেন ও হিসাব রসিদ (Official Audit Slip)', 36, 74);

  // Verified Badge on Header Right
  ctx.fillStyle = '#10b981'; // Emerald
  ctx.beginPath();
  drawRoundRect(ctx, width - 156, 36, 120, 28, 14);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✓ VERIFIED', width - 96, 54);
  ctx.textAlign = 'left';

  // Subheader: Date & Voucher No
  const dateStr = `📅 তারিখ: ${data.date}`;
  const voucherStr = data.voucherNo ? `ভাউচার নং: #${data.voucherNo}` : `ID: ${data.id ? data.id.slice(0, 8) : 'AUTO'}`;

  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 13px "Segoe UI", "Noto Sans Bengali", monospace';
  ctx.fillText(dateStr, 36, 134);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4f46e5'; // Indigo
  ctx.font = 'bold 14px "Segoe UI", monospace';
  ctx.fillText(voucherStr, width - 36, 134);
  ctx.textAlign = 'left';

  // Amount Showcase Card
  const isIncome = data.type === 'income';
  const isExpense = data.type === 'expense';
  const isLoan = data.type === 'loan';

  let bannerBg = '#f0fdf4'; // emerald-50
  let bannerBorder = '#86efac'; // emerald-300
  let amountColor = '#15803d'; // emerald-700
  let typeTitle = 'তহবিলে প্রাপ্তি / জমা (Inflow / Deposit)';
  let sign = '+';

  if (isExpense) {
    bannerBg = '#fff1f2'; // rose-50
    bannerBorder = '#fca5a5'; // rose-300
    amountColor = '#be123c'; // rose-700
    typeTitle = 'ব্যয় / খরচ (Expense / Outflow)';
    sign = '-';
  } else if (isLoan) {
    bannerBg = '#eef2ff'; // indigo-50
    bannerBorder = '#a5b4fc'; // indigo-300
    amountColor = '#4338ca'; // indigo-700
    typeTitle = 'দিনার লোন প্রদান / ঋণ (Loan Given)';
    sign = '';
  } else if (data.type === 'transfer') {
    bannerBg = '#f0f9ff'; // sky-50
    bannerBorder = '#7dd3fc'; // sky-300
    amountColor = '#0369a1'; // sky-700
    typeTitle = 'অ্যাকাউন্ট ফান্ড ট্রান্সফার (Fund Transfer)';
    sign = '⇄ ';
  }

  // Draw Amount Card Box
  ctx.fillStyle = bannerBg;
  ctx.beginPath();
  drawRoundRect(ctx, 36, 156, width - 72, 84, 16);
  ctx.fill();

  ctx.strokeStyle = bannerBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  drawRoundRect(ctx, 36, 156, width - 72, 84, 16);
  ctx.stroke();

  // Amount Card Labels
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 12px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('লেনদেনের পরিমাণ (AMOUNT)', 56, 184);

  ctx.fillStyle = '#64748b';
  ctx.font = '11px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText(typeTitle, 56, 204);

  // Formatted Amount Text
  const amountFormatted =
    data.currency === 'KWD'
      ? `${sign}${data.amount.toFixed(3)} KD`
      : `${sign}৳ ${data.amount.toLocaleString('en-US')}`;

  ctx.textAlign = 'right';
  ctx.fillStyle = amountColor;
  ctx.font = 'bold 28px "Segoe UI", monospace';
  ctx.fillText(amountFormatted, width - 56, 208);
  ctx.textAlign = 'left';

  // Details Table
  let curY = 270;
  const tableRows: Array<{ label: string; value: string; isHighlight?: boolean }> = [
    {
      label: 'অ্যাকাউন্ট / হেড:',
      value: data.sectionNameBn || data.sectionNameEn || 'General Account',
    },
    {
      label: 'খাত / ক্যাটাগরি:',
      value: data.categoryNameBn || data.categoryNameEn || 'Uncategorized',
    },
  ];

  if (data.borrowerName) {
    tableRows.push({
      label: 'সংশ্লিষ্ট ব্যক্তি / গ্রহীতা:',
      value: `👤 ${data.borrowerName}`,
      isHighlight: true,
    });
  }

  if (data.bankName) {
    tableRows.push({
      label: 'সংশ্লিষ্ট ব্যাংক:',
      value: `🏦 ${data.bankName}`,
    });
  }

  if (data.status) {
    tableRows.push({
      label: 'পেমেন্ট স্ট্যাটাস:',
      value: data.status === 'paid' ? '✓ পরিশোধিত (Paid)' : '⏱ বাকি (Unpaid)',
    });
  }

  // Draw table rows
  tableRows.forEach((row, idx) => {
    // Alternating row background
    if (row.isHighlight) {
      ctx.fillStyle = '#eff6ff'; // blue-50
      ctx.beginPath();
      drawRoundRect(ctx, 36, curY - 20, width - 72, 36, 8);
      ctx.fill();
    } else if (idx % 2 === 1) {
      ctx.fillStyle = '#f8fafc'; // slate-50
      ctx.beginPath();
      drawRoundRect(ctx, 36, curY - 20, width - 72, 36, 8);
      ctx.fill();
    }

    // Label
    ctx.fillStyle = '#64748b';
    ctx.font = '13px "Segoe UI", "Noto Sans Bengali", sans-serif';
    ctx.fillText(row.label, 52, curY + 2);

    // Value
    ctx.textAlign = 'right';
    ctx.fillStyle = row.isHighlight ? '#1e3a8a' : '#0f172a';
    ctx.font = 'bold 13px "Segoe UI", "Noto Sans Bengali", sans-serif';
    ctx.fillText(row.value, width - 52, curY + 2);
    ctx.textAlign = 'left';

    // Thin separator line
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(36, curY + 16);
    ctx.lineTo(width - 36, curY + 16);
    ctx.stroke();

    curY += 38;
  });

  // Note Section (if available)
  if (hasNote && data.note) {
    curY += 10;
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 12px "Segoe UI", "Noto Sans Bengali", sans-serif';
    ctx.fillText('মন্তব্য / নোট (Remarks):', 40, curY);

    curY += 12;
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    drawRoundRect(ctx, 36, curY, width - 72, 64, 10);
    ctx.fill();

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    drawRoundRect(ctx, 36, curY, width - 72, 64, 10);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.font = '12px "Segoe UI", "Noto Sans Bengali", sans-serif';
    wrapAndFillText(ctx, `"${data.note}"`, 52, curY + 24, width - 104, 18);
    curY += 74;
  }

  // Footer bar
  const footerY = height - 52;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(36, footerY - 14);
  ctx.lineTo(width - 36, footerY - 14);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '11px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('হিসাব কিতাব স্মার্ট ফাইন্যান্স সিস্টেম • অফিশিয়াল অডিট স্লিপ', 36, footerY + 8);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#059669'; // Emerald-600
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.fillText('100% VERIFIED RECORD', width - 36, footerY + 8);
  ctx.textAlign = 'left';

  return canvas;
}

/**
 * Pure HTML5 2D Canvas Generator for Borrower Loan Statement Cards.
 * Perfect for sending loan reminders / ledger summaries to WhatsApp as an image.
 */
export function drawStatementCardCanvas(data: StatementData): HTMLCanvasElement {
  const scale = 2;
  const width = 640;
  const height = 720;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer border & soft shadow
  ctx.save();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, 16, 16, width - 32, height - 32, 20);
  ctx.stroke();
  ctx.restore();

  // Top header banner background (Deep Indigo)
  ctx.fillStyle = '#1e1b4b'; // Indigo-950
  ctx.beginPath();
  drawRoundRect(ctx, 16, 16, width - 32, 94, 20);
  ctx.fill();
  ctx.fillRect(16, 88, width - 32, 22);

  // Header Title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('কুয়েত পার্সোনাল লোন • হিসাব বিবরণী', 36, 52);

  ctx.fillStyle = '#a5b4fc';
  ctx.font = '12px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('Personal Loan Statement & Due Reminder', 36, 74);

  // Borrower Name Box
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  drawRoundRect(ctx, 36, 126, width - 72, 60, 12);
  ctx.fill();
  ctx.strokeStyle = '#e0e7ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  drawRoundRect(ctx, 36, 126, width - 72, 60, 12);
  ctx.stroke();

  ctx.fillStyle = '#4338ca';
  ctx.font = 'bold 12px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('সম্মানিত গ্রাহক / গ্রহীতার নাম:', 52, 150);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText(data.borrowerName, 52, 172);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748b';
  ctx.font = '12px "Segoe UI", monospace';
  ctx.fillText(`📅 ${data.date}`, width - 52, 150);
  if (data.phone) {
    ctx.fillText(`📱 ${data.phone}`, width - 52, 172);
  }
  ctx.textAlign = 'left';

  // 3-Column Summary Cards
  const cardW = (width - 72 - 24) / 3;
  const cardY = 202;

  // Card 1: Total Lent
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  drawRoundRect(ctx, 36, cardY, cardW, 80, 12);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '11px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('মোট গ্রহণ (Total Loan)', 48, cardY + 26);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 17px "Segoe UI", monospace';
  ctx.fillText(`${data.totalLent.toFixed(3)} KD`, 48, cardY + 58);

  // Card 2: Total Collected
  const c2X = 36 + cardW + 12;
  ctx.fillStyle = '#f0fdf4';
  ctx.beginPath();
  drawRoundRect(ctx, c2X, cardY, cardW, 80, 12);
  ctx.fill();
  ctx.strokeStyle = '#86efac';
  ctx.stroke();

  ctx.fillStyle = '#166534';
  ctx.font = '11px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('ফেরত পরিশোধ (Paid)', c2X + 12, cardY + 26);
  ctx.fillStyle = '#15803d';
  ctx.font = 'bold 17px "Segoe UI", monospace';
  ctx.fillText(`${data.totalCollected.toFixed(3)} KD`, c2X + 12, cardY + 58);

  // Card 3: Remaining Due (High Impact)
  const c3X = c2X + cardW + 12;
  ctx.fillStyle = '#fff1f2';
  ctx.beginPath();
  drawRoundRect(ctx, c3X, cardY, cardW, 80, 12);
  ctx.fill();
  ctx.strokeStyle = '#fca5a5';
  ctx.stroke();

  ctx.fillStyle = '#9f1239';
  ctx.font = 'bold 11px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('অবশিষ্ট পাওনা (DUE)', c3X + 12, cardY + 26);
  ctx.fillStyle = '#be123c';
  ctx.font = 'bold 18px "Segoe UI", monospace';
  ctx.fillText(`${data.remainingDue.toFixed(3)} KD`, c3X + 12, cardY + 58);

  // Due Date (if present)
  let tableStartY = 302;
  if (data.dueDate) {
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    drawRoundRect(ctx, 36, tableStartY, width - 72, 34, 8);
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.stroke();

    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 12px "Segoe UI", "Noto Sans Bengali", sans-serif';
    ctx.fillText(`⏰ নির্ধারিত পরিশোধের শেষ তারিখ: ${data.dueDate}`, 52, tableStartY + 22);
    tableStartY += 46;
  }

  // Reminder Note Box
  const noteBoxY = tableStartY;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  drawRoundRect(ctx, 36, noteBoxY, width - 72, 110, 12);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('সালামু আলাইকুম ভাই,', 52, noteBoxY + 30);

  ctx.fillStyle = '#334155';
  ctx.font = '13px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText(
    `উপরে উল্লেখিত হিসাব বিবরণী অনুযায়ী আপনার নিকট বর্তমান অবশিষ্ট পাওনা ${data.remainingDue.toFixed(3)} KD।`,
    52,
    noteBoxY + 56
  );
  ctx.fillText(
    'মেহেরবানী করে দ্রুত পাওনা অর্থ পরিশোধ করার জন্য অনুরোধ করা হলো। জাযাকাল্লাহু খাইরান!',
    52,
    noteBoxY + 82
  );

  // Footer bar
  const footerY = height - 50;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(36, footerY - 14);
  ctx.lineTo(width - 36, footerY - 14);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '11px "Segoe UI", "Noto Sans Bengali", sans-serif';
  ctx.fillText('হিসাব কিতাব সিস্টেম থেকে স্বয়ংক্রিয়ভাবে প্রেরিত', 36, footerY + 8);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4338ca';
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.fillText('OFFICIAL STATEMENT', width - 36, footerY + 8);
  ctx.textAlign = 'left';

  return canvas;
}

export interface OfficeCashSlipImageData {
  lang: 'bn' | 'en';
  periodLabel: string;
  printedDate: string;
  showOpening: boolean;
  openingBalance: number;
  totalCashIn: number;
  totalExpense: number;
  closingBalance: number;
  deposits: Array<{ name: string; amount: number }>;
  expenses: Array<{ name: string; amount: number }>;
}

/**
 * Truncates text to fit within maxWidth on a 2D canvas.
 */
function fitTextWithEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

/**
 * Pure HTML5 2D Canvas Generator for the Office Daily Cash Handover Slip.
 * Matches the exact on-screen slip layout (Opening -> In/Out/Closing -> Deposits first -> Expenses after -> Signatures)
 * at crisp 2x Retina resolution for direct clipboard image copy & paste into WhatsApp.
 */
export function drawDailyCashSlipCanvas(data: OfficeCashSlipImageData): HTMLCanvasElement {
  const scale = 2;
  const width = 620;
  const padX = 28;
  const innerX = padX + 22;
  const innerW = width - innerX * 2;

  // Calculate dynamic table height
  const rowH = 38;
  const groupHeaderH = 32;
  let tableContentH = 0;
  if (data.deposits.length === 0 && data.expenses.length === 0) {
    tableContentH = 54;
  } else {
    if (data.deposits.length > 0) {
      tableContentH += groupHeaderH + data.deposits.length * rowH;
    }
    if (data.expenses.length > 0) {
      tableContentH += groupHeaderH + data.expenses.length * rowH;
    }
  }

  const openingBarH = data.showOpening ? 38 : 0;
  const summaryBoxH = openingBarH + 74;
  const headerH = 112;
  const sectionLabelH = 28;
  const footerSigH = 104;
  const cardTop = 20;
  const cardBottomPad = 24;

  const height =
    cardTop +
    headerH +
    14 +
    summaryBoxH +
    22 +
    sectionLabelH +
    tableContentH +
    24 +
    footerSigH +
    cardBottomPad;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);

  // Outer canvas background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  // White paper slip card
  const cardX = padX;
  const cardY = cardTop;
  const cardW = width - padX * 2;
  const cardH = height - cardTop * 2;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  drawRoundRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fill();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  drawRoundRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.stroke();

  // Header Title & Subtitle
  let curY = cardY + 34;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 18px "Hind Siliguri", "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText('DAILY CASH HANDOVER SLIP', width / 2, curY);

  curY += 22;
  ctx.fillStyle = '#475569';
  ctx.font = '500 12.5px "Hind Siliguri", "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText('অফিস ডেইলি ক্যাশ ও বাবদ-ভিত্তিক হিসাব বিবরণী', width / 2, curY);

  // Period & Printed Date row
  curY += 26;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '600 11.5px "JetBrains Mono", monospace';
  ctx.fillText(`Period: ${data.periodLabel}`, innerX, curY);

  ctx.textAlign = 'right';
  ctx.fillText(`Printed: ${data.printedDate}`, width - innerX, curY);
  ctx.textAlign = 'left';

  // Dashed divider below header
  curY += 16;
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, curY);
  ctx.lineTo(width - innerX, curY);
  ctx.stroke();
  ctx.restore();

  // Summary Card Box
  curY += 16;
  const sumY = curY;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  drawRoundRect(ctx, innerX, sumY, innerW, summaryBoxH, 10);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  drawRoundRect(ctx, innerX, sumY, innerW, summaryBoxH, 10);
  ctx.stroke();

  if (data.showOpening) {
    ctx.save();
    ctx.beginPath();
    drawRoundRect(ctx, innerX, sumY, innerW, summaryBoxH, 10);
    ctx.clip();
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(innerX, sumY, innerW, openingBarH);
    ctx.restore();

    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(innerX, sumY + openingBarH);
    ctx.lineTo(innerX + innerW, sumY + openingBarH);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = '600 12px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
    ctx.fillText('পূর্বের জের (Opening Cash):', innerX + 14, sumY + 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(`${data.openingBalance.toFixed(3)} KD`, innerX + innerW - 14, sumY + 24);
    ctx.textAlign = 'left';
  }

  // 3-Column Metrics inside Summary Box
  const gridY = sumY + openingBarH;
  const colW = innerW / 3;

  // Vertical dividers
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX + colW, gridY + 12);
  ctx.lineTo(innerX + colW, gridY + 62);
  ctx.moveTo(innerX + colW * 2, gridY + 12);
  ctx.lineTo(innerX + colW * 2, gridY + 62);
  ctx.stroke();

  ctx.textAlign = 'center';
  // Col 1: Cash In
  ctx.fillStyle = '#64748b';
  ctx.font = '600 11px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillText('ক্যাশ গ্রহণ (+)', innerX + colW * 0.5, gridY + 28);
  ctx.fillStyle = '#047857';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(`+${data.totalCashIn.toFixed(3)} KD`, innerX + colW * 0.5, gridY + 52);

  // Col 2: Expense
  ctx.fillStyle = '#64748b';
  ctx.font = '600 11px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillText('ক্যাশ খরচ (-)', innerX + colW * 1.5, gridY + 28);
  ctx.fillStyle = '#be123c';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(`-${data.totalExpense.toFixed(3)} KD`, innerX + colW * 1.5, gridY + 52);

  // Col 3: Closing Cash
  ctx.fillStyle = '#64748b';
  ctx.font = '600 11px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillText('হাতে ক্যাশ', innerX + colW * 2.5, gridY + 28);
  ctx.fillStyle = data.closingBalance >= 0 ? '#4338ca' : '#be123c';
  ctx.font = '800 14px "JetBrains Mono", monospace';
  ctx.fillText(`${data.closingBalance.toFixed(3)} KD`, innerX + colW * 2.5, gridY + 52);
  ctx.textAlign = 'left';

  // Section Heading
  curY = sumY + summaryBoxH + 26;
  ctx.fillStyle = '#334155';
  ctx.font = '700 12.5px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillText(
    data.lang === 'bn' ? 'কার বাবদ কত বিবরণী:' : 'Party / Purpose Summary:',
    innerX,
    curY
  );

  // Party Breakdown Table
  curY += 10;
  const tblY = curY;

  ctx.save();
  ctx.beginPath();
  drawRoundRect(ctx, innerX, tblY, innerW, tableContentH, 10);
  ctx.clip();

  let rowY = tblY;
  if (data.deposits.length === 0 && data.expenses.length === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(innerX, rowY, innerW, 54);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 12px "Hind Siliguri", sans-serif';
    ctx.fillText('কোনো এন্ট্রি নেই', width / 2, rowY + 32);
    ctx.textAlign = 'left';
  } else {
    if (data.deposits.length > 0) {
      // Emerald group header
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(innerX, rowY, innerW, groupHeaderH);
      ctx.fillStyle = '#065f46';
      ctx.font = '700 11.5px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
      ctx.fillText(
        data.lang === 'bn' ? 'জমা সমূহ (ক্যাশ গ্রহণ)' : 'Cash Received (+)',
        innerX + 14,
        rowY + 20
      );
      ctx.textAlign = 'right';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(`+${data.totalCashIn.toFixed(3)} KD`, innerX + innerW - 14, rowY + 20);
      ctx.textAlign = 'left';
      rowY += groupHeaderH;

      data.deposits.forEach((p) => {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerX, rowY);
        ctx.lineTo(innerX + innerW, rowY);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(innerX, rowY + 0.5, innerW, rowH - 0.5);

        ctx.fillStyle = '#1e293b';
        ctx.font = '500 12.5px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
        const label = fitTextWithEllipsis(ctx, p.name, innerW - 150);
        ctx.fillText(label, innerX + 14, rowY + 23);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#047857';
        ctx.font = '700 12.5px "JetBrains Mono", monospace';
        ctx.fillText(`+${p.amount.toFixed(3)} KD`, innerX + innerW - 14, rowY + 23);
        ctx.textAlign = 'left';

        rowY += rowH;
      });
    }

    if (data.expenses.length > 0) {
      // Separator before expense header if deposits preceded
      if (data.deposits.length > 0) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerX, rowY);
        ctx.lineTo(innerX + innerW, rowY);
        ctx.stroke();
      }

      // Rose group header
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(innerX, rowY + 0.5, innerW, groupHeaderH - 0.5);
      ctx.fillStyle = '#9f1239';
      ctx.font = '700 11.5px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
      ctx.fillText(
        data.lang === 'bn' ? 'খরচ সমূহ' : 'Expenses (-)',
        innerX + 14,
        rowY + 20
      );
      ctx.textAlign = 'right';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(`-${data.totalExpense.toFixed(3)} KD`, innerX + innerW - 14, rowY + 20);
      ctx.textAlign = 'left';
      rowY += groupHeaderH;

      data.expenses.forEach((p) => {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerX, rowY);
        ctx.lineTo(innerX + innerW, rowY);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(innerX, rowY + 0.5, innerW, rowH - 0.5);

        ctx.fillStyle = '#1e293b';
        ctx.font = '500 12.5px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
        const label = fitTextWithEllipsis(ctx, p.name, innerW - 150);
        ctx.fillText(label, innerX + 14, rowY + 23);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#be123c';
        ctx.font = '700 12.5px "JetBrains Mono", monospace';
        ctx.fillText(`-${p.amount.toFixed(3)} KD`, innerX + innerW - 14, rowY + 23);
        ctx.textAlign = 'left';

        rowY += rowH;
      });
    }
  }
  ctx.restore();

  // Outer border of breakdown table
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  drawRoundRect(ctx, innerX, tblY, innerW, tableContentH, 10);
  ctx.stroke();

  // Signature Footer
  const sigTopY = tblY + tableContentH + 22;
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, sigTopY);
  ctx.lineTo(width - innerX, sigTopY);
  ctx.stroke();
  ctx.restore();

  const sigLineY = sigTopY + 52;
  const sigGap = 24;
  const sigW = (innerW - sigGap) / 2;

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, sigLineY);
  ctx.lineTo(innerX + sigW, sigLineY);
  ctx.moveTo(innerX + sigW + sigGap, sigLineY);
  ctx.lineTo(innerX + innerW, sigLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#475569';
  ctx.font = '500 11px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillText('হিসাব গ্রহণকারী (Cashier)', innerX + sigW / 2, sigLineY + 18);
  ctx.fillText('অ্যাকাউন্টস (Accounts Sign)', innerX + sigW + sigGap + sigW / 2, sigLineY + 18);
  ctx.textAlign = 'left';

  return canvas;
}

export interface AmanatSlipImageData {
  lang: 'bn' | 'en';
  partyName: string;
  partyPhone?: string;
  printedDate: string;
  totalDeposited: number;
  totalSpent: number;
  totalCollected: number;
  totalSettled: number;
  heldBalance: number;
  entries: Array<{
    date: string;
    type: 'deposit' | 'expense' | 'collection' | 'settlement';
    note?: string;
    voucherNo?: string;
    amount: number;
    isCollected?: boolean;
  }>;
}

/**
 * Pure HTML5 2D Canvas Generator for Kuwait Amanat / Client Held Deposit Statement Slip.
 * Generates a sharp 2x Retina PNG image suitable for copying directly into WhatsApp.
 */
export function drawAmanatSlipCanvas(data: AmanatSlipImageData): HTMLCanvasElement {
  const scale = 2;
  const width = 640;
  const padX = 28;
  const innerX = padX + 22;
  const innerW = width - innerX * 2;

  const visibleEntries = data.entries.slice(0, 14);
  const rowH = 42;
  const headerBannerH = 104;
  const partyCardH = 62;
  const summaryGridH = 128;
  const tableHeaderH = 34;
  const tableContentH =
    visibleEntries.length === 0 ? 56 : tableHeaderH + visibleEntries.length * rowH;
  const sigFooterH = 98;
  const height =
    20 +
    headerBannerH +
    14 +
    partyCardH +
    14 +
    summaryGridH +
    28 +
    tableContentH +
    22 +
    sigFooterH +
    24;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);

  // Canvas background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  const cardX = padX;
  const cardY = 20;
  const cardW = width - padX * 2;
  const cardH = height - 40;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  drawRoundRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fill();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  drawRoundRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.stroke();

  // Top Header Banner
  ctx.save();
  ctx.beginPath();
  drawRoundRect(ctx, cardX, cardY, cardW, headerBannerH, 16);
  ctx.clip();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cardX, cardY, cardW, headerBannerH);
  ctx.restore();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cardX, cardY + headerBannerH - 16, cardW, 16);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px "Hind Siliguri", "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.fillText(
    data.lang === 'bn' ? 'হিসাব কিতাব • কুয়েত আমানত হিসাব বিবরণী' : 'Hisab Kitab • Kuwait Amanat Statement',
    innerX,
    cardY + 38
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 11.5px "Hind Siliguri", "Segoe UI", sans-serif';
  ctx.fillText(
    data.lang === 'bn'
      ? 'জমা, খরচ, কালেকশন ও চূড়ান্ত হিসাব স্লিপ (KWD)'
      : 'Held Deposit, Expense, Collection & Settlement Slip (KWD)',
    innerX,
    cardY + 58
  );

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText(`Printed: ${data.printedDate}`, innerX, cardY + 84);

  // Status Badge top-right
  const isSettled = Math.abs(data.heldBalance) <= 0.0005;
  const isOverspent = data.heldBalance < -0.0005;
  const badgeBg = isSettled ? '#10b981' : isOverspent ? '#e11d48' : '#0284c7';
  const badgeLabel = isSettled
    ? data.lang === 'bn' ? '✓ হিসাব বরাবর (0)' : '✓ SETTLED'
    : isOverspent
    ? data.lang === 'bn' ? 'অতিরিক্ত খরচ' : 'OVER-SPENT'
    : data.lang === 'bn' ? 'হাতে জমা আছে' : 'HELD BALANCE';

  ctx.fillStyle = badgeBg;
  ctx.beginPath();
  drawRoundRect(ctx, width - innerX - 134, cardY + 26, 134, 28, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px "Hind Siliguri", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(badgeLabel, width - innerX - 67, cardY + 44);
  ctx.textAlign = 'left';

  // Party Info Card
  let curY = cardY + headerBannerH + 14;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  drawRoundRect(ctx, innerX, curY, innerW, partyCardH, 12);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  drawRoundRect(ctx, innerX, curY, innerW, partyCardH, 12);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '600 10.5px "Hind Siliguri", "Segoe UI", sans-serif';
  ctx.fillText(data.lang === 'bn' ? 'আমানতকারীর নাম (Party)' : 'CLIENT / PARTY', innerX + 14, curY + 22);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 16px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(fitTextWithEllipsis(ctx, data.partyName, innerW - 180), innerX + 14, curY + 45);

  if (data.partyPhone) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#475569';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(data.partyPhone, innerX + innerW - 14, curY + 43);
    ctx.textAlign = 'left';
  }

  // Summary Grid Card (4 mini metrics + prominent Remaining Held Balance bar)
  curY += partyCardH + 14;
  const sumY = curY;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  drawRoundRect(ctx, innerX, sumY, innerW, summaryGridH, 12);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  drawRoundRect(ctx, innerX, sumY, innerW, summaryGridH, 12);
  ctx.stroke();

  const colW = innerW / 4;
  const metrics = [
    {
      label: data.lang === 'bn' ? 'মোট জমা (+)' : 'Deposited (+)',
      val: `+${data.totalDeposited.toFixed(3)}`,
      color: '#047857',
    },
    {
      label: data.lang === 'bn' ? 'মোট খরচ (-)' : 'Spent (-)',
      val: `-${data.totalSpent.toFixed(3)}`,
      color: '#be123c',
    },
    {
      label: data.lang === 'bn' ? 'কালেকশন (+)' : 'Collected (+)',
      val: `+${data.totalCollected.toFixed(3)}`,
      color: '#0369a1',
    },
    {
      label: data.lang === 'bn' ? 'ফেরত/বুঝিয়ে (-)' : 'Handed Back (-)',
      val: `-${data.totalSettled.toFixed(3)}`,
      color: '#6d28d9',
    },
  ];

  metrics.forEach((m, idx) => {
    const cx = innerX + colW * idx + colW / 2;
    if (idx > 0) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(innerX + colW * idx, sumY + 10);
      ctx.lineTo(innerX + colW * idx, sumY + 62);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = '600 10.5px "Hind Siliguri", sans-serif';
    ctx.fillText(m.label, cx, sumY + 26);
    ctx.fillStyle = m.color;
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(`${m.val} KD`, cx, sumY + 48);
  });
  ctx.textAlign = 'left';

  // Bottom bar inside summary box: Current Held Balance
  const balBarY = sumY + 72;
  ctx.save();
  ctx.beginPath();
  drawRoundRect(ctx, innerX, sumY, innerW, summaryGridH, 12);
  ctx.clip();
  ctx.fillStyle = isSettled ? '#ecfdf5' : isOverspent ? '#fff1f2' : '#eef2ff';
  ctx.fillRect(innerX, balBarY, innerW, summaryGridH - 72);
  ctx.restore();

  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(innerX, balBarY);
  ctx.lineTo(innerX + innerW, balBarY);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = '700 12.5px "Hind Siliguri", sans-serif';
  ctx.fillText(
    isOverspent
      ? data.lang === 'bn'
        ? 'অতিরিক্ত খরচ (ব্যক্তির কাছ থেকে পাওনা):'
        : 'Over-spent (Receivable from Client):'
      : data.lang === 'bn'
      ? 'বর্তমান হাতে অবশিষ্ট জমা (Remaining Held):'
      : 'Current Held Balance:',
    innerX + 14,
    balBarY + 33
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = isSettled ? '#047857' : isOverspent ? '#be123c' : '#4338ca';
  ctx.font = '800 18px "JetBrains Mono", monospace';
  ctx.fillText(`${data.heldBalance.toFixed(3)} KD`, innerX + innerW - 14, balBarY + 35);
  ctx.textAlign = 'left';

  // Ledger Section Label
  curY = sumY + summaryGridH + 22;
  ctx.fillStyle = '#334155';
  ctx.font = '700 12px "Hind Siliguri", sans-serif';
  ctx.fillText(
    data.lang === 'bn'
      ? `লেনদেনের বিবরণ (সর্বশেষ ${visibleEntries.length}টি এন্ট্রি):`
      : `Transaction Statement (Latest ${visibleEntries.length}):`,
    innerX,
    curY
  );

  // Ledger Table
  curY += 8;
  const tblY = curY;

  ctx.save();
  ctx.beginPath();
  drawRoundRect(ctx, innerX, tblY, innerW, tableContentH, 10);
  ctx.clip();

  if (visibleEntries.length === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(innerX, tblY, innerW, 56);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 12px "Hind Siliguri", sans-serif';
    ctx.fillText(data.lang === 'bn' ? 'কোনো লেনদেন নেই' : 'No entries recorded', width / 2, tblY + 34);
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(innerX, tblY, innerW, tableHeaderH);
    ctx.fillStyle = '#475569';
    ctx.font = '700 11px "Hind Siliguri", sans-serif';
    ctx.fillText(data.lang === 'bn' ? 'তারিখ ও ধরন' : 'Date & Type', innerX + 12, tblY + 21);
    ctx.fillText(data.lang === 'bn' ? 'বিবরণ / নোট' : 'Note', innerX + 188, tblY + 21);
    ctx.textAlign = 'right';
    ctx.fillText(data.lang === 'bn' ? 'পরিমাণ (KWD)' : 'Amount', innerX + innerW - 12, tblY + 21);
    ctx.textAlign = 'left';

    let rY = tblY + tableHeaderH;
    visibleEntries.forEach((entry) => {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(innerX, rY);
      ctx.lineTo(innerX + innerW, rY);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(innerX, rY + 0.5, innerW, rowH - 0.5);

      const typeMap: Record<
        AmanatSlipImageData['entries'][number]['type'],
        { labelBn: string; labelEn: string; color: string; sign: string }
      > = {
        deposit: { labelBn: 'জমা গ্রহণ', labelEn: 'Deposit', color: '#047857', sign: '+' },
        expense: { labelBn: 'জমা থেকে খরচ', labelEn: 'Expense', color: '#be123c', sign: '-' },
        collection: { labelBn: 'খরচ কালেকশন', labelEn: 'Collected', color: '#0369a1', sign: '+' },
        settlement: { labelBn: 'টাকা বুঝিয়ে দেয়া', labelEn: 'Handed Back', color: '#6d28d9', sign: '-' },
      };
      const meta = typeMap[entry.type];

      ctx.fillStyle = '#64748b';
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.fillText(entry.date, innerX + 12, rY + 17);

      ctx.fillStyle = meta.color;
      ctx.font = '700 11px "Hind Siliguri", sans-serif';
      const subTag =
        entry.type === 'expense' && entry.isCollected
          ? `${data.lang === 'bn' ? meta.labelBn : meta.labelEn} (✓)`
          : data.lang === 'bn'
          ? meta.labelBn
          : meta.labelEn;
      ctx.fillText(subTag, innerX + 12, rY + 33);

      ctx.fillStyle = '#1e293b';
      ctx.font = '500 11.5px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      const noteDisplay = entry.note?.trim() || (entry.voucherNo ? `#${entry.voucherNo}` : '-');
      ctx.fillText(fitTextWithEllipsis(ctx, noteDisplay, innerW - 315), innerX + 188, rY + 25);

      ctx.textAlign = 'right';
      ctx.fillStyle = meta.color;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(`${meta.sign}${entry.amount.toFixed(3)} KD`, innerX + innerW - 12, rY + 25);
      ctx.textAlign = 'left';

      rY += rowH;
    });
  }
  ctx.restore();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  drawRoundRect(ctx, innerX, tblY, innerW, tableContentH, 10);
  ctx.stroke();

  // Signature Footer
  const sigTopY = tblY + tableContentH + 22;
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, sigTopY);
  ctx.lineTo(width - innerX, sigTopY);
  ctx.stroke();
  ctx.restore();

  const sigLineY = sigTopY + 48;
  const sigGap = 24;
  const sigW = (innerW - sigGap) / 2;

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, sigLineY);
  ctx.lineTo(innerX + sigW, sigLineY);
  ctx.moveTo(innerX + sigW + sigGap, sigLineY);
  ctx.lineTo(innerX + innerW, sigLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#475569';
  ctx.font = '500 11px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillText(
    data.lang === 'bn' ? 'আমানত গ্রহীতা (Custodian Sign)' : 'Custodian Signature',
    innerX + sigW / 2,
    sigLineY + 18
  );
  ctx.fillText(
    data.lang === 'bn' ? 'আমানতকারীর স্বাক্ষর (Client Sign)' : 'Client Signature',
    innerX + sigW + sigGap + sigW / 2,
    sigLineY + 18
  );
  ctx.textAlign = 'left';

  return canvas;
}

/**
 * Convert HTML Canvas to PNG Blob.
 */
export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Canvas toBlob failed'));
      }
    }, 'image/png', 0.98);
  });
}

/**
 * Convert Canvas to Base64 Data URL.
 */
export function canvasToDataURL(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png', 0.98);
}

/**
 * Download a Blob as an image file on the client.
 */
export function downloadBlobAsImage(blob: Blob, fileName: string = 'voucher-slip.png'): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Copy an image Blob directly to clipboard for instant pasting (Ctrl+V) into WhatsApp Web / Desktop.
 */
export async function copyBlobToClipboard(blob: Blob): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      const pngBlob = blob.type === 'image/png' ? blob : new Blob([blob], { type: 'image/png' });
      const item = new ClipboardItem({ 'image/png': pngBlob });
      await navigator.clipboard.write([item]);
      return true;
    }
  } catch (err) {
    console.warn('Clipboard writeImage failed or not supported:', err);
  }
  return false;
}

/**
 * Preserves browser user-gesture activation by passing a Blob or Promise<Blob>
 * directly into ClipboardItem before awaiting anything.
 */
export async function copyImagePromiseToClipboard(
  blobOrPromise: Blob | Promise<Blob>
): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
    return false;
  }

  try {
    const item = new ClipboardItem({
      'image/png': Promise.resolve(blobOrPromise).then((b) =>
        b.type === 'image/png' ? b : new Blob([b], { type: 'image/png' })
      ),
    });
    await navigator.clipboard.write([item]);
    return true;
  } catch (err) {
    console.warn('Clipboard promise writeImage failed, trying direct blob:', err);
    try {
      const resolved = await blobOrPromise;
      return await copyBlobToClipboard(resolved);
    } catch (err2) {
      console.warn('Clipboard direct fallback failed:', err2);
      return false;
    }
  }
}

/**
 * Try native share if device supports files (Mobile devices).
 */
export async function shareFileNative(file: File, title: string = 'Voucher Image'): Promise<boolean> {
  try {
    const nav = navigator as any;
    if (nav.canShare && nav.canShare({ files: [file] })) {
      await nav.share({
        files: [file],
        title,
      });
      return true;
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') return true;
    console.warn('Native share error:', err);
  }
  return false;
}

/**
 * Format phone number for WhatsApp URL.
 */
export function getWhatsAppUrl(phone?: string, text?: string): string {
  const cleanPhone = phone ? phone.replace(/[^0-9]/g, '') : '';
  if (cleanPhone && text) {
    return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`;
  }
  if (cleanPhone) {
    return `https://api.whatsapp.com/send?phone=${cleanPhone}`;
  }
  if (text) {
    return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
  }
  return `https://web.whatsapp.com/`;
}
