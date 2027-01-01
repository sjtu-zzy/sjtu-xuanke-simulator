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

export type PlayerRole = 'manual' | 'scripter';

export type ChallengeGoalId = 'free' | 'gpa_king' | 'sleep_lover' | 'speed_survivor';

export interface ScriptConfig {
  threads: number;
  intervalMs: number;
  targetSectionIds: string[];
  autoRetry: boolean;
  bypassCaptcha: boolean;
  scheduledStart?: boolean;
  useProxyPool?: boolean;
  ocrAccuracy?: number;
}

export interface ScriptRunStats {
  ok: number;
  rateLimited: number;
  timeout: number;
  total: number;
}

export type CampusEventId = 'capacity_expand' | 'wifi_drop' | 'newyear_countdown';

export interface ScriptLogEntry {
  id: string;
  time: string;
  level: 'info' | 'ok' | 'warn' | 'err';
  text: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  avatar: string;
  color: string;
  text: string;
  time: string;
  isSelf?: boolean;
  isSystem?: boolean;
  intelSectionId?: string;
}

export interface EndingInfo {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tone: 'gold' | 'red' | 'blue' | 'purple';
}

export type RoundPhase =
  | 'start'
  | 'story_haixuan' // 12/16 海选
  | 'story_2045_crash' // 12/28 20:44:55 -> 20:45:00 炸服
  | 'story_repair_window' // 12/29 15:50 修复窗口期（主修消失只读侦察）
  | 'story_re_haixuan_1' // 12/29 18:00 第一次海选
  | 'story_re_haixuan_2' // 12/30 18:00 第二次海选
  | 'story_migration_eve' // 12/31 16:20 服务器迁移 -> 19:30 迁移后全员0/容量禁选
  | 'story_final_grab' // 12/31 20:45 跨年夜抢选后半阶段
  | 'speedrun_countdown'
  | 'speedrun_live'
  | 'result';

export type MigrationStage = 'migrating' | 'post_zero';

export type BrowserTabId = 'xuanke' | 'xuanke2' | 'community' | 'jwc' | 'shuiyuan';

export interface ShuiyuanPost {
  id: string;
  floor: number;
  author: string;
  avatarText: string;
  avatarColor: string;
  badge?: string;
  timeText: string;
  content: string;
  quote?: { author: string; text: string };
  baseLikes: number;
  basePotatoes: number;
  unlockStage: number; // 0=Act1, 1=Act3(12/28 20:45), 2=Act3 pause notice, 3=Act4-6(12/29-30), 4=Act7a(12/31 migration), 5=Act7b(12/31 20:45+)
  isHot?: boolean;
  isSolved?: boolean;
  isUser?: boolean;
}

export type DesktopWindowId = 'chat' | 'notepad' | 'script' | 'mail';

export type EmailFeedbackTone = 'rollback' | 'script_check' | 'fairness';

export interface EmailItem {
  id: string;
  folder: 'inbox' | 'sent';
  subject: string;
  fromName: string;
  fromEmail: string;
  toDisplay: string;
  timeText: string;
  paragraphs: string[];
  closingQuote?: string;
  unread: boolean;
  isOfficialJwcReply?: boolean;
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
  customTitle?: string;
  customBody?: string;
  customDate?: string;
  customSigner?: string;
}

export interface NetworkLogEntry {
  id: string;
  method: 'GET' | 'POST';
  url: string;
  status: number | 'failed';
  statusText: string;
  durationMs: number;
  time: string;
}

export interface ConsoleLogEntry {
  id: string;
  level: 'log' | 'warn' | 'error';
  message: string;
  time: string;
}

export interface SystemNotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  targetTab?: BrowserTabId;
}

export interface SavedSessionState {
  version: 1;
  savedAt: number;
  mode: GameMode;
  lagLevel: LagLevel;
  role?: PlayerRole;
  goalId?: ChallengeGoalId;
  notepadText?: string;
  wishlistSectionIds?: string[];
  capacityOverrides?: Record<string, number>;
  profile: StudentProfile;
  enableTutorial: boolean;
  phase: RoundPhase;
  enrolledCounts: Record<string, number>;
  hiddenFullSectionIds: string[];
  enrollments: Enrollment[];
  stats: GameStats;
  jwcActIndex: number;
  adjustNoticePublished: boolean;
  crashNoticePublished: boolean;
  crashSeconds: number;
  speedrunTimeLeft: number | null;
  emails?: EmailItem[];
  feedbackEmailSent?: boolean;
  jwcReplyDelivered?: boolean;
  migrationStage?: MigrationStage;
  nyDegradedEntered?: boolean;
  shuiyuanUserPosts?: ShuiyuanPost[];
  shuiyuanReadIds?: string[];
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
  scriptRequests?: number;
  scriptSuccesses?: number;
  serverMeltdowns?: number;
  caughtByWaf?: boolean;
  snipedFromChat?: number;
  wifiRecovered?: number;
  crashNightGrabs?: number;
  feedbackEmailSent?: boolean;
  jwcReplyReceived?: boolean;
  witnessedMigration?: boolean;
  js1Errors?: number;
  err503Count?: number;
  batchDropSnipes?: number;
  shuiyuanInteracted?: boolean;
}
