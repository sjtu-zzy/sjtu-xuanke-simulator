export type CourseCategory = 'major' | 'pe' | 'gened';

export type GenEdModule = '人文学科' | '自然科学' | '艺术修养';

export interface TimeSlot {
  day: number; // 1 = Mon ... 7 = Sun
  start: number; // 1..14
  end: number; // 1..14
  weeks: string; // e.g. '1-16周', '1-15周(单)'
}

export interface ReviewComment {
  author: string;
  semester: string;
  stars: number;
  grade?: string;
  content: string;
}

export interface SectionReview {
  rating: number; // 0..5.0
  reviewCount: number;
  tags: string[];
  summary: {
    grading: string; // 给分与考核
    workload: string; // 任务量与考勤
    teaching: string; // 讲课质量与课堂体验
    advice: string; // 避雷点与选课建议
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
  botDemand: number; // target demand factor in lottery (e.g. 2.6 = 260% of capacity)
  botSpeed: number; // seats/sec drain tendency during live speedrun
  language: string;
  note?: string;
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
  sections: Section[];
}

export type GameMode = 'story' | 'speedrun';

export type RoundPhase =
  | 'login'
  | 'story_haixuan' // 第一轮大课海选
  | 'story_haixuan_result' // 海选放榜过渡
  | 'story_2045_crash' // 20:45 炸服名场面
  | 'story_re_haixuan_1' // 第一次海选（临时调整）
  | 'story_re_haixuan_1_result'
  | 'story_re_haixuan_2' // 第二次海选
  | 'story_re_haixuan_2_result'
  | 'story_final_grab' // 跨年夜 20:45 抢选后半阶段
  | 'speedrun_countdown' // 纯抢选极限模式 20:44:55 倒计时
  | 'speedrun_live' // 90 秒抢选
  | 'result'; // 结算战报

export interface SandboxSettings {
  lagLevel: 0 | 1 | 2; // 0 丝滑校园网, 1 正常期末周, 2 20:45 地狱土豆
  memeLevel: 0 | 1 | 2; // 0 温和写实, 1 经典交大, 2 抽象拉满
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
  variant: 'official' | 'potato' | 'runaway';
  label: string;
  breadcrumb: string;
  title: string;
  date: string;
  views: number;
  paragraphs: string[];
  signer: string;
  signDate: string;
  hasTable?: boolean;
}

export interface GameStats {
  startTime: number;
  endTime: number;
  totalClicks: number;
  droppedCount: number;
  crashCount: number;
  kickoutCount: number;
  rateLimitCount: number;
  lotteryWon: number;
  lotteryLost: number;
  conflictBlocked: number;
  f12Switched: boolean;
  noticesOpened: number;
  reviewsChecked: number;
}
