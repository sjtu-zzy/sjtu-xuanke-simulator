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
    const cur = enrolledCounts[e.sectionId] ?? f.section.initialEnrolled;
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
    updatedCounts[s.id] = Math.min(cur, cap);
  }

  // Over-subscribed / full sections stay strictly closed (capacity/capacity) and hidden in the next round
  if (hideFullAfter) {
    for (const s of allSections) {
      const cap = getEffectiveCapacity(s, capacityOverrides);
      if ((enrolledCounts[s.id] ?? s.initialEnrolled) >= cap) {
        newHidden.add(s.id);
      }
    }
  }

  return { before, after, won, lost, updatedCounts, newHidden };
}
