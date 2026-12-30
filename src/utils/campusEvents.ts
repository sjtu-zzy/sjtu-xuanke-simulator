import { Course, Enrollment, NoticeItem, Section } from '../types';

export function getEffectiveCapacity(
  section: Section,
  overrides?: Record<string, number>
): number {
  return section.capacity + (overrides?.[section.id] ?? 0);
}

export function pickExpansionCandidate(
  courses: Course[],
  enrollments: Enrollment[],
  enrolledCounts: Record<string, number>,
  capacityOverrides?: Record<string, number>,
  rng: () => number = Math.random
): { course: Course; section: Section } | null {
  const enrolledCourseIds = new Set(enrollments.map((e) => e.courseId));
  const nearFull: { course: Course; section: Section }[] = [];
  const fallback: { course: Course; section: Section }[] = [];

  for (const c of courses) {
    if (enrolledCourseIds.has(c.id)) continue;
    for (const s of c.sections) {
      if (s.review.rating < 4.5) continue;
      const effCap = getEffectiveCapacity(s, capacityOverrides);
      const cur = enrolledCounts[s.id] ?? s.initialEnrolled;
      if (cur >= effCap - 5) {
        nearFull.push({ course: c, section: s });
      } else {
        fallback.push({ course: c, section: s });
      }
    }
  }

  const pool = nearFull.length > 0 ? nearFull : fallback;
  if (pool.length === 0) return null;
  return pool[Math.floor(rng() * pool.length)];
}

export function buildCapacityExpandNotice(
  course: Course,
  section: Section,
  delta: number,
  dateStr: string
): NoticeItem {
  return {
    id: `dynamic-expand-${section.id}`,
    title: `关于《${course.name}》教学班临时扩容的补充通知`,
    date: dateStr,
    views: 428,
    unlockedAtAct: 0,
    paragraphs: [
      '各位同学：',
      `经开课学院与教务处紧急协调，热门课程《${course.name}》（${section.teacher}，教学班 ${section.sectionCode}）已临时扩容 ${delta} 个名额。`,
      '请有选课需求的同学及时返回「自主选课」页面查询并提交选课，名额先到先得。',
    ],
    signer: '教务处',
    signDate: dateStr.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$1年$2月$3日'),
  };
}

export const NEW_YEAR_CHAT_BURST: { peerIdx: number; text: string }[] = [
  {
    peerIdx: 0,
    text: '🎉 2027 新年快乐！！别人都在跨年看烟花，只有我们还在正方教务蹲退课！',
  },
  {
    peerIdx: 3,
    text: '新年第一愿：不早八、不挂科、海选全中、土豆服务器永不 502 🙏',
  },
  {
    peerIdx: 5,
    text: '接好运！刚许完愿，等会再蹲一波好心人退排球或高数！',
  },
];
