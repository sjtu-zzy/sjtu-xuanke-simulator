import { ChallengeGoalId, Course, Enrollment, GameMode, GameStats, PlayerRole, Section, StudentProfile } from '../types';

export function parseWeeks(weeksText?: string): Set<number> | null {
  if (!weeksText) return null;
  const result = new Set<number>();
  const parts = weeksText.split(/[,，]/);
  for (const raw of parts) {
    const part = raw.trim();
    if (!part) continue;
    const oddOnly = part.includes('单');
    const evenOnly = part.includes('双');
    const rangeMatch = part.match(/(\d+)\s*-\s*(\d+)/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
        for (let w = start; w <= end; w += 1) {
          if (oddOnly && w % 2 === 0) continue;
          if (evenOnly && w % 2 === 1) continue;
          result.add(w);
        }
      }
      continue;
    }
    const singleMatch = part.match(/(\d+)/);
    if (singleMatch) {
      result.add(Number(singleMatch[1]));
    }
  }
  return result.size > 0 ? result : null;
}

export function hasTimeOverlap(a: Section, b: Section): boolean {
  for (const sa of a.timeSlots) {
    for (const sb of b.timeSlots) {
      if (sa.day !== sb.day || sa.start > sb.end || sb.start > sa.end) continue;
      const wa = parseWeeks(sa.weeks);
      const wb = parseWeeks(sb.weeks);
      if (!wa || !wb) return true;
      for (const w of wa) {
        if (wb.has(w)) return true;
      }
    }
  }
  return false;
}

export function countEarlyEightSlots(items: { section: Section }[]): number {
  let count = 0;
  for (const item of items) {
    for (const slot of item.section.timeSlots) {
      if (slot.start === 1) {
        count += 1;
      }
    }
  }
  return count;
}

export function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m === 0) return `${s}秒`;
  return `${m}分${String(s).padStart(2, '0')}秒`;
}

export interface TimetableSlotItem {
  day: number;
  start: number;
  end: number;
  title: string;
  detail: string;
}

export interface MergedTimetableBlock {
  day: number;
  start: number;
  end: number;
  entries: TimetableSlotItem[];
}

export function buildMergedDayTimetableBlocks(
  slots: TimetableSlotItem[]
): MergedTimetableBlock[] {
  const byDay = new Map<number, TimetableSlotItem[]>();
  for (const slot of slots) {
    if (slot.day < 1 || slot.day > 7) continue;
    const list = byDay.get(slot.day) ?? [];
    list.push(slot);
    byDay.set(slot.day, list);
  }

  const result: MergedTimetableBlock[] = [];
  const days = Array.from(byDay.keys()).sort((a, b) => a - b);
  for (const day of days) {
    const sorted = (byDay.get(day) ?? []).sort(
      (a, b) => a.start - b.start || a.end - b.end
    );
    let current: MergedTimetableBlock | null = null;
    for (const entry of sorted) {
      if (current && entry.start <= current.end) {
        current.entries.push(entry);
        current.end = Math.max(current.end, entry.end);
      } else {
        current = {
          day,
          start: entry.start,
          end: entry.end,
          entries: [entry],
        };
        result.push(current);
      }
    }
  }
  return result;
}

export function buildShareSummaryText(params: {
  mode: GameMode;
  role?: PlayerRole;
  goalId?: ChallengeGoalId;
  endingTitle?: string;
  titles?: string[];
  profile: StudentProfile;
  enrollments: Enrollment[];
  stats: GameStats;
  courses: Course[];
}): string {
  const { mode, role, endingTitle, titles, profile, enrollments, stats, courses } = params;
  const items: { course: Course; section: Section }[] = [];
  for (const e of enrollments) {
    const c = courses.find((x) => x.id === e.courseId);
    const s = c?.sections.find((sec) => sec.id === e.sectionId);
    if (c && s) items.push({ course: c, section: s });
  }
  const totalCredits = items.reduce((sum, x) => sum + x.course.credits, 0);
  const avgRating =
    items.length > 0
      ? items.reduce((sum, x) => sum + x.section.review.rating, 0) / items.length
      : 0;
  const majorTotal = courses.filter((c) => c.category === 'major').length;
  const majorDone = courses
    .filter((c) => c.category === 'major')
    .filter((c) => items.some((x) => x.course.id === c.id)).length;
  const peDone = items.filter((x) => x.course.category === 'pe').length;
  const genEdDone = items.filter((x) => x.course.category === 'gened').length;
  const early8 = countEarlyEightSlots(items);
  const elapsed = formatElapsed(stats.endTime - stats.startTime);
  const lotteryTotal = stats.lotteryWon + stats.lotteryLost;
  const lotteryRate = lotteryTotal > 0 ? Math.round((stats.lotteryWon / lotteryTotal) * 100) : null;

  const lines = [
    `【SJTU 抢课模拟器战绩】${mode === 'story' ? '完整还原模式' : '纯抢选极限模式'}${role === 'scripter' ? ' · 脚本工程师' : ''}`,
    `选手：${profile.name || '张三'}（${profile.studentId || '114514'}）`,
    ...(endingTitle ? [`结局：「${endingTitle}」`] : []),
    ...(titles && titles.length > 0 ? [`称号：${titles.map((t) => `[${t}]`).join(' ')}`] : []),
    `已选：${items.length} 门 / ${totalCredits.toFixed(1)} 学分 · 社区均分 ${avgRating.toFixed(2)}/5.0`,
    `构成：主修 ${majorDone}/${majorTotal} · 体育 ${peDone} · 通识 ${genEdDone} · 早八 ${early8} 节`,
    lotteryRate !== null
      ? `海选中签：${stats.lotteryWon}/${lotteryTotal}（${lotteryRate}%）`
      : '海选中签：未参与海选',
    `受苦统计：炸服 ${stats.crashCount} 次 · 踢下线 ${stats.kickoutCount} 次 · 限流 ${stats.rateLimitCount} 次 · 退课 ${stats.droppedCount} 次`,
    `耗时：${elapsed}`,
    `在线体验：https://fuckjwc-sjtu.pages.dev`,
  ];
  return lines.join('\n');
}
