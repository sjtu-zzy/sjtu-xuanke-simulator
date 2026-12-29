import { Course, Enrollment, Section, StudentProfile } from '../types';

export interface PrintCourseItem {
  course: Course;
  section: Section;
  enrollment: Enrollment;
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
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

export function exportTimetablePng(
  items: PrintCourseItem[],
  profile: StudentProfile,
  semesterLabel = '2026-2027学年第2学期',
  printDate?: string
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

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const left = 36;
  const right = W - 36;
  const tableW = right - left;

  ctx.fillStyle = '#111111';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 14px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(semesterLabel, left, 36);

  ctx.font = 'bold 28px "SimSun", "Songti SC", "Microsoft YaHei", serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${profile.name || '张三'}课表`, W / 2, 34);

  ctx.font = '14px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`学号：${profile.studentId || '525010910001'}`, right, 36);

  const top = 62;
  const hdrH = 34;
  const rowCount = 14;
  const rowH = 48;
  const tableH = hdrH + rowCount * rowH;

  const colTimeW = 68;
  const colPeriodW = 52;
  const dayW = (tableW - colTimeW - colPeriodW) / 7;

  ctx.fillStyle = '#f9f9f9';
  ctx.fillRect(left, top, tableW, hdrH);

  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(left, top, tableW, tableH);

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

  ctx.beginPath();
  ctx.moveTo(left, top + hdrH);
  ctx.lineTo(right, top + hdrH);
  ctx.stroke();

  const bands = [
    { label: '上午', start: 1, end: 4 },
    { label: '中午', start: 5, end: 5 },
    { label: '下午', start: 6, end: 10 },
    { label: '晚上', start: 11, end: 14 },
  ];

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

  ctx.font = 'bold 16px "SimSun", "Microsoft YaHei", serif';
  for (const band of bands) {
    const y1 = top + hdrH + (band.start - 1) * rowH;
    const y2 = top + hdrH + band.end * rowH;
    ctx.fillText(band.label, left + colTimeW / 2, (y1 + y2) / 2);
  }

  interface SlotEntry {
    end: number;
    title: string;
    detail: string;
  }
  const slotGroups = new Map<string, SlotEntry[]>();
  for (const item of items) {
    const sym = item.section.symbol ?? item.course.symbol ?? '◇';
    const courseTag = item.course.category === 'gened' ? '通识' : '主修';
    for (const slot of item.section.timeSlots) {
      if (slot.day < 1 || slot.day > 7) continue;
      const key = `${slot.day}-${slot.start}`;
      const list = slotGroups.get(key) ?? [];
      list.push({
        end: slot.end,
        title: `${item.course.name}${sym}`,
        detail: `(${slot.start}-${slot.end}节)${slot.weeks}/校区:${item.section.campus}/场地:${item.section.location}/教师:${item.section.teacher}/教学班:${item.section.sectionCode}/课程标记:${courseTag}/学分:${item.course.credits}`,
      });
      slotGroups.set(key, list);
    }
  }

  for (const [key, entries] of slotGroups.entries()) {
    const [dayStr, startStr] = key.split('-');
    const day = Number(dayStr);
    const start = Number(startStr);
    const maxEnd = Math.max(...entries.map((e) => e.end));

    const bx = xDaysStart + (day - 1) * dayW + 1;
    const by = top + hdrH + (start - 1) * rowH + 1;
    const bw = dayW - 2;
    const bh = (maxEnd - start + 1) * rowH - 2;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(bx, by, bw, bh);

    const textPad = 6;
    const maxW = bw - textPad * 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    let cy = by + 5;
    entries.forEach((entry, idx) => {
      if (idx > 0 && cy + 16 < by + bh - 3) {
        ctx.strokeStyle = '#aaaaaa';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(bx + textPad, cy + 1);
        ctx.lineTo(bx + bw - textPad, cy + 1);
        ctx.stroke();
        cy += 5;
      }
      ctx.fillStyle = '#111111';
      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      const titleLines = wrapTextLines(ctx, entry.title, maxW);
      for (const ln of titleLines.slice(0, 2)) {
        if (cy + 13 > by + bh - 3) break;
        ctx.fillText(ln, bx + textPad, cy);
        cy += 14;
      }

      ctx.font = '10.5px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#222222';
      const detailLines = wrapTextLines(ctx, entry.detail, maxW);
      for (const ln of detailLines) {
        if (cy + 12 > by + bh - 3) break;
        ctx.fillText(ln, bx + textPad, cy);
        cy += 12;
      }
    });
  }

  const fy = top + tableH + 26;
  ctx.fillStyle = '#222222';
  ctx.font = '12.5px "Microsoft YaHei", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('○:实习  ★:上机  ☆:课程设计  ▲:其他  ◇:理论  ●:实验', left, fy);

  const now = new Date();
  const dateStr =
    printDate ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  ctx.textAlign = 'right';
  ctx.fillText(`打印时间：${dateStr}`, right, fy);

  const link = document.createElement('a');
  link.download = `${profile.name || 'SJTU'}_课表_${dateStr}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  return true;
}
