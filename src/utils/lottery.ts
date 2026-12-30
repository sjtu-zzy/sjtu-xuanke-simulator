import { Course, Enrollment, Section } from '../types';
import { getEffectiveCapacity } from './campusEvents';

export interface LotteryRoundInput {
  enrollments: Enrollment[];
  enrolledCounts: Record<string, number>;
  hiddenFullSections: Set<string>;
  courses: Course[];
  allSections: Section[];
  hideFullAfter: boolean;
  capacityOverrides?: Record<string, number>;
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
    capacityOverrides,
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
    const cap = getEffectiveCapacity(f.section, capacityOverrides);
    const prob = cur <= cap ? 1 : cap / cur;
    if (rng() <= prob) {
      after.push({ ...e, status: 'enrolled' });
      won.push(`${f.course.name}（${f.section.teacher}）`);
    } else {
      lost.push(`${f.course.name}（${f.section.teacher}）`);
    }
  }

  // Lottery trims over-subscribed classes back to capacity after odds are resolved
  for (const s of allSections) {
    const cur = updatedCounts[s.id] ?? s.initialEnrolled;
    const cap = getEffectiveCapacity(s, capacityOverrides);
    if (cur > cap) {
      updatedCounts[s.id] = cap;
    }
  }

  if (hideFullAfter) {
    for (const s of allSections) {
      const cap = getEffectiveCapacity(s, capacityOverrides);
      if ((enrolledCounts[s.id] ?? s.initialEnrolled) >= cap) {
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
          const cap = getEffectiveCapacity(openSec, capacityOverrides);
          newHidden.delete(openSec.id);
          if ((updatedCounts[openSec.id] ?? openSec.initialEnrolled) >= cap) {
            updatedCounts[openSec.id] = Math.max(0, cap - 6);
          }
          keptGenEd += 1;
        }
        continue;
      }
      if (c.category !== 'major' && c.category !== 'pe') continue;
      if (after.some((e) => e.courseId === c.id)) continue;
      const lowest = [...c.sections].sort((a, b) => a.review.rating - b.review.rating)[0];
      if (lowest) {
        const cap = getEffectiveCapacity(lowest, capacityOverrides);
        newHidden.delete(lowest.id);
        if ((updatedCounts[lowest.id] ?? lowest.initialEnrolled) >= cap) {
          updatedCounts[lowest.id] = Math.max(0, cap - 8);
        }
      }
    }
  }

  return { before, after, won, lost, updatedCounts, newHidden };
}
