import { Course, Enrollment, Section, StudentProfile } from '../types';

export interface PrintCourseItem {
  course: Course;
  section: Section;
  enrollment: Enrollment;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const ch of text) {
    const test = cur + ch;
    if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
      lines.push(cur);
      cur = ch;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * 在浏览器端纯 Canvas 绘制仿正方教务黑白打印版个人课表，并触发 PNG 下载
 */
export function exportTimetablePng(
  items: PrintCourseItem[],
  profile: StudentProfile,
  semesterLabel = '2026-2027学年第2学期'
) {
  const dpr = 2;
  const W = 1280;
  const H = 820;
  const canvas = document.createElement('canvas');
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.scale(dpr, dpr);

  // White paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Outer margin
  const left = 36;
  const right = W - 36;
  const tableW = right - left;

  // Header matching 正方打印课表
  ctx.fillStyle = '#111111';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 14px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(semesterLabel, left, 36);

  ctx.font = 'bold 28px "SimSun", "Songti SC", "Microsoft YaHei", serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${profile.name || '交大同学'}课表`, W / 2, 34);

  ctx.font = '14px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`学号：${profile.studentId || '526010910001'}`, right, 36);

  // Table geometry
  const top = 62;
  const hdrH = 34;
  const rowCount = 14;
  const rowH = 48;
  const tableH = hdrH + rowCount * rowH;

  const colTimeW = 68;
  const colPeriodW = 52;
  const dayW = (tableW - colTimeW - colPeriodW) / 7;

  // Header row background subtle
  ctx.fillStyle = '#f9f9f9';
  ctx.fillRect(left, top, tableW, hdrH);

  // Borders
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(left, top, tableW, tableH);

  // Header labels
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 14px "SimSun", "Microsoft YaHei", serif';
  ctx.textAlign = 'center';
  ctx.fillText('时间段', left + colTimeW / 2, top + hdrH / 2);
  ctx.fillText('节次', left + colTimeW + colPeriodW / 2, top + hdrH / 2);

  const dayNames = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
  dayNames.forEach((name, idx) => {
    const cx = left + colTimeW + colPeriodW + idx * dayW + dayW / 2;
    ctx.fillText(name, cx, top + hdrH / 2);
  });

  // Horizontal header line
  ctx.beginPath();
  ctx.moveTo(left, top + hdrH);
  ctx.lineTo(right, top + hdrH);
  ctx.stroke();

  // Period bands
  const bands = [
    { label: '上午', start: 1, end: 4 },
    { label: '中午', start: 5, end: 5 },
    { label: '下午', start: 6, end: 10 },
    { label: '晚上', start: 11, end: 14 },
  ];

  // Vertical lines
  const xPeriod = left + colTimeW;
  const xDaysStart = xPeriod + colPeriodW;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(xPeriod, top);
  ctx.lineTo(xPeriod, top + tableH);
  ctx.moveTo(xDaysStart, top);
  ctx.lineTo(xDaysStart, top + tableH);
  for (let d = 1; d < 7; d++) {
    const x = xDaysStart + d * dayW;
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + tableH);
  }
  ctx.stroke();

  // Period horizontal lines & numbers
  for (let p = 1; p <= rowCount; p++) {
    const y = top + hdrH + (p - 1) * rowH;
    if (p > 1) {
      const isBandStart = bands.some((b) => b.start === p);
      ctx.beginPath();
      ctx.moveTo(isBandStart ? left : xPeriod, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }
    ctx.font = '13px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'center';
    ctx.fillText(String(p), xPeriod + colPeriodW / 2, y + rowH / 2);
  }

  // Band labels
  ctx.font = 'bold 16px "SimSun", "Microsoft YaHei", serif';
  for (const band of bands) {
    const y1 = top + hdrH + (band.start - 1) * rowH;
    const y2 = top + hdrH + band.end * rowH;
    ctx.fillText(band.label, left + colTimeW / 2, (y1 + y2) / 2);
  }

  // Draw merged course blocks
  for (const item of items) {
    const sym = item.section.symbol ?? item.course.symbol ?? '◇';
    for (const slot of item.section.timeSlots) {
      if (slot.day < 1 || slot.day > 7) continue;
      const bx = xDaysStart + (slot.day - 1) * dayW + 1;
      const by = top + hdrH + (slot.start - 1) * rowH + 1;
      const bw = dayW - 2;
      const bh = (slot.end - slot.start + 1) * rowH - 2;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx, by, bw, bh);

      // Subtle inner border for readability when blocks span multiple periods
      ctx.strokeStyle = '#333333';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(bx, by, bw, bh);

      const textPad = 6;
      const maxW = bw - textPad * 2;
      ctx.fillStyle = '#111111';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      let cy = by + 5;
      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      const titleLines = wrapTextLines(ctx, `${item.course.name}${sym}`, maxW);
      for (const ln of titleLines.slice(0, 2)) {
        ctx.fillText(ln, bx + textPad, cy);
        cy += 14;
      }

      ctx.font = '10.5px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#222222';
      const detail = `(${slot.start}-${slot.end}节)${slot.weeks}/校区:${item.section.campus}/场地:${item.section.location}/教师:${item.section.teacher}/教学班:${item.section.sectionCode}/学分:${item.course.credits}`;
      const detailLines = wrapTextLines(ctx, detail, maxW);
      for (const ln of detailLines) {
        if (cy + 12 > by + bh - 3) break;
        ctx.fillText(ln, bx + textPad, cy);
        cy += 12;
      }
    }
  }

  // Footer legend matching 正方打印课表
  const fy = top + tableH + 26;
  ctx.fillStyle = '#222222';
  ctx.font = '12.5px "Microsoft YaHei", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('○:实习  ★:上机  ☆:课程设计  ▲:其他  ◇:理论  ●:实验　（SJTU 抢课模拟器娱乐生成）', left, fy);

  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  ctx.textAlign = 'right';
  ctx.fillText(`打印时间：${dateStr}`, right, fy);

  // Download trigger
  const link = document.createElement('a');
  link.download = `${profile.name || 'SJTU'}_课表_${dateStr}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  return true;
}
