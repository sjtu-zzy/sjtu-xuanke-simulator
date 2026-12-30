import { ChallengeGoalId, Course, Enrollment, Section } from '../types';
import { countEarlyEightSlots } from '../utils/schedule';

export interface ChallengeGoalDef {
  id: ChallengeGoalId;
  name: string;
  tag: string;
  description: string;
}

export interface GoalCheckItem {
  label: string;
  done: boolean;
  detail: string;
}

export interface GoalEvaluation {
  goalId: ChallengeGoalId;
  passed: boolean;
  checklist: GoalCheckItem[];
}

export const CHALLENGE_GOALS: ChallengeGoalDef[] = [
  {
    id: 'free',
    name: '自由选课',
    tag: '休闲',
    description: '无强制目标，随缘体验海选、炸服与跨年夜抢选全流程。',
  },
  {
    id: 'gpa_king',
    name: '卷王保研流',
    tag: '高难',
    description: '社区均分 ≥ 4.5、至少 10 学分，且修读 ≥ 1 门通识课。',
  },
  {
    id: 'sleep_lover',
    name: '睡眠至上流',
    tag: '摸鱼',
    description: '0 节早八（无第 1 节起始课），且已选 ≥ 3 门课程（含 ≥ 1 门体育或通识）。',
  },
  {
    id: 'speed_survivor',
    name: '满课全勤王',
    tag: '肝帝',
    description: '总学分 ≥ 15.0，主修 ≥ 3 门，体育 ≥ 1 门，通识 ≥ 1 门。',
  },
];

export function evaluateChallengeGoal(
  goalId: ChallengeGoalId,
  enrollments: Enrollment[],
  courses: Course[]
): GoalEvaluation {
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
  const early8 = countEarlyEightSlots(items);
  const majorCount = new Set(items.filter((x) => x.course.category === 'major').map((x) => x.course.id)).size;
  const peCount = items.filter((x) => x.course.category === 'pe').length;
  const genEdCount = items.filter((x) => x.course.category === 'gened').length;

  let checklist: GoalCheckItem[] = [];

  switch (goalId) {
    case 'gpa_king':
      checklist = [
        {
          label: '社区均分 ≥ 4.50',
          done: items.length > 0 && avgRating >= 4.5,
          detail: `当前 ${items.length > 0 ? avgRating.toFixed(2) : '0.00'} / 4.50`,
        },
        {
          label: '已选总学分 ≥ 10.0',
          done: totalCredits >= 10,
          detail: `当前 ${totalCredits.toFixed(1)} / 10.0`,
        },
        {
          label: '通识课程 ≥ 1 门',
          done: genEdCount >= 1,
          detail: `当前 ${genEdCount} / 1`,
        },
      ];
      break;
    case 'sleep_lover':
      checklist = [
        {
          label: '早八节数为 0',
          done: early8 === 0,
          detail: `当前 ${early8} 节`,
        },
        {
          label: '已选课程 ≥ 3 门',
          done: items.length >= 3,
          detail: `当前 ${items.length} / 3`,
        },
        {
          label: '体育或通识 ≥ 1 门',
          done: peCount + genEdCount >= 1,
          detail: `当前体育 ${peCount} + 通识 ${genEdCount}`,
        },
      ];
      break;
    case 'speed_survivor':
      checklist = [
        {
          label: '已选总学分 ≥ 15.0',
          done: totalCredits >= 15,
          detail: `当前 ${totalCredits.toFixed(1)} / 15.0`,
        },
        {
          label: '主修课程 ≥ 3 门',
          done: majorCount >= 3,
          detail: `当前 ${majorCount} / 3`,
        },
        {
          label: '体育课程 ≥ 1 门',
          done: peCount >= 1,
          detail: `当前 ${peCount} / 1`,
        },
        {
          label: '通识课程 ≥ 1 门',
          done: genEdCount >= 1,
          detail: `当前 ${genEdCount} / 1`,
        },
      ];
      break;
    case 'free':
    default:
      checklist = [
        {
          label: '至少选入 1 门课程',
          done: items.length >= 1,
          detail: `当前 ${items.length} 门 / ${totalCredits.toFixed(1)} 学分`,
        },
        {
          label: '体验体育或通识课程（可选）',
          done: peCount + genEdCount >= 1,
          detail: `体育 ${peCount} · 通识 ${genEdCount}`,
        },
      ];
      break;
  }

  return {
    goalId,
    passed: checklist.every((c) => c.done),
    checklist,
  };
}
