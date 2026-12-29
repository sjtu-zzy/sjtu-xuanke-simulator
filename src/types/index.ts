export type CourseCategory = 'major' | 'pe' | 'gened';

export type GenEdModule = '人文学科' | '自然科学' | '艺术修养';

export type CourseSymbol = '◇' | '●' | '▲' | '○' | '★' | '☆';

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

export type RoundPhase =
  | 'login'
  | 'story_haixuan' // 第1幕：12/16 海选
  | 'story_haixuan_result' // 第2幕：12/24 海选放榜（前后课表对比）
  | 'story_2045_crash' // 第3幕：12/28 20:45 抢选炸服名场面
  | 'story_repair_window' // 第4幕：12/29 15:50 修复窗口期（主修消失只读侦察）
  | 'story_re_haixuan_1' // 第5幕：12/29 18:00 第一次海选
  | 'story_re_haixuan_2' // 第6幕：12/30 18:00 第二次海选
  | 'story_final_grab' // 第7幕：12/31 20:45 跨年夜抢选后半阶段
  | 'speedrun_countdown' // 纯抢选极限模式 20:44:55 倒计时
  | 'speedrun_live' // 90 秒抢选
  | 'result'; // 第8幕：战报结算

export interface SandboxSettings {
  lagLevel: 0 | 1 | 2; // 0 丝滑校园网, 1 正常期末周, 2 20:45 地狱土豆
  memeLevel: 0 | 1 | 2; // 0 温和写实, 1 经典交大, 2 抽象拉满
  soundEnabled: boolean;
  tickerEnabled: boolean;
}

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
  variant: 'official' | 'potato' | 'runaway' | 'adjust';
  label: string;
  breadcrumb: string;
  title: string;
  date: string;
  views: number;
  paragraphs: string[];
  signer: string;
  signDate: string;
  hasTable?: boolean;
  tableRows?: { round: string; sub?: string; time: string }[];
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

export interface PersistentData {
  profile: StudentProfile;
  soundEnabled: boolean;
  tickerEnabled: boolean;
  totalRuns: number;
  bestAvgRating: number;
  bestCredits: number;
  unlockedAchievements: Record<string, { title: string; desc: string; firstUnlockedAt: number }>;
  titlesUnlocked: string[];
}
