import { Course, Enrollment, Section } from '../types';

export interface LotteryRoundInput {
  enrollments: Enrollment[];
  enrolledCounts: Record<string, number>;
  hiddenFullSections: Set<string>;
  courses: Course[];
  allSections: Section[];
  hideFullAfter: boolean;
  rng?: () => number;
}

export interface LotteryRoundResult {
  before: Enrollment[];
  after: Enrollment[];
  won: string[];
  lost: string[];
  updatedCounts: Record<string, number>;
  newHidden: Set<string>;
}

export function runLotteryRound(input: LotteryRoundInput): LotteryRoundResult {
  const {
    enrollments,
    enrolledCounts,
    hiddenFullSections,
    courses,
    allSections,
    hideFullAfter,
    rng = Math.random,
  } = input;

  const findSec = (sectionId: string) => {
    for (const c of courses) {
      const s = c.sections.find((sec) => sec.id === sectionId);
      if (s) return { course: c, section: s };
    }
    return undefined;
  };

  const before = [...enrollments];
  const after: Enrollment[] = [];
  const won: string[] = [];
  const lost: string[] = [];
  const newHidden = new Set(hiddenFullSections);
  const updatedCounts = { ...enrolledCounts };

  for (const e of enrollments) {
    if (e.status === 'enrolled') {
      after.push(e);
      continue;
    }
    const f = findSec(e.sectionId);
    if (!f) continue;
    const cur = updatedCounts[e.sectionId] ?? f.section.initialEnrolled;
    const prob = cur <= f.section.capacity ? 1 : f.section.capacity / cur;
    if (rng() <= prob) {
      after.push({ ...e, status: 'enrolled' });
      won.push(`${f.course.name}（${f.section.teacher}）`);
    } else {
      lost.push(`${f.course.name}（${f.section.teacher}）`);
    }
  }

  if (hideFullAfter) {
    for (const s of allSections) {
      if ((updatedCounts[s.id] ?? s.initialEnrolled) >= s.capacity) {
        newHidden.add(s.id);
      }
    }
    let keptGenEd = 0;
    for (const c of courses) {
      if (c.category === 'gened') {
        if (keptGenEd >= 2) continue;
        if (after.some((e) => e.courseId === c.id)) continue;
        const openSec = c.sections[0];
        if (openSec) {
          newHidden.delete(openSec.id);
          if ((updatedCounts[openSec.id] ?? 0) >= openSec.capacity) {
            updatedCounts[openSec.id] = Math.max(0, openSec.capacity - 6);
          }
          keptGenEd += 1;
        }
        continue;
      }
      if (c.category !== 'major' && c.category !== 'pe') continue;
      if (after.some((e) => e.courseId === c.id)) continue;
      const lowest = [...c.sections].sort((a, b) => a.review.rating - b.review.rating)[0];
      if (lowest) {
        newHidden.delete(lowest.id);
        if ((updatedCounts[lowest.id] ?? 0) >= lowest.capacity) {
          updatedCounts[lowest.id] = Math.max(0, lowest.capacity - 8);
        }
      }
    }
  }

  return { before, after, won, lost, updatedCounts, newHidden };
}
