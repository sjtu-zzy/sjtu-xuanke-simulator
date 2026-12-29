export type CourseCategory = 'major' | 'pe' | 'gened';

export type GenEdModule = '人文学科' | '自然科学' | '艺术修养';

export type CourseSymbol = '◇' | '●' | '▲' | '○' | '★' | '☆';

export interface TimeSlot {
  day: number; // 1 = Mon ... 7 = Sun
  start: number; // 1..14
  end: number; // 1..14
  weeks: string;
}

export interface ReviewComment {
  author: string;
  semester: string;
  stars: number;
  grade?: string;
  content: string;
}

export interface SectionReview {
  rating: number;
  reviewCount: number;
  tags: string[];
  summary: {
    grading: string;
    workload: string;
    teaching: string;
    advice: string;
  };
  comments: ReviewComment[];
}

export interface Section {
  id: string;
  courseId: string;
  sectionCode: string;
  teacher: string;
  title: string;
  timeSlots: TimeSlot[];
  timeText: string;
  location: string;
  campus: string;
  capacity: number;
  initialEnrolled: number;
  botDemand: number;
  botSpeed: number;
  language: string;
  note?: string;
  symbol?: CourseSymbol;
  review: SectionReview;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  category: CourseCategory;
  genEdModule?: GenEdModule;
  college: string;
  property: string;
  symbol?: CourseSymbol;
  sections: Section[];
}

export type GameMode = 'story' | 'speedrun';

export type LagLevel = 0 | 1 | 2;

export type RoundPhase =
  | 'start'
  | 'story_haixuan' // 12/16 海选
  | 'story_2045_crash' // 12/28 20:44:55 -> 20:45:00 炸服
  | 'story_repair_window' // 12/29 15:50 修复窗口期（主修消失只读侦察）
  | 'story_re_haixuan_1' // 12/29 18:00 第一次海选
  | 'story_re_haixuan_2' // 12/30 18:00 第二次海选
  | 'story_final_grab' // 12/31 20:45 跨年夜抢选后半阶段
  | 'speedrun_countdown'
  | 'speedrun_live'
  | 'result';

export type BrowserTabId = 'xuanke' | 'xuanke2' | 'community' | 'jwc';

export interface StudentProfile {
  name: string;
  studentId: string;
}

export type EnrollmentStatus = 'pending' | 'enrolled';

export interface Enrollment {
  sectionId: string;
  courseId: string;
  status: EnrollmentStatus;
  round: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  date: string;
  views: number;
  paragraphs: string[];
  signer: string;
  signDate: string;
  tableRows?: { round: string; sub?: string; time: string }[];
  unlockedAtAct: number; // 0 = always, 3 = after crash, 4 = after repair adjustment
}

export interface JwcOverride {
  preset: 'none' | 'potato' | 'runaway' | 'gunmu';
  customTitle?: string;
  customBody?: string;
}

export interface GameStats {
  startTime: number;
  endTime: number;
  crashCount: number;
  kickoutCount: number;
  rateLimitCount: number;
  lotteryWon: number;
  lotteryLost: number;
  droppedCount: number;
}
