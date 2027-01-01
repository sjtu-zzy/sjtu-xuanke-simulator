import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrowserTabId,
  CampusEventId,
  ChallengeGoalId,
  ChatMessage,
  ConsoleLogEntry,
  Course,
  CourseCategory,
  EmailFeedbackTone,
  EmailItem,
  Enrollment,
  GameMode,
  GameStats,
  JwcOverride,
  LagLevel,
  MigrationStage,
  NetworkLogEntry,
  NoticeItem,
  PlayerRole,
  RoundPhase,
  SavedSessionState,
  ScriptConfig,
  ScriptLogEntry,
  ScriptRunStats,
  Section,
  ShuiyuanPost,
  StudentProfile,
  SystemNotificationItem,
} from './types';
import { ALL_SECTIONS, COURSES, findSection } from './data/courses';
import {
  createInitialEmails,
  createJwcReplyEmail,
  createPlayerFeedbackEmail,
} from './data/emails';
import { JWC_NOTICES } from './data/notices';
import {
  getShuiyuanUnlockStage,
  SHUIYUAN_POSTS,
  SHUIYUAN_PRE_TOPIC_META,
  SHUIYUAN_TOPIC_META,
} from './data/shuiyuan';
import { evaluateChallengeGoal } from './data/challenges';
import { hasTimeOverlap } from './utils/schedule';
import { runLotteryRound } from './utils/lottery';
import { buildCrashDeck, CrashOutcome, rollNoticeTargetSec } from './utils/crashDeck';
import { computeScriptTickMetrics } from './utils/scriptEngine';
import {
  buildCapacityExpandNotice,
  getEffectiveCapacity,
  NEW_YEAR_CHAT_BURST,
  pickExpansionCandidate,
} from './utils/campusEvents';
import { evaluateEndingAndTitles } from './utils/achievements';
import {
  clearCollection,
  loadCollection,
  PlayerCollectionState,
  recordRunToCollection,
  saveCollection,
} from './utils/collection';
import {
  isSoundMuted,
  playAlert,
  playCelebrate,
  playClick,
  playError,
  playNotify,
  playSuccess,
  toggleSoundMuted,
} from './utils/sound';
import { clearSession, loadSession, saveSession } from './utils/storage';
import { StartScreen } from './components/StartScreen';
import { BrowserChrome } from './components/BrowserChrome';
import { DevToolsPanel } from './components/DevToolsPanel';
import { DesktopWindowId, WindowsTaskbar } from './components/WindowsTaskbar';
import { ScriptTerminalWindow } from './components/ScriptTerminalWindow';
import { ChatGroupWindow } from './components/ChatGroupWindow';
import { MailClientWindow } from './components/MailClientWindow';
import { NotepadWindow } from './components/NotepadWindow';
import { CollectionModal } from './components/CollectionModal';
import { JAccountPage } from './components/JAccountPage';
import { ServerMigrationPage } from './components/ServerMigrationPage';
import { DegradedPortalHome } from './components/DegradedPortalHome';
import { CoursePortal, CrashPortalMode } from './components/CoursePortal';
import { CommunityTab } from './components/CommunityTab';
import { JwcTab } from './components/JwcTab';
import { ShuiyuanTab } from './components/ShuiyuanTab';
import { ChaosOverlay, ChaosState } from './components/ChaosOverlay';
import { ComparisonModal } from './components/ComparisonModal';
import { PrintTimetableSheet, ResultReport } from './components/ResultReport';
import { getTutorialSteps, TutorialOverlay } from './components/TutorialOverlay';
import { exportTimetablePng } from './utils/exportTimetable';

const URL_MAP: Record<string, string> = {
  login: 'https://i.sjtu.edu.cn/xtgl/login_slogin.html',
  kickout: 'https://i.sjtu.edu.cn/xtgl/login_slogin.html?kickout=1',
  timeout: 'https://i.sjtu.edu.cn/xtgl/login_slogin.html?timeout=1',
  xuanke: 'https://i.sjtu.edu.cn/xsxk/zzxkyzb_cxZzxkYzbIndex.html?gnmkdm=N253512&layout=default',
  community: 'https://course.sjtu.plus/',
  jwc: 'https://www.jwc.sjtu.edu.cn/content.jsp?urltype=news.NewsContentUrl&wbtreeid=1222&wbnewsid=138561',
  shuiyuan: SHUIYUAN_TOPIC_META.url,
};

const createInitialCounts = (mode: GameMode): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const s of ALL_SECTIONS) {
    if (mode === 'story') {
      counts[s.id] = s.initialEnrolled;
    } else {
      const target = Math.max(
        1,
        Math.min(s.capacity - 1, Math.round(s.capacity * (0.45 + Math.random() * 0.4)))
      );
      counts[s.id] = s.review.rating >= 4.7 ? Math.max(target, s.capacity - 4) : target;
    }
  }
  return counts;
};

const createEmptyStats = (): GameStats => ({
  startTime: Date.now(),
  endTime: Date.now(),
  crashCount: 0,
  kickoutCount: 0,
  rateLimitCount: 0,
  lotteryWon: 0,
  lotteryLost: 0,
  droppedCount: 0,
  scriptRequests: 0,
  scriptSuccesses: 0,
  serverMeltdowns: 0,
  caughtByWaf: false,
  snipedFromChat: 0,
  wifiRecovered: 0,
  crashNightGrabs: 0,
  feedbackEmailSent: false,
  jwcReplyReceived: false,
  witnessedMigration: false,
  js1Errors: 0,
  err503Count: 0,
  batchDropSnipes: 0,
  shuiyuanInteracted: false,
});

const createEmptyScriptRunStats = (): ScriptRunStats => ({
  ok: 0,
  rateLimited: 0,
  timeout: 0,
  total: 0,
});

const CHAT_PEERS = [
  { sender: '熬夜等开闸', avatar: '熬', color: '#2563eb' },
  { sender: '闵行电瓶车神', avatar: '电', color: '#16a34a' },
  { sender: '东中院迷路哥', avatar: '东', color: '#d97706' },
  { sender: '高数救命啊', avatar: '数', color: '#9333ea' },
  { sender: '土豆观察员', avatar: '土', color: '#dc2626' },
  { sender: '早八绝缘体', avatar: '睡', color: '#0891b2' },
];

const DEFAULT_SCRIPT_CONFIG: ScriptConfig = {
  threads: 2,
  intervalMs: 1200,
  targetSectionIds: ['math-calc-01', 'pe-volleyball-01'],
  autoRetry: true,
  bypassCaptcha: false,
  scheduledStart: false,
  useProxyPool: true,
  ocrAccuracy: 85,
};

const nowTimeStr = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
    2,
    '0'
  )}:${String(d.getSeconds()).padStart(2, '0')}`;
};

const formatClockSec = (baseSec: number, delta: number) => {
  const totalSec = (baseSec + delta) % 86400;
  const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
};

interface LotteryModalData {
  title: string;
  before: Enrollment[];
  after: Enrollment[];
  won: string[];
  lost: string[];
  nextPhase: RoundPhase;
  nextLabel: string;
  nextTransition?: string;
}

export default function App() {
  const [savedSession, setSavedSession] = useState<SavedSessionState | null>(() => loadSession());
  const [mode, setMode] = useState<GameMode>('story');
  const [role, setRole] = useState<PlayerRole>('manual');
  const [goalId, setGoalId] = useState<ChallengeGoalId>('free');
  const [lagLevel, setLagLevel] = useState<LagLevel>(1);
  const [profile, setProfile] = useState<StudentProfile>({ name: '张三', studentId: '114514' });
  const [enableTutorial, setEnableTutorial] = useState(true);

  // Floating desktop app windows (taskbar-launched, zero clutter inside Zhengfang)
  const [openWindows, setOpenWindows] = useState<Record<DesktopWindowId, boolean>>({
    chat: false,
    notepad: false,
    mail: false,
    script: false,
  });
  const [windowOrder, setWindowOrder] = useState<DesktopWindowId[]>([
    'notepad',
    'chat',
    'mail',
    'script',
  ]);
  const [emails, setEmails] = useState<EmailItem[]>([]);
  const [feedbackEmailSent, setFeedbackEmailSent] = useState<boolean>(false);
  const [jwcReplyDelivered, setJwcReplyDelivered] = useState<boolean>(false);
  const [notepadText, setNotepadText] = useState<string>('');
  const [wishlistSectionIds, setWishlistSectionIds] = useState<string[]>([]);
  const [capacityOverrides, setCapacityOverrides] = useState<Record<string, number>>({});
  const [dynamicNotices, setDynamicNotices] = useState<NoticeItem[]>([]);
  const [usingHotspot, setUsingHotspot] = useState<boolean>(false);
  const [soundMuted, setSoundMuted] = useState<boolean>(() => isSoundMuted());
  const [collection, setCollection] = useState<PlayerCollectionState>(() => loadCollection());
  const [collectionModalOpen, setCollectionModalOpen] = useState<boolean>(false);
  const [lastRunUnlock, setLastRunUnlock] = useState<{ ending: boolean; titles: string[] }>({
    ending: false,
    titles: [],
  });
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatUnread, setChatUnread] = useState<number>(0);
  const [portalFocusTarget, setPortalFocusTarget] = useState<{
    courseId: string;
    category: CourseCategory;
    nonce: number;
  } | null>(null);

  // Script sandbox state (pure local simulation, zero real network calls)
  const [scriptConfig, setScriptConfig] = useState<ScriptConfig>(DEFAULT_SCRIPT_CONFIG);
  const [scriptRunning, setScriptRunning] = useState<boolean>(false);
  const [serverLoad, setServerLoad] = useState<number>(12);
  const [wafRisk, setWafRisk] = useState<number>(0);
  const [scriptLogs, setScriptLogs] = useState<ScriptLogEntry[]>([]);
  const [scriptRunStats, setScriptRunStats] = useState<ScriptRunStats>(createEmptyScriptRunStats);
  const [wafArrestModal, setWafArrestModal] = useState<boolean>(false);
  const [acceptedWafInterview, setAcceptedWafInterview] = useState<boolean>(false);

  const [phase, setPhase] = useState<RoundPhase>('start');
  const [activeTab, setActiveTab] = useState<BrowserTabId>('xuanke');
  const [hasSecondXuankeTab, setHasSecondXuankeTab] = useState(false);
  const [loggedInTab, setLoggedInTab] = useState<'none' | 'xuanke' | 'xuanke2'>('none');
  const [kickedTabs, setKickedTabs] = useState<{ xuanke: boolean; xuanke2: boolean }>({
    xuanke: false,
    xuanke2: false,
  });

  // Per-tab Back/Forward history stacks for community & jwc
  const [communityHistory, setCommunityHistory] = useState<(string | null)[]>([null]);
  const [communityIdx, setCommunityIdx] = useState(0);
  const [jwcHistory, setJwcHistory] = useState<(string | null)[]>([null]);
  const [jwcIdx, setJwcIdx] = useState(0);

  // DevTools & live logs
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const [jwcOverride, setJwcOverride] = useState<JwcOverride>({
    customTitle: '',
    customBody: '',
    customDate: '',
    customSigner: '',
  });
  const [networkLogs, setNetworkLogs] = useState<NetworkLogEntry[]>([]);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLogEntry[]>([]);
  const [jwcActIndex, setJwcActIndex] = useState(1);
  const [jwcUnread, setJwcUnread] = useState(false);
  const [shuiyuanUserPosts, setShuiyuanUserPosts] = useState<ShuiyuanPost[]>([]);
  const [shuiyuanReadIds, setShuiyuanReadIds] = useState<string[]>([]);
  const [batchDropCount, setBatchDropCount] = useState<number>(0);
  const [crashNoticeAtSec, setCrashNoticeAtSec] = useState<number>(0);
  const [nyDegradedEntered, setNyDegradedEntered] = useState(false);
  const [creditsGlitchZero, setCreditsGlitchZero] = useState(false);

  const [enrolledCounts, setEnrolledCounts] = useState<Record<string, number>>(() =>
    createInitialCounts('story')
  );
  const [hiddenFullSections, setHiddenFullSections] = useState<Set<string>>(new Set());
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [stats, setStats] = useState<GameStats>(createEmptyStats);

  const [toast, setToast] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(
    null
  );
  const [sysToast, setSysToast] = useState<{
    title: string;
    body: string;
    targetTab?: BrowserTabId;
    targetWindow?: DesktopWindowId;
  } | null>(null);
  const [notifications, setNotifications] = useState<SystemNotificationItem[]>([]);
  const [chaos, setChaos] = useState<ChaosState>({ type: 'none' });
  const [chaosScope, setChaosScope] = useState<'all' | 'xuanke' | 'xuanke2'>('all');
  const [crashPortalMode, setCrashPortalMode] = useState<CrashPortalMode>('not_open');
  const [portalFrozen, setPortalFrozen] = useState(false);
  const [ghostSectionId, setGhostSectionId] = useState<string | null>(null);
  const [sessionDroppedTabs, setSessionDroppedTabs] = useState<{
    xuanke: boolean;
    xuanke2: boolean;
  }>({ xuanke: false, xuanke2: false });
  const [loginError, setLoginError] = useState<string | null>(null);
  const [crashSeconds, setCrashSeconds] = useState(0);
  const [finalGrabSeconds, setFinalGrabSeconds] = useState(0);
  const [crashNoticePublished, setCrashNoticePublished] = useState(false);
  const [adjustNoticePublished, setAdjustNoticePublished] = useState(false);
  const [migrationStage, setMigrationStage] = useState<MigrationStage>('migrating');
  const [migrationCountdown, setMigrationCountdown] = useState<number>(51);
  const [migrationRefreshing, setMigrationRefreshing] = useState<boolean>(false);

  const [lotteryModal, setLotteryModal] = useState<LotteryModalData | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [showTimetableModal, setShowTimetableModal] = useState(false);
  const [timetableExported, setTimetableExported] = useState(false);
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);
  const [phaseGuideDismissed, setPhaseGuideDismissed] = useState(false);
  const [transitionText, setTransitionText] = useState<string | null>(null);
  const [speedrunTimeLeft, setSpeedrunTimeLeft] = useState<number | null>(null);

  const clickTimesRef = useRef<number[]>([]);
  const phaseGenRef = useRef(0);
  const crashReqGenRef = useRef(0);
  const crashDeckRef = useRef<CrashOutcome[]>([]);
  const crashNoticeTargetSecRef = useRef<number>(95);
  const enrolledCountsRef = useRef(enrolledCounts);
  const capacityOverridesRef = useRef(capacityOverrides);
  const hiddenFullSectionsRef = useRef(hiddenFullSections);
  const enrollmentsRef = useRef(enrollments);
  const activeTabRef = useRef(activeTab);
  const loggedInTabRef = useRef(loggedInTab);
  const openWindowsRef = useRef(openWindows);
  const phaseRef = useRef(phase);
  const crashNoticePublishedRef = useRef(crashNoticePublished);
  const crashSecondsRef = useRef(crashSeconds);
  const scriptConfigRef = useRef(scriptConfig);
  const serverLoadRef = useRef(serverLoad);
  const wafRiskRef = useRef(wafRisk);
  const chaosRef = useRef(chaos);
  const wafArrestModalRef = useRef(wafArrestModal);
  const feedbackEmailSentRef = useRef(feedbackEmailSent);
  const feedbackSentInReHaixuan2Ref = useRef(false);
  const jwcReplyDeliveredRef = useRef(jwcReplyDelivered);
  const crashNightGrabsRef = useRef(stats.crashNightGrabs ?? 0);
  const migrationStageRef = useRef(migrationStage);
  const migrationRefreshCountRef = useRef<number>(0);
  const profileRef = useRef(profile);
  const roleRef = useRef(role);
  const intelSectionIdsRef = useRef<Set<string>>(new Set());
  const batchDropSectionIdsRef = useRef<Set<string>>(new Set());
  const creditsGlitchTriggeredRef = useRef<boolean>(false);
  const triggeredEventsRef = useRef<Set<CampusEventId>>(new Set());
  const wasArmedBeforeOpenRef = useRef<boolean>(false);
  const recordedResultGenRef = useRef<number>(-1);
  const lastChatPhaseRef = useRef<string>('');
  const handleBrowserReloadRef = useRef<() => void>(() => {});
  const logSeqRef = useRef(0);

  enrolledCountsRef.current = enrolledCounts;
  capacityOverridesRef.current = capacityOverrides;
  hiddenFullSectionsRef.current = hiddenFullSections;
  enrollmentsRef.current = enrollments;
  activeTabRef.current = activeTab;
  loggedInTabRef.current = loggedInTab;
  openWindowsRef.current = openWindows;
  phaseRef.current = phase;
  crashNoticePublishedRef.current = crashNoticePublished;
  crashSecondsRef.current = crashSeconds;
  scriptConfigRef.current = scriptConfig;
  serverLoadRef.current = serverLoad;
  wafRiskRef.current = wafRisk;
  chaosRef.current = chaos;
  wafArrestModalRef.current = wafArrestModal;
  feedbackEmailSentRef.current = feedbackEmailSent;
  jwcReplyDeliveredRef.current = jwcReplyDelivered;
  crashNightGrabsRef.current = stats.crashNightGrabs ?? 0;
  migrationStageRef.current = migrationStage;
  profileRef.current = profile;
  roleRef.current = role;

  const hasActiveSession =
    loggedInTab === 'xuanke' || (loggedInTab === 'xuanke2' && hasSecondXuankeTab);

  const logConsole = useCallback((level: 'log' | 'warn' | 'error', message: string) => {
    logSeqRef.current += 1;
    const entry: ConsoleLogEntry = {
      id: `c-${logSeqRef.current}`,
      level,
      message,
      time: nowTimeStr(),
    };
    setConsoleLogs((prev) => [entry, ...prev].slice(0, 80));
  }, []);

  const logNetwork = useCallback(
    (
      method: 'GET' | 'POST',
      url: string,
      status: number | 'failed',
      statusText: string,
      durationMs: number
    ) => {
      logSeqRef.current += 1;
      const entry: NetworkLogEntry = {
        id: `n-${logSeqRef.current}`,
        method,
        url,
        status,
        statusText,
        durationMs: Math.round(durationMs),
        time: nowTimeStr(),
      };
      setNetworkLogs((prev) => [entry, ...prev].slice(0, 60));
    },
    []
  );

  const pushScriptLog = useCallback((level: ScriptLogEntry['level'], text: string) => {
    logSeqRef.current += 1;
    const entry: ScriptLogEntry = {
      id: `sl-${logSeqRef.current}`,
      time: nowTimeStr(),
      level,
      text,
    };
    setScriptLogs((prev) => [...prev, entry].slice(-80));
  }, []);

  const pushChatMessage = useCallback(
    (msg: Omit<ChatMessage, 'id' | 'time'> & { time?: string }) => {
      logSeqRef.current += 1;
      const entry: ChatMessage = {
        ...msg,
        id: `chat-${logSeqRef.current}`,
        time: msg.time ?? nowTimeStr(),
      };
      setChatMessages((prev) => [...prev, entry].slice(-80));
      if (!openWindowsRef.current.chat && !msg.isSelf) {
        setChatUnread((u) => u + 1);
      }
    },
    []
  );

  const pushPeerMessage = useCallback(
    (text: string, opts?: { peerIdx?: number; intelSectionId?: string }) => {
      const peer =
        CHAT_PEERS[
          opts?.peerIdx !== undefined
            ? opts.peerIdx % CHAT_PEERS.length
            : Math.floor(Math.random() * CHAT_PEERS.length)
        ];
      pushChatMessage({
        sender: peer.sender,
        avatar: peer.avatar,
        color: peer.color,
        text,
        intelSectionId: opts?.intelSectionId,
      });
    },
    [pushChatMessage]
  );

  const focusWindow = useCallback((win: DesktopWindowId) => {
    setWindowOrder((prev) => [...prev.filter((w) => w !== win), win]);
  }, []);

  const openFloatingWindow = useCallback(
    (win: DesktopWindowId) => {
      if (win === 'chat') setChatUnread(0);
      setOpenWindows((prev) =>
        typeof window !== 'undefined' && window.innerWidth <= 768
          ? {
              chat: win === 'chat',
              notepad: win === 'notepad',
              mail: win === 'mail',
              script: win === 'script',
            }
          : { ...prev, [win]: true }
      );
      focusWindow(win);
    },
    [focusWindow]
  );

  const toggleWindow = useCallback(
    (win: DesktopWindowId) => {
      setOpenWindows((prev) => {
        const nextOpen = !prev[win];
        if (nextOpen) {
          focusWindow(win);
          if (win === 'chat') setChatUnread(0);
          if (typeof window !== 'undefined' && window.innerWidth <= 768) {
            return {
              chat: win === 'chat',
              notepad: win === 'notepad',
              mail: win === 'mail',
              script: win === 'script',
            };
          }
        }
        return { ...prev, [win]: nextOpen };
      });
    },
    [focusWindow]
  );

  const handleToggleWishlist = useCallback((secId: string) => {
    playClick();
    setWishlistSectionIds((prev) =>
      prev.includes(secId) ? prev.filter((id) => id !== secId) : [...prev, secId]
    );
  }, []);

  const handleJumpToPortal = useCallback(
    (secId?: string) => {
      setActiveTab(
        loggedInTabRef.current === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke'
      );
      if (typeof window !== 'undefined' && window.innerWidth <= 768) {
        setOpenWindows({ chat: false, notepad: false, mail: false, script: false });
      }
      if (secId) {
        const info = findSection(secId);
        if (info) {
          setPortalFocusTarget({
            courseId: info.course.id,
            category: info.course.category,
            nonce: Date.now(),
          });
        }
      }
    },
    [hasSecondXuankeTab]
  );

  const handleSyncWishlistToScript = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const merged = Array.from(new Set([...scriptConfigRef.current.targetSectionIds, ...ids]));
      const next: ScriptConfig = { ...scriptConfigRef.current, targetSectionIds: merged };
      scriptConfigRef.current = next;
      setScriptConfig(next);
      setOpenWindows((prev) =>
        typeof window !== 'undefined' && window.innerWidth <= 768
          ? { chat: false, notepad: false, mail: false, script: true }
          : { ...prev, script: true }
      );
      focusWindow('script');
      pushScriptLog('info', `[INFO] 已从记事本同步 ${ids.length} 个备选教学班到 TARGETS`);
      playNotify();
    },
    [focusWindow, pushScriptLog]
  );

  const handleToggleMute = useCallback(() => {
    const next = toggleSoundMuted();
    setSoundMuted(next);
    if (!next) playClick();
  }, []);

  const handleSendChatMessage = useCallback(
    (text: string) => {
      pushChatMessage({
        sender: profile.name || '张三',
        avatar: (profile.name || '我').slice(0, 1),
        color: '#8b1e24',
        text,
        isSelf: true,
      });
      const gen = phaseGenRef.current;
      const replyDelay = 800 + Math.random() * 900;
      window.setTimeout(() => {
        if (phaseGenRef.current !== gen) return;
        if (phaseRef.current === 'start' || phaseRef.current === 'result') return;
        let reply = '真实，我已经准备好跟土豆服务器共存亡了。';
        if (text.includes('502') || text.includes('卡') || text.includes('504') || text.includes('炸')) {
          reply = '我也卡白屏了！教务处的土豆怕不是被烤熟了，刷新半天全是 502。';
        } else if (text.includes('脚本') || text.includes('DDOS') || text.includes('挂')) {
          reply =
            role === 'scripter'
              ? '真有脚本狗在 64 线程冲啊！等等，这群里不会有人正在开 grab_course.py 吧？'
              : '绝逼有人写脚本死循环 POST 了！建议直接查 IP 送教务处写检讨！';
        } else if (text.includes('让课') || text.includes('感谢') || text.includes('捡漏')) {
          reply = '接好运！哪个好心大哥待会退个体育排球或者宋浩高数救救孩子。';
        } else if (text.includes('通识') || text.includes('点名') || text.includes('水课')) {
          reply = '可以切去旁边的 SJTU 选课社区看一眼评分，别选成雷课了！';
        } else if (text.includes('早八')) {
          reply = '早八？那是给大一勇士上的，我这学期誓死守护 10 点起床。';
        } else if (text.includes('祝一切顺利')) {
          reply = '祝一切顺利！教务处公文文学满分，我直接背诵全文。';
        } else if (text.includes('证据')) {
          reply = '“现有证据和技术手段尚不足以鉴别”——以后这句就是我的签名档了！';
        } else if (text.includes('回滚')) {
          reply = '回滚是不可能回滚的，这辈子都不可能回滚的，只能再海选两次这样子。';
        } else if (text.includes('迁移')) {
          reply = '我这边也在「服务器正在迁移中」转圈呢！跨年前四小时搬家真有你的。';
        } else if (text.includes('禁选') || text.includes('0/')) {
          reply = '全员 0/容量 加一排红字「禁选」，我已选的课旁边都写的 0/55 蓝字已选，笑不活了。';
        } else if (text.includes('JS-1')) {
          reply = '我也弹 JS-1 了！前端校验令牌比我期末卷面还玄学，点确定继续冲！';
        } else if (text.includes('503')) {
          reply = '推荐 503 这门课，老师叫 Service Temporarily Unavailable，据说 12 月 32 号点名。';
        } else if (text.includes('放课')) {
          reply = '别眨眼！教务处刚才又集中放了几波退课名额，盯紧群聊卡片！';
        } else if (text.includes('滚木')) {
          reply = '水源 1600 楼全是“前端都滚木了”，阿姆斯特朗都登不上 i.sjtu.edu.cn。';
        } else if (text.includes('AI')) {
          reply = '主修多出一排全员红字「禁选」的 AI 课，教务处已经进入眼神选课时代了。';
        }
        pushPeerMessage(reply);
      }, replyDelay);
    },
    [profile.name, pushChatMessage, pushPeerMessage, role]
  );

  const pushSystemNotification = useCallback(
    (
      title: string,
      body: string,
      targetTab: BrowserTabId = 'jwc',
      targetWindow?: DesktopWindowId
    ) => {
      logSeqRef.current += 1;
      const item: SystemNotificationItem = {
        id: `sn-${logSeqRef.current}`,
        title,
        body,
        time: nowTimeStr(),
        read: false,
        targetTab: targetWindow ? undefined : targetTab,
      };
      setNotifications((prev) => [item, ...prev].slice(0, 20));
      setSysToast({
        title,
        body,
        targetTab: targetWindow ? undefined : targetTab,
        targetWindow,
      });
      playNotify();
    },
    []
  );

  const handleSelectEmail = useCallback((emailId: string) => {
    setEmails((prev) =>
      prev.map((e) => (e.id === emailId ? { ...e, unread: false } : e))
    );
  }, []);

  const handleSendFeedbackEmail = useCallback(
    (tone: EmailFeedbackTone) => {
      if (feedbackEmailSentRef.current || jwcReplyDeliveredRef.current) return;
      feedbackEmailSentRef.current = true;
      if (phaseRef.current === 'story_re_haixuan_2') {
        feedbackSentInReHaixuan2Ref.current = true;
      }
      setFeedbackEmailSent(true);
      setStats((s) => ({ ...s, feedbackEmailSent: true }));
      const timeText =
        phaseRef.current === 'story_repair_window'
          ? adjustNoticePublished
            ? '2026年12月29日 下午 4:10'
            : '2026年12月29日 下午 3:50'
          : phaseRef.current === 'story_re_haixuan_1'
          ? '2026年12月29日 下午 6:18'
          : '2026年12月30日 下午 6:12';
      const sentMail = createPlayerFeedbackEmail(profileRef.current, tone, timeText);
      setEmails((prev) => (prev.some((e) => e.id === sentMail.id) ? prev : [sentMail, ...prev]));
      playSuccess();
      logConsole('log', '[邮箱] 已向教务处发送反馈邮件');
      pushPeerMessage('有人给教务处发邮件要求回滚28日晚记录了，坐等回复！', { peerIdx: 1 });
    },
    [adjustNoticePublished, logConsole, pushPeerMessage]
  );

  const deliverJwcReply = useCallback(() => {
    if (jwcReplyDeliveredRef.current) return;
    jwcReplyDeliveredRef.current = true;
    setJwcReplyDelivered(true);
    setStats((s) => ({ ...s, jwcReplyReceived: true }));
    const hadGrab = crashNightGrabsRef.current > 0;
    const replyMail = createJwcReplyEmail(profileRef.current, {
      directReply: feedbackEmailSentRef.current,
      hadCrashNightGrab: hadGrab,
      isScripter: roleRef.current === 'scripter',
    });
    setEmails((prev) => (prev.some((e) => e.id === replyMail.id) ? prev : [replyMail, ...prev]));
    pushSystemNotification(
      '海上浇透大学交大邮箱',
      '收到新邮件：Re: 关于建议回滚12月28日晚异常抢选结果的反馈 — 点击打开邮箱查看',
      'jwc',
      'mail'
    );
    logConsole('warn', '[邮箱] 收到教务处 12/30 19:31 回复邮件（祝一切顺利！）');
    pushPeerMessage(
      '卧槽！教务处回邮件了：“28日晚确有极少数选课成功记录，但现有证据和技术手段尚不足以鉴别是否使用异常手段……”',
      { peerIdx: 4 }
    );
    const gen = phaseGenRef.current;
    window.setTimeout(() => {
      if (phaseGenRef.current !== gen) return;
      pushPeerMessage(
        hadGrab
          ? '等等……刚才28号晚上是不是就有人安全下车了？！祝一切顺利！😂'
          : '“暂不具备依据违纪处分规定认定并处理的充分条件”——经典永流传，祝一切顺利！',
        { peerIdx: 0 }
      );
    }, 1200);
  }, [logConsole, pushPeerMessage, pushSystemNotification]);

  const setTabChaos = useCallback((next: ChaosState, scope?: 'all' | 'xuanke' | 'xuanke2') => {
    setChaos(next);
    if (next.type === 'none' || next.type === 'rate_limit') {
      setChaosScope('all');
    } else if (scope) {
      setChaosScope(scope);
    } else {
      setChaosScope(activeTabRef.current === 'xuanke2' ? 'xuanke2' : 'xuanke');
    }
  }, []);

  const drawCrashOutcome = useCallback((): CrashOutcome => {
    if (crashDeckRef.current.length === 0) {
      crashDeckRef.current = buildCrashDeck(false);
    }
    return crashDeckRef.current.shift()!;
  }, []);

  const resetAct3State = useCallback(() => {
    crashReqGenRef.current += 1;
    crashDeckRef.current = [];
    crashNoticeTargetSecRef.current = rollNoticeTargetSec();
    setCrashPortalMode('not_open');
    setPortalFrozen(false);
    setGhostSectionId(null);
    setSessionDroppedTabs({ xuanke: false, xuanke2: false });
    setLoginError(null);
    setCrashSeconds(0);
    setCrashNoticePublished(false);
    setCrashNoticeAtSec(0);
  }, []);

  // Auto-save progress to localStorage while inside an active phase
  useEffect(() => {
    if (phase === 'start') return;
    if (phase === 'result') {
      clearSession();
      setSavedSession(null);
      return;
    }
    const payload: SavedSessionState = {
      version: 1,
      savedAt: Date.now(),
      mode,
      lagLevel,
      role,
      goalId,
      notepadText,
      wishlistSectionIds,
      capacityOverrides,
      profile,
      enableTutorial,
      phase,
      enrolledCounts,
      hiddenFullSectionIds: Array.from(hiddenFullSections),
      enrollments,
      stats,
      jwcActIndex,
      adjustNoticePublished,
      crashNoticePublished,
      crashSeconds,
      speedrunTimeLeft,
      emails,
      feedbackEmailSent,
      jwcReplyDelivered,
      migrationStage,
      nyDegradedEntered,
      shuiyuanUserPosts,
      shuiyuanReadIds,
    };
    saveSession(payload);
  }, [
    phase,
    mode,
    lagLevel,
    role,
    goalId,
    notepadText,
    wishlistSectionIds,
    capacityOverrides,
    profile,
    enableTutorial,
    enrolledCounts,
    hiddenFullSections,
    enrollments,
    stats,
    jwcActIndex,
    adjustNoticePublished,
    crashNoticePublished,
    crashSeconds,
    speedrunTimeLeft,
    emails,
    feedbackEmailSent,
    jwcReplyDelivered,
    migrationStage,
    nyDegradedEntered,
    shuiyuanUserPosts,
    shuiyuanReadIds,
  ]);

  // Reset JWC history when act index unlocks new notices
  useEffect(() => {
    const newest = JWC_NOTICES.find((n) => n.unlockedAtAct <= jwcActIndex);
    if (newest) {
      setJwcHistory([newest.id]);
      setJwcIdx(0);
    }
  }, [jwcActIndex]);

  // Auto-dismiss transient inline toasts (keep freeze warning visible while frozen)
  useEffect(() => {
    if (!toast || portalFrozen) return;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast, portalFrozen]);

  // Global F12 toggles mock Chrome DevTools panel; F5 reloads active tab in-app; Escape closes modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === 'start' || phase === 'result') return;
      if (e.key === 'F12') {
        e.preventDefault();
        setDevToolsOpen((v) => !v);
      } else if (e.key === 'F5') {
        e.preventDefault();
        if (lotteryModal || showTimetableModal || dropTargetId || wafArrestModal) return;
        handleBrowserReloadRef.current();
      } else if (e.key === 'Escape') {
        if (dropTargetId) {
          setDropTargetId(null);
        } else if (showTimetableModal) {
          setShowTimetableModal(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, lotteryModal, showTimetableModal, dropTargetId]);

  const flashTransition = useCallback((text: string, cb: () => void) => {
    const gen = ++phaseGenRef.current;
    setTransitionText(text);
    window.setTimeout(() => {
      if (phaseGenRef.current !== gen) return;
      cb();
      window.setTimeout(() => {
        if (phaseGenRef.current !== gen) return;
        setTransitionText(null);
      }, 500);
    }, 550);
  }, []);

  const resetCommonUi = useCallback(() => {
    setActiveTab('xuanke');
    setHasSecondXuankeTab(false);
    setLoggedInTab('none');
    setKickedTabs({ xuanke: false, xuanke2: false });
    setDevToolsOpen(false);
    setJwcOverride({ customTitle: '', customBody: '', customDate: '', customSigner: '' });
    setCommunityHistory([null]);
    setCommunityIdx(0);
    setJwcHistory([null]);
    setJwcIdx(0);
    setToast(null);
    setSysToast(null);
    setTabChaos({ type: 'none' });
    setLotteryModal(null);
    setDropTargetId(null);
    setShowTimetableModal(false);
    setTransitionText(null);
    setScriptRunning(false);
    setWafArrestModal(false);
    setCreditsGlitchZero(false);
    clickTimesRef.current = [];
  }, [setTabChaos]);

  const startSimulation = useCallback(() => {
    phaseGenRef.current += 1;
    clearSession();
    setSavedSession(null);
    const nextProfile = {
      name: profile.name.trim() || '张三',
      studentId: profile.studentId.trim() || '114514',
    };
    setProfile(nextProfile);
    resetCommonUi();
    setJwcActIndex(1);
    setJwcUnread(false);
    setShuiyuanUserPosts([]);
    setShuiyuanReadIds([]);
    setBatchDropCount(0);
    setNyDegradedEntered(false);
    setCreditsGlitchZero(false);
    creditsGlitchTriggeredRef.current = false;
    batchDropSectionIdsRef.current = new Set();
    const initialCounts = createInitialCounts(mode);
    setEnrolledCounts(initialCounts);
    enrolledCountsRef.current = initialCounts;
    setHiddenFullSections(new Set());
    setEnrollments([]);
    enrollmentsRef.current = [];
    setStats(createEmptyStats());
    crashNightGrabsRef.current = 0;
    setEmails(createInitialEmails(nextProfile));
    setFeedbackEmailSent(false);
    feedbackEmailSentRef.current = false;
    feedbackSentInReHaixuan2Ref.current = false;
    setJwcReplyDelivered(false);
    jwcReplyDeliveredRef.current = false;
    setNetworkLogs([]);
    setConsoleLogs([]);
    setNotifications([]);
    setScriptConfig(DEFAULT_SCRIPT_CONFIG);
    setScriptLogs([]);
    setScriptRunStats(createEmptyScriptRunStats());
    setServerLoad(12);
    setWafRisk(0);
    setAcceptedWafInterview(false);
    setWishlistSectionIds([]);
    setCapacityOverrides({});
    capacityOverridesRef.current = {};
    setDynamicNotices([]);
    setUsingHotspot(false);
    setLastRunUnlock({ ending: false, titles: [] });
    intelSectionIdsRef.current = new Set();
    triggeredEventsRef.current = new Set();
    wasArmedBeforeOpenRef.current = false;
    recordedResultGenRef.current = -1;
    lastChatPhaseRef.current = '';
    setOpenWindows({
      chat: false,
      notepad: false,
      mail: false,
      script: false,
    });
    setNotepadText('');
    setPortalFocusTarget(null);
    setChatMessages([
      {
        id: 'chat-init-sys',
        sender: 'system',
        avatar: '系统',
        color: '#6b7280',
        text: '你已加入「浇大选课交流群 (486)」，本群消息仅作沙盒玩梗',
        time: nowTimeStr(),
        isSystem: true,
      },
      {
        id: 'chat-init-1',
        sender: '熬夜等开闸',
        avatar: '熬',
        color: '#2563eb',
        text: '兄弟们这学期海选准备冲哪门？宋浩和排球刘畅怕是要卷爆了。',
        time: nowTimeStr(),
      },
      {
        id: 'chat-init-2',
        sender: '土豆观察员',
        avatar: '土',
        color: '#dc2626',
        text:
          role === 'scripter'
            ? '听说今年有人偷偷写了 grab_course.py… 不会吧不会吧，教务处 WAF 可盯着呢。'
            : '祈祷 20:45 开闸别再炸成 502 了，上学期土豆服务器差点没把我送走。',
        time: nowTimeStr(),
      },
    ]);
    setChatUnread(2);
    resetAct3State();
    setFinalGrabSeconds(0);
    setAdjustNoticePublished(false);
    setMigrationStage('migrating');
    migrationStageRef.current = 'migrating';
    setMigrationCountdown(51);
    setMigrationRefreshing(false);
    migrationRefreshCountRef.current = 0;

    logConsole(
      'log',
      `已启动「${mode === 'story' ? '完整还原模式' : '纯抢选极限模式'}」· 身份：${role === 'scripter' ? '脚本工程师' : '普通手抢党'}，等待 jAccount 登录...`
    );

    setPhaseGuideDismissed(!enableTutorial);
    if (mode === 'story') {
      setPhase('story_haixuan');
      setSpeedrunTimeLeft(null);
      setTutorialStep(enableTutorial ? 0 : null);
    } else {
      setPhase('speedrun_countdown');
      setSpeedrunTimeLeft(5);
      setTutorialStep(enableTutorial ? 0 : null);
    }
  }, [mode, role, goalId, enableTutorial, resetAct3State, resetCommonUi, logConsole]);

  const handleResumeSaved = useCallback(() => {
    if (!savedSession) return;
    phaseGenRef.current += 1;
    resetCommonUi();
    resetAct3State();
    setMode(savedSession.mode);
    setRole(savedSession.role ?? 'manual');
    setGoalId(savedSession.goalId ?? 'free');
    setNotepadText(savedSession.notepadText ?? '');
    setWishlistSectionIds(savedSession.wishlistSectionIds ?? []);
    const restoredCaps = savedSession.capacityOverrides ?? {};
    capacityOverridesRef.current = restoredCaps;
    setCapacityOverrides(restoredCaps);
    setDynamicNotices([]);
    setUsingHotspot(false);
    setLastRunUnlock({ ending: false, titles: [] });
    setPortalFocusTarget(null);
    setLagLevel(savedSession.lagLevel);
    setProfile(savedSession.profile);
    setEnableTutorial(savedSession.enableTutorial);
    setPhaseGuideDismissed(!savedSession.enableTutorial);
    setTutorialStep(null);
    setEnrolledCounts(savedSession.enrolledCounts);
    enrolledCountsRef.current = savedSession.enrolledCounts;
    const restoredHidden =
      savedSession.phase === 'story_final_grab' ||
      savedSession.phase === 'story_migration_eve'
        ? new Set<string>()
        : new Set(savedSession.hiddenFullSectionIds);
    hiddenFullSectionsRef.current = restoredHidden;
    setHiddenFullSections(restoredHidden);
    setEnrollments(savedSession.enrollments);
    enrollmentsRef.current = savedSession.enrollments;
    setStats(savedSession.stats);
    crashNightGrabsRef.current = savedSession.stats.crashNightGrabs ?? 0;
    const restoredEmails =
      savedSession.emails && savedSession.emails.length > 0
        ? savedSession.emails
        : createInitialEmails(savedSession.profile);
    setEmails(restoredEmails);
    const restoredFeedback = Boolean(
      savedSession.feedbackEmailSent ||
        savedSession.stats.feedbackEmailSent ||
        restoredEmails.some((e) => e.id === 'mail-player-feedback')
    );
    setFeedbackEmailSent(restoredFeedback);
    feedbackEmailSentRef.current = restoredFeedback;
    feedbackSentInReHaixuan2Ref.current = false;
    const restoredReply = Boolean(
      savedSession.jwcReplyDelivered ||
        savedSession.stats.jwcReplyReceived ||
        restoredEmails.some((e) => e.id === 'mail-jwc-reply-1230')
    );
    setJwcReplyDelivered(restoredReply);
    jwcReplyDeliveredRef.current = restoredReply;
    setJwcActIndex(savedSession.jwcActIndex);
    setJwcUnread(false);
    setShuiyuanUserPosts(savedSession.shuiyuanUserPosts ?? []);
    setShuiyuanReadIds(savedSession.shuiyuanReadIds ?? []);
    setBatchDropCount(0);
    setNyDegradedEntered(Boolean(savedSession.nyDegradedEntered));
    setCreditsGlitchZero(false);
    creditsGlitchTriggeredRef.current = false;
    batchDropSectionIdsRef.current = new Set();
    setAdjustNoticePublished(savedSession.adjustNoticePublished);
    const restoredMigStage: MigrationStage =
      savedSession.migrationStage === 'post_zero' ? 'post_zero' : 'migrating';
    setMigrationStage(restoredMigStage);
    migrationStageRef.current = restoredMigStage;
    setMigrationCountdown(51);
    setMigrationRefreshing(false);
    migrationRefreshCountRef.current = 0;
    setCrashNoticePublished(savedSession.crashNoticePublished);
    setCrashNoticeAtSec(savedSession.crashNoticePublished ? savedSession.crashSeconds : 0);
    setCrashSeconds(savedSession.crashSeconds);
    crashSecondsRef.current = savedSession.crashSeconds;
    setFinalGrabSeconds(0);
    setServerLoad(12);
    setWafRisk(0);
    setScriptLogs([]);
    setScriptRunStats(createEmptyScriptRunStats());
    setAcceptedWafInterview(false);
    setNotifications([]);
    setNetworkLogs([]);
    setConsoleLogs([]);
    intelSectionIdsRef.current = new Set();
    triggeredEventsRef.current = new Set();
    wasArmedBeforeOpenRef.current = false;
    recordedResultGenRef.current = -1;
    lastChatPhaseRef.current = savedSession.phase;
    setSpeedrunTimeLeft(savedSession.speedrunTimeLeft);
    setPhase(savedSession.phase);
    setOpenWindows({
      chat: false,
      notepad: false,
      mail: false,
      script: false,
    });
    if (chatMessages.length === 0) {
      setChatMessages([
        {
          id: 'chat-resume-sys',
          sender: 'system',
          avatar: '系统',
          color: '#6b7280',
          text: '已恢复本地进度，重新加入「浇大选课交流群 (486)」',
          time: nowTimeStr(),
          isSystem: true,
        },
        {
          id: 'chat-resume-1',
          sender: '土豆观察员',
          avatar: '土',
          color: '#dc2626',
          text: '回来啦？快先在 Chrome 登录 jAccount，再盯紧群里的退课捡漏情报！',
          time: nowTimeStr(),
        },
      ]);
      setChatUnread(1);
    }
    if (savedSession.phase === 'story_2045_crash') {
      crashDeckRef.current = buildCrashDeck(true);
    }
    logConsole('log', `已恢复本地存档：${savedSession.phase}（需重新通过验证码登录）`);
  }, [savedSession, resetCommonUi, logConsole, chatMessages.length]);

  const handleClearSaved = useCallback(() => {
    clearSession();
    setSavedSession(null);
  }, []);

  // Act 3 continuous real-time clock starting at 20:44:55
  useEffect(() => {
    if (phase !== 'story_2045_crash') return;
    const id = window.setInterval(() => setCrashSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Act 7 continuous clock starting at 20:45:00
  useEffect(() => {
    if (phase !== 'story_final_grab') return;
    const id = window.setInterval(() => setFinalGrabSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Act 3 time-driven emergency pause notice (randomized 1m15s - 1m55s after 20:45:00)
  useEffect(() => {
    if (
      phase !== 'story_2045_crash' ||
      crashSeconds < crashNoticeTargetSecRef.current ||
      crashNoticePublished
    ) {
      return;
    }
    setCrashNoticePublished(true);
    setCrashNoticeAtSec(crashSeconds);
    setJwcActIndex(3);
    if (activeTabRef.current !== 'jwc') setJwcUnread(true);
    pushSystemNotification(
      '海上浇透大学教务处',
      '发布新通知：关于抢选暂停的紧急通知 — 点击查看',
      'jwc'
    );
    logConsole('warn', '[教务处] 已发布《关于抢选暂停的紧急通知》');
    pushPeerMessage('！！教务处刚发紧急通知了：抢选暂停！大家快切去教务处看！', { peerIdx: 4 });
  }, [phase, crashSeconds, crashNoticePublished, pushSystemNotification, logConsole, pushPeerMessage]);

  // Deliver the iconic 12/30 19:31 JWC reply email during story_re_haixuan_2
  useEffect(() => {
    if (phase !== 'story_re_haixuan_2' || !hasActiveSession || jwcReplyDelivered) {
      return;
    }
    const gen = phaseGenRef.current;
    const delayMs = feedbackEmailSent
      ? feedbackSentInReHaixuan2Ref.current
        ? 5000
        : 7000
      : 13000;
    const id = window.setTimeout(() => {
      if (phaseGenRef.current !== gen || jwcReplyDeliveredRef.current) return;
      deliverJwcReply();
    }, delayMs);
    return () => window.clearTimeout(id);
  }, [phase, hasActiveSession, jwcReplyDelivered, feedbackEmailSent, deliverJwcReply]);

  // Reactive classmate chatter when phase transitions
  useEffect(() => {
    if (phase === 'start' || phase === 'result') return;
    if (lastChatPhaseRef.current === phase) return;
    lastChatPhaseRef.current = phase;
    if (phase === 'story_2045_crash') {
      pushPeerMessage('倒计时 5 秒！我手已经放在 F5 上了，谁也别抢我宋浩！', { peerIdx: 0 });
    } else if (phase === 'story_repair_window') {
      pushPeerMessage('修复窗口开了但主修全没了！有人能顺便帮我看看余量吗？', { peerIdx: 2 });
    } else if (phase === 'story_re_haixuan_1') {
      pushPeerMessage('离大谱，昨晚炸服直接变成两次海选了，教务处真有你的。', { peerIdx: 1 });
    } else if (phase === 'story_re_haixuan_2') {
      pushPeerMessage('第二次海选开始了，还没中签的兄弟赶紧改志愿！', { peerIdx: 3 });
    } else if (phase === 'story_migration_eve') {
      pushPeerMessage('下午四点多登 i.sjtu 显示「服务器正在迁移中」，教务处这是跨年前现场换土豆了？', { peerIdx: 4 });
    } else if (phase === 'story_final_grab') {
      pushPeerMessage('跨年夜最后决战！有退课的老哥麻烦在群里喊一声！！', { peerIdx: 5 });
    }
  }, [phase, pushPeerMessage]);

  const enterMigrationPostZero = useCallback(() => {
    flashTransition('2026年12月31日  19:30', () => {
      const empty = new Set<string>();
      hiddenFullSectionsRef.current = empty;
      setHiddenFullSections(empty);
      setMigrationStage('post_zero');
      migrationStageRef.current = 'post_zero';
      setMigrationRefreshing(false);
      setTabChaos({ type: 'none' });
      if (loggedInTabRef.current === 'none') {
        setLoggedInTab('xuanke');
      }
      setActiveTab(
        loggedInTabRef.current === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke'
      );
      setStats((s) => ({ ...s, witnessedMigration: true }));
      logConsole('warn', '19:30 迁移完成！已进入选课页面，但所有课程人数显示 0/容量 且全员禁选');
      const gen = phaseGenRef.current;
      pushPeerMessage(
        '卧槽迁移完了能进去了！但我一看所有课已选人数全是 0/容量，操作栏清一色红字「禁选」？？',
        { peerIdx: 1 }
      );
      window.setTimeout(() => {
        if (phaseGenRef.current !== gen) return;
        pushPeerMessage(
          '笑死，我已选上的课旁边都写着 0/容量 蓝字已选，教务处这波迁了个寂寞哈哈哈',
          { peerIdx: 5 }
        );
      }, 1200);
    });
  }, [flashTransition, setTabChaos, hasSecondXuankeTab, logConsole, pushPeerMessage]);

  const handleMigrationRefresh = useCallback(() => {
    if (phaseRef.current !== 'story_migration_eve' || migrationStageRef.current !== 'migrating') {
      return;
    }
    if (migrationRefreshing) return;
    setMigrationRefreshing(true);
    migrationRefreshCountRef.current += 1;
    const attempt = migrationRefreshCountRef.current;
    const gen = phaseGenRef.current;
    window.setTimeout(() => {
      if (phaseGenRef.current !== gen) return;
      if (attempt >= 3) {
        enterMigrationPostZero();
        return;
      }
      setMigrationRefreshing(false);
      setMigrationCountdown(51);
      setStats((s) => ({ ...s, err503Count: (s.err503Count ?? 0) + 1 }));
      logNetwork(
        'GET',
        '/xsxk/zzxkyzb_cxZzxkYzbIndex.html',
        503,
        'Service Unavailable (Migrating)',
        480
      );
      if (attempt === 1) {
        pushPeerMessage(
          '刷新半天还是「服务器正在迁移中」，跨年夜前四小时在生产环境搬家也是没谁了',
          { peerIdx: 0 }
        );
      }
    }, 480);
  }, [migrationRefreshing, enterMigrationPostZero, logNetwork, pushPeerMessage]);

  // Countdown during 12/31 16:20 server migration screen
  useEffect(() => {
    if (phase !== 'story_migration_eve' || migrationStage !== 'migrating' || transitionText) {
      return;
    }
    const id = window.setInterval(() => {
      setMigrationCountdown((prev) => {
        if (prev <= 1) {
          enterMigrationPostZero();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, migrationStage, transitionText, enterMigrationPostZero]);

  // Record run to multi-run persistent collection when reaching result screen
  useEffect(() => {
    if (phase !== 'result') return;
    if (recordedResultGenRef.current === phaseGenRef.current) return;
    recordedResultGenRef.current = phaseGenRef.current;

    const items = enrollments
      .map((e) => {
        const f = findSection(e.sectionId);
        return f ? { course: f.course, section: f.section } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    const totalCredits = items.reduce((s, x) => s + x.course.credits, 0);
    const avgRating =
      items.length > 0
        ? items.reduce((s, x) => s + x.section.review.rating, 0) / items.length
        : 0;
    const { ending, titles } = evaluateEndingAndTitles({
      mode,
      role,
      goalId,
      enrollments,
      stats,
      courses: COURSES,
      acceptedWafInterview,
    });

    const recorded = recordRunToCollection(collection, {
      mode,
      ending,
      titles,
      enrolledCount: items.length,
      totalCredits,
      avgRating,
      elapsedMs: Math.max(0, stats.endTime - stats.startTime),
    });
    saveCollection(recorded.next);
    setCollection(recorded.next);
    setLastRunUnlock({
      ending: recorded.newlyUnlockedEnding,
      titles: recorded.newlyUnlockedTitles,
    });
    if (acceptedWafInterview) playAlert();
    else playCelebrate();
  }, [phase, mode, role, goalId, enrollments, stats, acceptedWafInterview, collection]);

  // Dynamic campus event: hot section capacity expansion (+15 seats)
  useEffect(() => {
    if (!hasActiveSession) return;
    if (
      phase !== 'story_re_haixuan_1' &&
      phase !== 'story_re_haixuan_2' &&
      phase !== 'story_final_grab' &&
      phase !== 'speedrun_live'
    ) {
      return;
    }
    if (triggeredEventsRef.current.has('capacity_expand')) return;
    const gen = phaseGenRef.current;
    const delay = phase === 'speedrun_live' ? 16000 + Math.random() * 6000 : 18000 + Math.random() * 9000;
    const id = window.setTimeout(() => {
      if (phaseGenRef.current !== gen) return;
      if (triggeredEventsRef.current.has('capacity_expand')) return;
      const cand = pickExpansionCandidate(
        COURSES,
        enrollmentsRef.current,
        enrolledCountsRef.current,
        capacityOverridesRef.current
      );
      if (!cand) return;
      triggeredEventsRef.current.add('capacity_expand');
      const delta = 15;
      const nextOverrides = {
        ...capacityOverridesRef.current,
        [cand.section.id]: (capacityOverridesRef.current[cand.section.id] ?? 0) + delta,
      };
      capacityOverridesRef.current = nextOverrides;
      setCapacityOverrides(nextOverrides);
      if (hiddenFullSectionsRef.current.has(cand.section.id)) {
        const nextHidden = new Set(hiddenFullSectionsRef.current);
        nextHidden.delete(cand.section.id);
        hiddenFullSectionsRef.current = nextHidden;
        setHiddenFullSections(nextHidden);
      }
      const dateStr =
        phaseRef.current === 'story_re_haixuan_1'
          ? '2026-12-29'
          : phaseRef.current === 'story_re_haixuan_2'
          ? '2026-12-30'
          : phaseRef.current === 'story_final_grab'
          ? '2026-12-31'
          : '2026-12-28';
      const notice = buildCapacityExpandNotice(cand.course, cand.section, delta, dateStr);
      setDynamicNotices((prev) => [notice, ...prev]);
      if (activeTabRef.current !== 'jwc') setJwcUnread(true);
      intelSectionIdsRef.current.add(cand.section.id);
      pushSystemNotification(
        '海上浇透大学教务处',
        `紧急扩容：《${cand.course.name}》（${cand.section.teacher}）临时 +${delta} 名额`,
        'jwc'
      );
      pushPeerMessage(
        `卧槽！！【${cand.course.name}（${cand.section.teacher}）】刚临时扩招了 ${delta} 个名额，快冲！！`,
        { peerIdx: 1, intelSectionId: cand.section.id }
      );
      logConsole('warn', `[扩容事件] ${cand.course.name}（${cand.section.teacher}）临时 +${delta} 容量`);
    }, delay);
    return () => window.clearTimeout(id);
  }, [phase, hasActiveSession, pushSystemNotification, pushPeerMessage, logConsole]);

  // Dynamic campus event: dorm Wi-Fi drop requiring 5G hotspot recovery
  useEffect(() => {
    if (!hasActiveSession) return;
    if (phase !== 'story_final_grab' && phase !== 'speedrun_live') return;
    if (triggeredEventsRef.current.has('wifi_drop')) return;
    const gen = phaseGenRef.current;
    const delay = 34000 + Math.random() * 12000;
    const id = window.setTimeout(() => {
      if (phaseGenRef.current !== gen) return;
      if (triggeredEventsRef.current.has('wifi_drop')) return;
      if (wafArrestModalRef.current || chaosRef.current.type !== 'none') return;
      triggeredEventsRef.current.add('wifi_drop');
      setTabChaos({ type: 'wifi_drop' }, 'all');
      playAlert();
      logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 'failed', 'ERR_INTERNET_DISCONNECTED', 0);
      logConsole('error', '[网络事件] SJTU-5G 校园网断开 (ERR_INTERNET_DISCONNECTED)');
      pushPeerMessage('完了宿舍校园网断了！！赶紧开手机 5G 热点续命！', { peerIdx: 2 });
    }, delay);
    return () => window.clearTimeout(id);
  }, [phase, hasActiveSession, setTabChaos, logNetwork, logConsole, pushPeerMessage]);

  // Dynamic campus event: New Year's Eve countdown egg in Act 7
  useEffect(() => {
    if (phase !== 'story_final_grab' || finalGrabSeconds < 45) return;
    if (triggeredEventsRef.current.has('newyear_countdown')) return;
    triggeredEventsRef.current.add('newyear_countdown');
    const gen = phaseGenRef.current;
    NEW_YEAR_CHAT_BURST.forEach((msg, idx) => {
      window.setTimeout(() => {
        if (phaseGenRef.current !== gen) return;
        pushPeerMessage(msg.text, { peerIdx: msg.peerIdx });
      }, idx * 950);
    });
    pushSystemNotification(
      '跨年夜彩蛋 · 2027 新年快乐',
      '别人看烟花，你在正方蹲退课！祝新一年不早八不挂科 🎉',
      'xuanke'
    );
    playCelebrate();
  }, [phase, finalGrabSeconds, pushPeerMessage, pushSystemNotification]);

  // 12/31 Wave-2 credits glitch scare (temporarily flashes 0.0 for 3.2s once per run)
  useEffect(() => {
    if (phase !== 'story_final_grab' || !hasActiveSession || !nyDegradedEntered) return;
    if (creditsGlitchTriggeredRef.current) return;
    const gen = phaseGenRef.current;
    let restoreId = 0;
    const delay = 12000 + Math.random() * 4000;
    const id = window.setTimeout(() => {
      if (phaseGenRef.current !== gen || creditsGlitchTriggeredRef.current) return;
      creditsGlitchTriggeredRef.current = true;
      setCreditsGlitchZero(true);
      logConsole('warn', '[前端抖动] 已选学分临时闪成 0.0');
      restoreId = window.setTimeout(() => {
        if (phaseGenRef.current !== gen) return;
        setCreditsGlitchZero(false);
        pushPeerMessage('吓死我了刚才已选学分突然闪成 0.0，还以为教务处把我课全删了！', { peerIdx: 3 });
      }, 3200);
    }, delay);
    return () => {
      window.clearTimeout(id);
      if (restoreId) {
        window.clearTimeout(restoreId);
        setCreditsGlitchZero(false);
      }
    };
  }, [phase, hasActiveSession, nyDegradedEntered, logConsole, pushPeerMessage]);

  // 12/31 Wave-2 batch_drop wave (集中放课: releases 2-3 full sections every ~24-32s)
  useEffect(() => {
    if (phase !== 'story_final_grab' || !hasActiveSession || !nyDegradedEntered) return;
    const gen = phaseGenRef.current;
    let timerId = 0;
    const schedule = () => {
      const wait = 24000 + Math.random() * 8000;
      timerId = window.setTimeout(() => {
        if (phaseGenRef.current !== gen || phaseRef.current !== 'story_final_grab') return;
        const fullCandidates = ALL_SECTIONS.filter((sec) => {
          if (hiddenFullSectionsRef.current.has(sec.id)) return false;
          if (enrollmentsRef.current.some((e) => e.courseId === sec.courseId)) return false;
          const cap = getEffectiveCapacity(sec, capacityOverridesRef.current);
          return (enrolledCountsRef.current[sec.id] ?? sec.initialEnrolled) >= cap;
        });
        if (fullCandidates.length > 0) {
          const shuffled = [...fullCandidates].sort(() => Math.random() - 0.5);
          const pickCount = Math.min(shuffled.length, Math.random() < 0.5 ? 2 : 3);
          const picked = shuffled.slice(0, pickCount);
          const patch: Record<string, number> = {};
          for (const sec of picked) {
            const cap = getEffectiveCapacity(sec, capacityOverridesRef.current);
            const dropSeats = Math.random() < 0.45 ? 2 : 1;
            patch[sec.id] = Math.max(0, cap - dropSeats);
            batchDropSectionIdsRef.current.add(sec.id);
            intelSectionIdsRef.current.add(sec.id);
          }
          enrolledCountsRef.current = { ...enrolledCountsRef.current, ...patch };
          setEnrolledCounts((prev) => ({ ...prev, ...patch }));
          setBatchDropCount((c) => c + 1);
          const best = [...picked].sort((a, b) => b.review.rating - a.review.rating)[0];
          const bestInfo = findSection(best.id);
          playNotify();
          logConsole('warn', `[集中放课] 本波释放 ${picked.length} 门热门课名额`);
          pushSystemNotification(
            '教务处集中放课波次！',
            '多门热门课刚释放退课名额，手快有！',
            'xuanke'
          );
          if (bestInfo) {
            const cap = getEffectiveCapacity(best, capacityOverridesRef.current);
            pushPeerMessage(
              `🔥 集中放课啦！刚放出一波 ${picked.length} 门课名额，【${bestInfo.course.name}（${bestInfo.section.teacher}）】现在 ${patch[best.id]}/${cap}，快冲！！`,
              { peerIdx: 1, intelSectionId: best.id }
            );
          }
        }
        schedule();
      }, wait);
    };
    schedule();
    return () => window.clearTimeout(timerId);
  }, [phase, hasActiveSession, nyDegradedEntered, logConsole, pushSystemNotification, pushPeerMessage]);

  // Real drop-seat intel in Act 7 & speedrun_live (genuinely frees 1 seat on a full section!)
  useEffect(() => {
    if (!hasActiveSession) return;
    if (phase !== 'story_final_grab' && phase !== 'speedrun_live') return;
    let timerId = 0;
    const schedule = () => {
      const wait = 14000 + Math.random() * 8000;
      timerId = window.setTimeout(() => {
        if (phaseRef.current !== 'story_final_grab' && phaseRef.current !== 'speedrun_live') return;
        const fullCandidates = ALL_SECTIONS.filter((sec) => {
          if (hiddenFullSectionsRef.current.has(sec.id)) return false;
          if (enrollmentsRef.current.some((e) => e.courseId === sec.courseId)) return false;
          const cap = getEffectiveCapacity(sec, capacityOverridesRef.current);
          return (enrolledCountsRef.current[sec.id] ?? sec.initialEnrolled) >= cap;
        });
        if (fullCandidates.length > 0) {
          const picked = fullCandidates[Math.floor(Math.random() * fullCandidates.length)];
          const info = findSection(picked.id);
          if (info) {
            const cap = getEffectiveCapacity(picked, capacityOverridesRef.current);
            const nextCount = Math.max(0, cap - 1);
            enrolledCountsRef.current = {
              ...enrolledCountsRef.current,
              [picked.id]: nextCount,
            };
            setEnrolledCounts((prev) => ({ ...prev, [picked.id]: nextCount }));
            intelSectionIdsRef.current.add(picked.id);
            playNotify();
            pushPeerMessage(
              `刚退了【${info.course.name}（${info.section.teacher}）】，现在空出 1 个名额 (${nextCount}/${cap})，手快有！`,
              { intelSectionId: picked.id }
            );
            logConsole('log', `[群聊情报] ${info.course.name}（${info.section.teacher}）刚空出 1 个名额`);
          }
        }
        schedule();
      }, wait);
    };
    schedule();
    return () => window.clearTimeout(timerId);
  }, [phase, hasActiveSession, pushPeerMessage, logConsole]);

  // Passive cooldown when script is stopped
  useEffect(() => {
    if (phase === 'start' || phase === 'result' || scriptRunning) return;
    const id = window.setInterval(() => {
      setServerLoad((prev) => (prev > 12 ? Math.max(12, prev - 8) : prev));
      setWafRisk((prev) => (prev > 0 ? Math.max(0, prev - 5) : prev));
    }, 1500);
    return () => window.clearInterval(id);
  }, [phase, scriptRunning]);

  // Simulated local script runner (grab_course.py — ZERO real network requests)
  useEffect(() => {
    if (
      !scriptRunning ||
      phase === 'start' ||
      phase === 'result' ||
      wafArrestModal ||
      lotteryModal ||
      transitionText ||
      dropTargetId
    ) {
      return;
    }
    const id = window.setInterval(() => {
      const cfg = scriptConfigRef.current;

      if (cfg.targetSectionIds.length === 0) {
        pushScriptLog('warn', '[WARN] TARGETS 为空，请先在「目标教学班」标签页勾选至少一个目标教学班');
        setScriptRunning(false);
        return;
      }

      if (loggedInTabRef.current === 'none') {
        pushScriptLog('warn', '[401] 未检测到有效登录会话 (JSESSIONID)，请先在 Chrome 登录 jAccount');
        return;
      }

      // Pause while Wi-Fi drop event is active
      if (chaosRef.current.type === 'wifi_drop') {
        pushScriptLog('warn', '[NET] SJTU-5G 校园网断开，请先切换手机 5G 热点...');
        return;
      }

      // Pause/wait before 20:45:00 gate opens
      const curPhase = phaseRef.current;
      if (
        curPhase === 'speedrun_countdown' ||
        (curPhase === 'story_2045_crash' && crashSecondsRef.current < 5)
      ) {
        if (cfg.scheduledStart) {
          wasArmedBeforeOpenRef.current = true;
          pushScriptLog('info', '[ARMED] 定时 20:45:00 精准开跑已就绪，倒计时等待中...');
        } else {
          pushScriptLog('info', '[WAIT] 尚未到 20:45:00 开闸时间，脚本待命中...');
        }
        return;
      }

      let armedBoost = false;
      if (wasArmedBeforeOpenRef.current) {
        wasArmedBeforeOpenRef.current = false;
        armedBoost = true;
        pushScriptLog('ok', '[FIRE] 20:45:00.003 定时精准点火！首轮抢跑加速！');
      }

      // Pause while server migration / post-migration lock chapter is active
      if (curPhase === 'story_migration_eve') {
        setScriptRunStats((prev) => ({
          ...prev,
          timeout: prev.timeout + 1,
          total: prev.total + 1,
        }));
        pushScriptLog('warn', '[503] 服务器正在迁移/禁选锁定中，暂不可提交请求');
        return;
      }

      // Auto-stop if every configured target's course is already enrolled
      const isLottery =
        curPhase === 'story_haixuan' ||
        curPhase === 'story_re_haixuan_1' ||
        curPhase === 'story_re_haixuan_2';
      const isLive = curPhase === 'story_final_grab' || curPhase === 'speedrun_live';
      const hasUnenrolledTarget = cfg.targetSectionIds.some((secId) => {
        const info = findSection(secId);
        if (!info) return false;
        return !enrollmentsRef.current.some((e) => e.courseId === info.course.id);
      });
      if ((isLottery || isLive) && !hasUnenrolledTarget) {
        pushScriptLog('ok', '[DONE] 目标课程已全部选入，脚本自动停止！');
        setScriptRunning(false);
        return;
      }

      const metrics = computeScriptTickMetrics(cfg);
      const batchReqs = Math.max(1, Math.round(metrics.qps / 4));
      const nextLoad = Math.min(100, serverLoadRef.current + metrics.loadDelta);
      const nextRisk = Math.min(100, wafRiskRef.current + metrics.riskDelta);

      setServerLoad(nextLoad);
      setWafRisk(nextRisk);
      setStats((s) => ({
        ...s,
        scriptRequests: (s.scriptRequests ?? 0) + batchReqs,
      }));

      const targetId = cfg.targetSectionIds[Math.floor(Math.random() * cfg.targetSectionIds.length)];
      logNetwork(
        'POST',
        `/xsxk/zzxkyzb_xkBcZy.html?jxb=${targetId}`,
        nextLoad >= 85 ? 502 : nextRisk >= 70 ? 429 : 200,
        nextLoad >= 85 ? 'Bad Gateway' : nextRisk >= 70 ? 'Too Many Requests' : 'OK (sandbox)',
        Math.round(cfg.intervalMs)
      );

      const proxyTag = cfg.useProxyPool
        ? `[ip=10.162.${10 + Math.floor(Math.random() * 200)}.${2 + Math.floor(Math.random() * 240)}] `
        : '';

      // Server meltdown trigger (>= 95)
      if (nextLoad >= 95) {
        setScriptRunning(false);
        setWafRisk(Math.min(99, nextRisk));
        setScriptRunStats((prev) => ({
          ...prev,
          timeout: prev.timeout + 1,
          total: prev.total + 1,
        }));
        setStats((s) => ({
          ...s,
          serverMeltdowns: (s.serverMeltdowns ?? 0) + 1,
          crashCount: s.crashCount + 1,
        }));
        playAlert();
        pushScriptLog('err', `${proxyTag}[MELTDOWN] 并发过载 (${Math.round(nextLoad)}%)！土豆服务器已被打穿 (502/504)`);
        logConsole('error', '[沙盒] 脚本并发打爆服务器，触发全站 502 熔断！');
        setTabChaos(
          { type: 'gateway_error', status: 502, title: 'Bad Gateway', isStoryCrash: true },
          loggedInTabRef.current === 'xuanke2' ? 'xuanke2' : 'xuanke'
        );
        pushPeerMessage('卧槽全炸了！502 Bad Gateway！谁家脚本开核弹了？？', { peerIdx: 4 });
        pushPeerMessage('教务处服务器冒烟了，快去抢选群里发通告！', { peerIdx: 0 });
        if (phaseRef.current === 'story_2045_crash' && !crashNoticePublishedRef.current) {
          setCrashNoticePublished(true);
          setCrashNoticeAtSec(crashSecondsRef.current);
          setJwcActIndex(3);
          if (activeTabRef.current !== 'jwc') setJwcUnread(true);
          pushSystemNotification(
            '海上浇透大学教务处',
            '紧急通知：检测到异常高频流量，抢选暂停！',
            'jwc'
          );
        }
        return;
      }

      // WAF Arrest modal trigger (>= 100)
      if (nextRisk >= 100) {
        setScriptRunning(false);
        setWafArrestModal(true);
        setScriptRunStats((prev) => ({
          ...prev,
          rateLimited: prev.rateLimited + 1,
          total: prev.total + 1,
        }));
        setStats((s) => ({ ...s, caughtByWaf: true }));
        playAlert();
        pushScriptLog('err', `${proxyTag}[WAF] 403 Forbidden — 您的学号已被教务处异常访问策略锁定！`);
        logConsole('error', '[WAF] 检测到异常自动化脚本流量，已弹出教务处约谈警告');
        return;
      }

      if (nextLoad >= 75 || Math.random() < metrics.banChance) {
        setScriptRunStats((prev) => ({
          ...prev,
          rateLimited: prev.rateLimited + 1,
          total: prev.total + 1,
        }));
        if (!cfg.autoRetry) {
          setScriptRunning(false);
          pushScriptLog('warn', `${proxyTag}[429] 触发限流且 AUTO_RETRY=False，脚本已自动停止`);
          return;
        }
        pushScriptLog(
          'warn',
          `${proxyTag}[429] x${batchReqs} reqs -> Too Many Requests (load=${Math.round(nextLoad)}%, risk=${Math.round(nextRisk)}%)`
        );
        return;
      }

      if (curPhase === 'story_2045_crash' || curPhase === 'story_repair_window') {
        if (
          curPhase === 'story_2045_crash' &&
          crashSecondsRef.current >= 5 &&
          crashNightGrabsRef.current === 0 &&
          Math.random() < 0.14
        ) {
          const miracleId = cfg.targetSectionIds.find((secId) => {
            if (hiddenFullSectionsRef.current.has(secId)) return false;
            const info = findSection(secId);
            if (!info) return false;
            if (enrollmentsRef.current.some((e) => e.courseId === info.course.id)) return false;
            return !enrollmentsRef.current.some((e) => {
              const ex = findSection(e.sectionId);
              return ex ? hasTimeOverlap(ex.section, info.section) : false;
            });
          });
          if (miracleId) {
            const info = findSection(miracleId)!;
            const curCnt = enrolledCountsRef.current[miracleId] ?? info.section.initialEnrolled;
            const effCap = getEffectiveCapacity(info.section, capacityOverridesRef.current);
            const nextCnt = Math.min(effCap, curCnt + 1);
            enrolledCountsRef.current = { ...enrolledCountsRef.current, [miracleId]: nextCnt };
            setEnrolledCounts((prev) => ({ ...prev, [miracleId]: nextCnt }));
            const nextEnrollments: Enrollment[] = [
              ...enrollmentsRef.current,
              {
                sectionId: miracleId,
                courseId: info.course.id,
                status: 'enrolled',
                round: 'story_2045_crash',
              },
            ];
            enrollmentsRef.current = nextEnrollments;
            setEnrollments(nextEnrollments);
            crashNightGrabsRef.current += 1;
            setScriptRunStats((prev) => ({
              ...prev,
              ok: prev.ok + 1,
              total: prev.total + 1,
            }));
            setStats((s) => ({
              ...s,
              crashNightGrabs: (s.crashNightGrabs ?? 0) + 1,
              scriptSuccesses: (s.scriptSuccesses ?? 0) + 1,
            }));
            playSuccess();
            pushScriptLog(
              'ok',
              `${proxyTag}[200] [奇迹] 28日晚炸服间隙异常抢入 -> ${info.course.name}（${info.section.teacher}）`
            );
            logConsole(
              'warn',
              `[脚本奇迹] 20:45 炸服间隙抢入：${info.course.name}（${info.section.teacher}）`
            );
            pushPeerMessage(
              '卧槽真有人在20:45炸服抢进去了？！建议立刻回滚！！',
              { peerIdx: 4 }
            );
            return;
          }
        }
        setScriptRunStats((prev) => ({
          ...prev,
          timeout: prev.timeout + 1,
          total: prev.total + 1,
        }));
        pushScriptLog(
          'warn',
          `${proxyTag}[504] x${batchReqs} reqs -> 当前阶段接口不可写，负载持续飙升 (${Math.round(nextLoad)}%)`
        );
        return;
      }

      // Try genuinely grabbing one configured non-conflicting visible section
      if (isLottery || isLive) {
        const candidateId = cfg.targetSectionIds.find((secId) => {
          if (hiddenFullSectionsRef.current.has(secId)) return false;
          const info = findSection(secId);
          if (!info) return false;
          if (enrollmentsRef.current.some((e) => e.courseId === info.course.id)) return false;
          if (
            enrollmentsRef.current.some((e) => {
              const ex = findSection(e.sectionId);
              return ex ? hasTimeOverlap(ex.section, info.section) : false;
            })
          ) {
            return false;
          }
          const curCnt = enrolledCountsRef.current[secId] ?? info.section.initialEnrolled;
          const effCap = getEffectiveCapacity(info.section, capacityOverridesRef.current);
          return isLottery || curCnt < effCap;
        });

        const grabProb = armedBoost ? 0.9 : isLottery ? 0.45 : 0.35;
        if (candidateId && Math.random() < grabProb) {
          if (cfg.bypassCaptcha) {
            const ocrAcc = Math.max(50, Math.min(98, cfg.ocrAccuracy ?? 85)) / 100;
            if (Math.random() > ocrAcc) {
              setScriptRunStats((prev) => ({
                ...prev,
                timeout: prev.timeout + 1,
                total: prev.total + 1,
              }));
              pushScriptLog('warn', `${proxyTag}[OCR] 验证码识别失败，重新识别中...`);
              return;
            }
          }
          const info = findSection(candidateId)!;
          const curCnt = enrolledCountsRef.current[candidateId] ?? info.section.initialEnrolled;
          const effCap = getEffectiveCapacity(info.section, capacityOverridesRef.current);
          const nextCnt = isLottery ? curCnt + 1 : Math.min(effCap, curCnt + 1);
          const nextCounts = { ...enrolledCountsRef.current, [candidateId]: nextCnt };
          enrolledCountsRef.current = nextCounts;
          setEnrolledCounts((prev) => ({ ...prev, [candidateId]: nextCnt }));
          const nextEnrollments: Enrollment[] = [
            ...enrollmentsRef.current,
            {
              sectionId: candidateId,
              courseId: info.course.id,
              status: isLottery ? 'pending' : 'enrolled',
              round: curPhase,
            },
          ];
          enrollmentsRef.current = nextEnrollments;
          setEnrollments(nextEnrollments);
          const wasBatchDrop = batchDropSectionIdsRef.current.has(candidateId);
          const wasIntel = intelSectionIdsRef.current.has(candidateId);
          if (wasBatchDrop) batchDropSectionIdsRef.current.delete(candidateId);
          if (wasIntel) intelSectionIdsRef.current.delete(candidateId);
          setScriptRunStats((prev) => ({
            ...prev,
            ok: prev.ok + 1,
            total: prev.total + 1,
          }));
          setStats((s) => ({
            ...s,
            scriptSuccesses: (s.scriptSuccesses ?? 0) + 1,
            snipedFromChat: (s.snipedFromChat ?? 0) + (wasIntel ? 1 : 0),
            batchDropSnipes: (s.batchDropSnipes ?? 0) + (wasBatchDrop ? 1 : 0),
          }));
          playSuccess();
          pushScriptLog(
            'ok',
            `${proxyTag}[200] ${isLottery ? '抢占志愿' : '抢课成功'} -> ${info.course.name}（${info.section.teacher}）`
          );
          logConsole('log', `[脚本] 成功选入 ${info.course.name}（${info.section.teacher}）`);
          return;
        }

        if (!candidateId) {
          setScriptRunStats((prev) => ({
            ...prev,
            timeout: prev.timeout + 1,
            total: prev.total + 1,
          }));
          const unenrolled = cfg.targetSectionIds
            .map((secId) => findSection(secId))
            .filter(
              (info): info is NonNullable<typeof info> =>
                Boolean(info) &&
                !enrollmentsRef.current.some((e) => e.courseId === info!.course.id)
            );
          const allHidden =
            unenrolled.length > 0 &&
            unenrolled.every((info) => hiddenFullSectionsRef.current.has(info.section.id));
          const allConflict =
            unenrolled.length > 0 &&
            unenrolled.every((info) =>
              enrollmentsRef.current.some((e) => {
                const ex = findSection(e.sectionId);
                return ex ? hasTimeOverlap(ex.section, info.section) : false;
              })
            );
          const reason = allHidden
            ? '目标教学班本轮已满额隐藏'
            : allConflict
            ? '剩余目标均与已选课程时间冲突'
            : '剩余目标暂无空余名额，继续轮询蹲捡漏';
          pushScriptLog(
            'info',
            `${proxyTag}[POLL] x${batchReqs} -> ${reason} (load=${Math.round(nextLoad)}% risk=${Math.round(nextRisk)}%)`
          );
          return;
        }
      }

      setScriptRunStats((prev) => ({
        ...prev,
        ok: prev.ok + 1,
        total: prev.total + 1,
      }));
      pushScriptLog(
        'info',
        `${proxyTag}[POST] x${batchReqs} -> /xsxk/zzxkyzb_xkBcZy.html (${targetId}) load=${Math.round(nextLoad)}% risk=${Math.round(nextRisk)}%`
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    scriptRunning,
    phase,
    wafArrestModal,
    lotteryModal,
    transitionText,
    dropTargetId,
    logNetwork,
    pushScriptLog,
    logConsole,
    setTabChaos,
    pushPeerMessage,
    pushSystemNotification,
  ]);

  // Speedrun timer
  useEffect(() => {
    if (phase !== 'speedrun_countdown' && phase !== 'speedrun_live') return;
    if (!hasActiveSession || speedrunTimeLeft === null || wafArrestModal) return;
    if (speedrunTimeLeft <= 0) {
      phaseGenRef.current += 1;
      if (phase === 'speedrun_countdown') {
        setPhase('speedrun_live');
        setSpeedrunTimeLeft(90);
        logConsole('log', '20:45:00 开闸！纯抢选正式开始');
      } else {
        setScriptRunning(false);
        setTabChaos({ type: 'none' });
        setGhostSectionId(null);
        setStats((s) => ({ ...s, endTime: Date.now() }));
        setPhase('result');
      }
      return;
    }
    const id = window.setTimeout(
      () => setSpeedrunTimeLeft((t) => (t === null ? null : t - 1)),
      1000
    );
    return () => window.clearTimeout(id);
  }, [phase, hasActiveSession, speedrunTimeLeft, wafArrestModal, setTabChaos, logConsole]);

  // Bot activity
  useEffect(() => {
    if (!hasActiveSession) return;
    const isLottery =
      phase === 'story_haixuan' || phase === 'story_re_haixuan_1' || phase === 'story_re_haixuan_2';
    const isLive = phase === 'story_final_grab' || phase === 'speedrun_live';
    if (!isLottery && !isLive) return;

    const id = window.setInterval(
      () => {
        setEnrolledCounts((prev) => {
          const next = { ...prev };
          for (const s of ALL_SECTIONS) {
            if (hiddenFullSections.has(s.id)) continue;
            const cur = next[s.id] ?? s.initialEnrolled;
            if (isLottery) {
              const target = Math.round(
                getEffectiveCapacity(s, capacityOverridesRef.current) * s.botDemand
              );
              if (cur < target && Math.random() < 0.45) {
                next[s.id] = cur + Math.max(1, Math.round((target - cur) * 0.12));
              }
            } else {
              const cap = getEffectiveCapacity(s, capacityOverridesRef.current);
              if (cur < cap && Math.random() < 0.24 + s.botSpeed * 0.22) {
                next[s.id] = cur + 1;
                if (next[s.id] >= cap) {
                  intelSectionIdsRef.current.delete(s.id);
                  batchDropSectionIdsRef.current.delete(s.id);
                }
              } else if (cur >= cap && Math.random() < 0.08 && s.review.rating >= 4.0) {
                next[s.id] = cap - 1;
              }
            }
          }
          return next;
        });
      },
      isLive ? 1400 : 1800
    );
    return () => window.clearInterval(id);
  }, [phase, hasActiveSession, hiddenFullSections]);

  // Rate-limit countdown
  useEffect(() => {
    if (chaos.type !== 'rate_limit') return;
    if (chaos.secondsLeft <= 0) {
      setTabChaos({ type: 'none' });
      return;
    }
    const id = window.setTimeout(() => {
      setChaos((c) =>
        c.type === 'rate_limit' ? { type: 'rate_limit', secondsLeft: c.secondsLeft - 1 } : c
      );
    }, 1000);
    return () => window.clearTimeout(id);
  }, [chaos, setTabChaos]);

  const checkRateLimit = () => {
    const now = Date.now();
    clickTimesRef.current = [...clickTimesRef.current.filter((t) => now - t < 3000), now];
    if (clickTimesRef.current.length > 5) {
      clickTimesRef.current = [];
      setStats((s) => ({ ...s, rateLimitCount: s.rateLimitCount + 1 }));
      setTabChaos({ type: 'rate_limit', secondsLeft: 5 }, 'all');
      playError();
      logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 429, 'Too Many Requests', 24);
      logConsole('error', 'HTTP 429 Too Many Requests: 触发临时访问频率限制 (5s)');
      return true;
    }
    return false;
  };

  const withRealisticAjax = (
    message: string,
    action: () => void,
    isLiveGrab = false,
    apiPath = '/xsxk/zzxkyzb_cxJxbWithKchZzxkYzb.html',
    method: 'GET' | 'POST' = 'GET'
  ) => {
    if (
      chaos.type === 'ajax_loading' ||
      chaos.type === 'browser_hang' ||
      chaos.type === 'rate_limit' ||
      chaos.type === 'wifi_drop'
    ) {
      return;
    }
    const jitter = () => {
      if (isLiveGrab) {
        if (lagLevel === 0) return 300 + Math.random() * 400;
        if (lagLevel === 1) {
          return Math.random() < 0.45 ? 3200 + Math.random() * 3300 : 1000 + Math.random() * 1200;
        }
        return Math.random() < 0.6 ? 5000 + Math.random() * 5500 : 2000 + Math.random() * 2000;
      }
      if (lagLevel === 0) return 80 + Math.random() * 100;
      if (lagLevel === 1) {
        return Math.random() < 0.2 ? 900 + Math.random() * 600 : 220 + Math.random() * 260;
      }
      return Math.random() < 0.45 ? 2600 + Math.random() * 2600 : 1100 + Math.random() * 1100;
    };
    const delay = jitter();
    const failChance = isLiveGrab ? (lagLevel === 0 ? 0.06 : lagLevel === 1 ? 0.26 : 0.42) : 0;

    if (delay < 180 && failChance === 0) {
      setTabChaos({ type: 'none' });
      logNetwork(method, apiPath, 200, 'OK', delay);
      action();
      return;
    }
    const gen = phaseGenRef.current;
    const scopeTab: 'xuanke' | 'xuanke2' = activeTabRef.current === 'xuanke2' ? 'xuanke2' : 'xuanke';
    setTabChaos({ type: 'ajax_loading', message }, scopeTab);
    window.setTimeout(() => {
      if (phaseGenRef.current !== gen) return;
      if (isLiveGrab && Math.random() < failChance) {
        const r = Math.random();
        if (r < 0.2) {
          setStats((s) => ({
            ...s,
            crashCount: s.crashCount + 1,
            js1Errors: (s.js1Errors ?? 0) + 1,
          }));
          playError();
          logNetwork(method, apiPath, 200, 'OK (JS-1校验失败)', delay);
          logConsole('error', `${method} ${apiPath} 200 (JS-1 前端安全校验令牌异常)`);
          setTabChaos({ type: 'js1_error' }, scopeTab);
        } else if (r < 0.4) {
          setStats((s) => ({
            ...s,
            crashCount: s.crashCount + 1,
            err503Count: (s.err503Count ?? 0) + 1,
          }));
          playError();
          logNetwork(method, apiPath, 503, 'Service Temporarily Unavailable', delay);
          logConsole('error', `${method} ${apiPath} 503 Service Temporarily Unavailable`);
          setTabChaos(
            {
              type: 'gateway_error',
              status: 503,
              title: 'Service Temporarily Unavailable',
              isStoryCrash: false,
            },
            scopeTab
          );
        } else if (r < 0.65) {
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          setTabChaos({ type: 'none' });
          logNetwork(method, apiPath, 504, 'Gateway Time-out', delay);
          logConsole('error', `${method} ${apiPath} 504 (系统繁忙/超时)`);
          setToast({
            type: 'error',
            text: Math.random() < 0.5 ? '选课失败：系统繁忙，请稍后再试' : '选课失败：服务器响应超时 (504)',
          });
        } else if (r < 0.78) {
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          const st = Math.random() < 0.5 ? 502 : 504;
          const title = st === 502 ? 'Bad Gateway' : 'Gateway Time-out';
          logNetwork(method, apiPath, st, title, delay);
          logConsole('error', `${method} ${apiPath} ${st} ${title}`);
          setTabChaos({ type: 'gateway_error', status: st, title, isStoryCrash: false }, scopeTab);
        } else if (r < 0.89) {
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          logNetwork(method, apiPath, 500, 'Internal Server Error', delay);
          logConsole('error', 'HikariPool-1 - Connection is not available (500)');
          setTabChaos(
            {
              type: 'gateway_error',
              status: 500,
              title: 'Internal Server Error',
              variant: 'tomcat',
              isStoryCrash: false,
            },
            scopeTab
          );
        } else {
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          const code = Math.random() < 0.65 ? 'ERR_EMPTY_RESPONSE' : 'ERR_CONNECTION_RESET';
          logNetwork(method, apiPath, 'failed', code, delay);
          logConsole('error', `${method} ${apiPath} net::${code}`);
          setTabChaos({ type: 'chrome_error', code, isStoryCrash: false }, scopeTab);
        }
        return;
      }
      logNetwork(method, apiPath, 200, 'OK', delay);
      setTabChaos({ type: 'none' });
      action();
    }, delay);
  };

  const triggerStoryCrashStep = () => {
    const gen = phaseGenRef.current;
    const reqGen = ++crashReqGenRef.current;
    const targetTab: 'xuanke' | 'xuanke2' = activeTabRef.current === 'xuanke2' ? 'xuanke2' : 'xuanke';
    const statuses = [
      '正在等待 i.sjtu.edu.cn 的响应...',
      '正在建立安全连接...',
      '正在传输数据...',
    ];
    setPortalFrozen(false);
    setGhostSectionId(null);
    setToast(null);
    setLoginError(null);
    setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
    setTabChaos(
      {
        type: 'browser_hang',
        statusText: statuses[Math.floor(Math.random() * statuses.length)],
      },
      targetTab
    );

    const delay = 5500 + Math.random() * 8500;
    if (delay > 7000) {
      window.setTimeout(() => {
        if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
        setTabChaos(
          { type: 'browser_hang', statusText: '正在等待 i.sjtu.edu.cn 的响应...' },
          targetTab
        );
      }, 4500);
    }

    window.setTimeout(() => {
      if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
      if (crashNoticePublished && Math.random() < 0.5) {
        setTabChaos({ type: 'none' });
        setCrashPortalMode('not_open');
        logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 200, 'OK (closed)', delay);
        return;
      }
      const outcome = drawCrashOutcome();
      switch (outcome) {
        case 'frozen_portal':
          setTabChaos({ type: 'none' });
          setCrashPortalMode('frozen_portal');
          setPortalFrozen(false);
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 200, 'OK (stalled)', delay);
          logConsole('warn', '主线程响应缓慢：渲染课程列表耗时过长');
          break;
        case 'raw_html_broken':
          setTabChaos({ type: 'none' });
          setCrashPortalMode('raw_html_broken');
          setPortalFrozen(false);
          logNetwork('GET', '/static/css/zfstyle.min.css', 504, 'Gateway Time-out', delay);
          logConsole('error', 'Failed to load stylesheet zfstyle.min.css (504)');
          break;
        case 'white_screen': {
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 'failed', 'Pending...', delay);
          setTabChaos(
            {
              type: 'white_screen',
              statusText: '正在等待 i.sjtu.edu.cn 的响应...',
              isStoryCrash: true,
            },
            targetTab
          );
          const extra = 5000 + Math.random() * 5000;
          window.setTimeout(() => {
            if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
            if (Math.random() < 0.5) {
              logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 'failed', 'ERR_TIMED_OUT', delay + extra);
              logConsole('error', 'net::ERR_TIMED_OUT');
              setTabChaos(
                { type: 'chrome_error', code: 'ERR_TIMED_OUT', isStoryCrash: true },
                targetTab
              );
            } else {
              logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 504, 'Gateway Time-out', delay + extra);
              logConsole('error', 'HTTP 504 Gateway Time-out');
              setTabChaos(
                {
                  type: 'gateway_error',
                  status: 504,
                  title: 'Gateway Time-out',
                  isStoryCrash: true,
                },
                targetTab
              );
            }
          }, extra);
          break;
        }
        case 'blank_loading':
          logNetwork('GET', '/xsxk/zzxkyzb_cxJxbWithKchZzxkYzb.html', 'failed', 'Pending', delay);
          setTabChaos({ type: 'none' });
          setCrashPortalMode('blank_loading');
          setPortalFrozen(false);
          break;
        case 'stale_empty':
          logNetwork('GET', '/xsxk/zzxkyzb_cxJxbWithKchZzxkYzb.html', 200, 'OK (empty [])', delay);
          setTabChaos({ type: 'none' });
          setCrashPortalMode('stale_empty');
          setPortalFrozen(false);
          break;
        case 'session_dropped':
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 302, 'Found (?timeout=1)', delay);
          logConsole('warn', 'JSESSIONID 失效，已重定向至登录页');
          setTabChaos({ type: 'none' });
          setCrashPortalMode('not_open');
          setLoggedInTab((prev) => (prev === targetTab ? 'none' : prev));
          setSessionDroppedTabs((p) => ({ ...p, [targetTab]: true }));
          setKickedTabs((p) => ({ ...p, [targetTab]: false }));
          break;
        case 'gateway_500':
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 500, 'Internal Server Error', delay);
          logConsole('error', 'SQLTransientConnectionException: HikariPool-1 timeout');
          setTabChaos(
            {
              type: 'gateway_error',
              status: 500,
              title: 'Internal Server Error',
              variant: 'tomcat',
              isStoryCrash: true,
            },
            targetTab
          );
          break;
        case 'gateway_502':
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 502, 'Bad Gateway', delay);
          logConsole('error', 'HTTP 502 Bad Gateway (nginx/1.24.0)');
          setTabChaos(
            { type: 'gateway_error', status: 502, title: 'Bad Gateway', isStoryCrash: true },
            targetTab
          );
          break;
        case 'gateway_504':
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 504, 'Gateway Time-out', delay);
          logConsole('error', 'HTTP 504 Gateway Time-out (nginx/1.24.0)');
          setTabChaos(
            {
              type: 'gateway_error',
              status: 504,
              title: 'Gateway Time-out',
              isStoryCrash: true,
            },
            targetTab
          );
          break;
        case 'chrome_empty':
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 'failed', 'ERR_EMPTY_RESPONSE', delay);
          logConsole('error', 'net::ERR_EMPTY_RESPONSE');
          setTabChaos(
            { type: 'chrome_error', code: 'ERR_EMPTY_RESPONSE', isStoryCrash: true },
            targetTab
          );
          break;
        case 'chrome_reset':
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 'failed', 'ERR_CONNECTION_RESET', delay);
          logConsole('error', 'net::ERR_CONNECTION_RESET');
          setTabChaos(
            { type: 'chrome_error', code: 'ERR_CONNECTION_RESET', isStoryCrash: true },
            targetTab
          );
          break;
        case 'chrome_timeout':
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 'failed', 'ERR_TIMED_OUT', delay);
          logConsole('error', 'net::ERR_TIMED_OUT');
          setTabChaos(
            { type: 'chrome_error', code: 'ERR_TIMED_OUT', isStoryCrash: true },
            targetTab
          );
          break;
      }
    }, delay);
  };

  const handleWaitUnresponsive = () => {
    const gen = phaseGenRef.current;
    const reqGen = ++crashReqGenRef.current;
    const targetTab: 'xuanke' | 'xuanke2' = activeTabRef.current === 'xuanke2' ? 'xuanke2' : 'xuanke';
    setTabChaos({ type: 'none' });
    setPortalFrozen(true);
    window.setTimeout(() => {
      if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
      if (Math.random() < 0.5) {
        setTabChaos({ type: 'unresponsive_dialog', isStoryCrash: true }, targetTab);
      } else {
        setPortalFrozen(false);
        setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        logConsole('error', 'Page crashed: net::ERR_TIMED_OUT');
        setTabChaos(
          { type: 'chrome_error', code: 'ERR_TIMED_OUT', isStoryCrash: true },
          targetTab
        );
      }
    }, 5500);
  };

  const handleKillUnresponsive = () => {
    crashReqGenRef.current += 1;
    const targetTab: 'xuanke' | 'xuanke2' = activeTabRef.current === 'xuanke2' ? 'xuanke2' : 'xuanke';
    setPortalFrozen(false);
    setGhostSectionId(null);
    setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
    logConsole('warn', '用户已强制退出无响应网页');
    setTabChaos(
      { type: 'chrome_error', code: 'ERR_EMPTY_RESPONSE', isStoryCrash: true },
      targetTab
    );
  };

  const handleStopLoad = () => {
    crashReqGenRef.current += 1;
    setTabChaos({ type: 'none' });
    setPortalFrozen(false);
    setGhostSectionId(null);
    logConsole('log', '已停止页面加载');
  };

  const handleCrashPortalInteract = (
    action: 'select' | 'tab' | 'filter' | 'expand',
    sectionId?: string
  ) => {
    if (
      chaos.type === 'rate_limit' ||
      chaos.type === 'ajax_loading' ||
      chaos.type === 'browser_hang'
    ) {
      return;
    }
    if (phase !== 'story_2045_crash') return;
    if (portalFrozen) return;
    setGhostSectionId(null);
    const gen = phaseGenRef.current;
    const reqGen = ++crashReqGenRef.current;
    const targetTab: 'xuanke' | 'xuanke2' = activeTabRef.current === 'xuanke2' ? 'xuanke2' : 'xuanke';

    if (action === 'select') {
      if (crashSecondsRef.current >= 5 && sectionId && crashNightGrabsRef.current === 0) {
        const info = findSection(sectionId);
        const eligible =
          info &&
          !hiddenFullSectionsRef.current.has(info.section.id) &&
          !enrollmentsRef.current.some((e) => e.courseId === info.course.id) &&
          !enrollmentsRef.current.some((e) => {
            const ex = findSection(e.sectionId);
            return ex ? hasTimeOverlap(ex.section, info.section) : false;
          });
        if (eligible && Math.random() < 0.1) {
          setTabChaos({ type: 'ajax_loading', message: '正在选课，请稍候...' }, targetTab);
          const delay = 3800 + Math.random() * 1700;
          window.setTimeout(() => {
            if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
            const latestAlready =
              crashNightGrabsRef.current > 0 ||
              enrollmentsRef.current.some((e) => e.courseId === info.course.id) ||
              enrollmentsRef.current.some((e) => {
                const ex = findSection(e.sectionId);
                return ex ? hasTimeOverlap(ex.section, info.section) : false;
              });
            if (latestAlready) {
              logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 504, 'Gateway Time-out', delay);
              setTabChaos({ type: 'none' });
              setToast({ type: 'error', text: '选课失败：服务器响应超时 (504)' });
              return;
            }
            const curCnt = enrolledCountsRef.current[info.section.id] ?? info.section.initialEnrolled;
            const effCap = getEffectiveCapacity(info.section, capacityOverridesRef.current);
            const nextCnt = Math.min(effCap, curCnt + 1);
            enrolledCountsRef.current = { ...enrolledCountsRef.current, [info.section.id]: nextCnt };
            setEnrolledCounts((prev) => ({ ...prev, [info.section.id]: nextCnt }));
            const nextEnrollments: Enrollment[] = [
              ...enrollmentsRef.current,
              {
                sectionId: info.section.id,
                courseId: info.course.id,
                status: 'enrolled',
                round: 'story_2045_crash',
              },
            ];
            enrollmentsRef.current = nextEnrollments;
            setEnrollments(nextEnrollments);
            crashNightGrabsRef.current += 1;
            setStats((s) => ({ ...s, crashNightGrabs: (s.crashNightGrabs ?? 0) + 1 }));
            setTabChaos({ type: 'none' });
            playSuccess();
            logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 200, 'OK (miracle)', delay);
            logConsole(
              'warn',
              `[奇迹] 20:45 炸服间隙抢入：${info.course.name}（${info.section.teacher}）`
            );
            setToast({
              type: 'success',
              text: `奇迹！你在 20:45 炸服间隙居然成功抢进了【${info.course.name}（${info.section.teacher}）】！（极少数成功记录）`,
            });
            pushPeerMessage(
              '卧槽真有人在20:45炸服抢进去了？！建议立刻回滚！！',
              { peerIdx: 4 }
            );
          }, delay);
          return;
        }
      }
      const r = Math.random();
      if (r < 0.25) {
        setPortalFrozen(true);
        setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        logConsole('warn', 'UI 线程已阻塞，等待浏览器弹出无响应提示...');
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setTabChaos({ type: 'unresponsive_dialog', isStoryCrash: true }, targetTab);
        }, 4200);
      } else if (r < 0.43) {
        setTabChaos({ type: 'ajax_loading', message: '正在选课，请稍候...' }, targetTab);
        const delay = 5000 + Math.random() * 4500;
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 200, 'OK (uncommitted)', delay);
          setTabChaos({ type: 'none' });
          setGhostSectionId(sectionId ?? null);
          setToast({ type: 'success', text: '选课成功！' });
          window.setTimeout(() => {
            if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
            setGhostSectionId(null);
            setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
            logConsole('error', '数据库事务回滚：选课记录未持久化！');
            setToast({
              type: 'error',
              text: '数据同步失败：服务器事务回滚，该课程未成功选入！',
            });
          }, 3800);
        }, delay);
      } else if (r < 0.65) {
        setTabChaos({ type: 'ajax_loading', message: '正在选课，请稍候...' }, targetTab);
        const delay = 6000 + Math.random() * 6000;
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 504, 'Gateway Time-out', delay);
          setTabChaos({ type: 'none' });
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          setToast({ type: 'error', text: '选课失败：服务器响应超时 (504)' });
        }, delay);
      } else if (r < 0.83) {
        setTabChaos({ type: 'ajax_loading', message: '正在选课，请稍候...' }, targetTab);
        const delay = 5000 + Math.random() * 4500;
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 302, 'Found (?timeout=1)', delay);
          logConsole('warn', '选课接口返回 302，会话已掉线');
          setTabChaos({ type: 'none' });
          setCrashPortalMode('not_open');
          setLoggedInTab((prev) => (prev === targetTab ? 'none' : prev));
          setSessionDroppedTabs((p) => ({ ...p, [targetTab]: true }));
          setKickedTabs((p) => ({ ...p, [targetTab]: false }));
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        }, delay);
      } else {
        setTabChaos({ type: 'ajax_loading', message: '正在选课，请稍候...' }, targetTab);
        const delay = 5000 + Math.random() * 4500;
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          const cr = Math.random();
          if (cr < 0.34) {
            logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 500, 'Internal Server Error', delay);
            setTabChaos(
              {
                type: 'gateway_error',
                status: 500,
                title: 'Internal Server Error',
                variant: 'tomcat',
                isStoryCrash: true,
              },
              targetTab
            );
          } else if (cr < 0.67) {
            logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 504, 'Gateway Time-out', delay);
            setTabChaos(
              { type: 'gateway_error', status: 504, title: 'Gateway Time-out', isStoryCrash: true },
              targetTab
            );
          } else {
            logNetwork('POST', '/xsxk/zzxkyzb_xkBcZy.html', 'failed', 'ERR_CONNECTION_RESET', delay);
            setTabChaos(
              { type: 'chrome_error', code: 'ERR_CONNECTION_RESET', isStoryCrash: true },
              targetTab
            );
          }
        }, delay);
      }
      return;
    }

    // tab / filter / expand
    if (crashPortalMode === 'frozen_portal' || crashPortalMode === 'raw_html_broken') {
      if (Math.random() < 0.5) {
        setPortalFrozen(true);
        setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setTabChaos({ type: 'unresponsive_dialog', isStoryCrash: true }, targetTab);
        }, 3800);
      } else {
        setTabChaos({ type: 'ajax_loading', message: '正在加载...' }, targetTab);
        const delay = 5000 + Math.random() * 4000;
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbPartDisplay.html', 504, 'Gateway Time-out', delay);
          if (Math.random() < 0.3) {
            setTabChaos(
              { type: 'gateway_error', status: 504, title: 'Gateway Time-out', isStoryCrash: true },
              targetTab
            );
          } else {
            setTabChaos({ type: 'none' });
            setToast({ type: 'error', text: '加载失败：请求超时 (504)' });
          }
        }, delay);
      }
    } else {
      setTabChaos({ type: 'ajax_loading', message: '正在加载课程数据...' }, targetTab);
      const delay = 4500 + Math.random() * 3500;
      window.setTimeout(() => {
        if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
        logNetwork('GET', '/xsxk/zzxkyzb_cxJxbWithKchZzxkYzb.html', 504, 'Gateway Time-out', delay);
        setTabChaos({ type: 'none' });
        setToast({ type: 'error', text: '接口超时，暂无数据返回' });
      }, delay);
    }
  };

  const handleSelect = (course: Course, section: Section) => {
    if (
      chaos.type === 'rate_limit' ||
      chaos.type === 'ajax_loading' ||
      chaos.type === 'browser_hang' ||
      chaos.type === 'wifi_drop'
    ) {
      return;
    }
    if (checkRateLimit()) return;
    if (phase === 'story_repair_window' || phase === 'story_migration_eve') return;
    if (phase === 'story_2045_crash') {
      if (crashSeconds >= 5) triggerStoryCrashStep();
      return;
    }

    const conflict = enrollmentsRef.current.some((e) => {
      if (e.courseId === course.id) return false;
      const f = findSection(e.sectionId);
      return f ? hasTimeOverlap(f.section, section) : false;
    });
    if (conflict) {
      playError();
      setToast({ type: 'error', text: '与已选课程存在时间冲突！' });
      return;
    }

    const isLottery =
      phase === 'story_haixuan' || phase === 'story_re_haixuan_1' || phase === 'story_re_haixuan_2';

    withRealisticAjax(
      isLottery ? '正在提交选课请求，请稍候...' : '正在选课，请稍候...',
      () => {
        const latestEnrollments = enrollmentsRef.current;
        if (latestEnrollments.some((e) => e.courseId === course.id)) {
          setToast({ type: 'error', text: '您已选过该课程！' });
          return;
        }
        const latestConflict = latestEnrollments.some((e) => {
          const f = findSection(e.sectionId);
          return f ? hasTimeOverlap(f.section, section) : false;
        });
        if (latestConflict) {
          setToast({ type: 'error', text: '与已选课程存在时间冲突！' });
          return;
        }
        const cur = enrolledCountsRef.current[section.id] ?? section.initialEnrolled;
        const effCap = getEffectiveCapacity(section, capacityOverridesRef.current);
        if (!isLottery && cur >= effCap) {
          playError();
          setToast({ type: 'error', text: `该教学班人数已满（${cur}/${effCap}）！` });
          return;
        }
        const ghostChance = !isLottery && lagLevel >= 1 ? (lagLevel === 1 ? 0.1 : 0.16) : 0;
        if (ghostChance > 0 && Math.random() < ghostChance) {
          const gen = phaseGenRef.current;
          setGhostSectionId(section.id);
          setToast({ type: 'success', text: '选课成功！' });
          window.setTimeout(() => {
            if (phaseGenRef.current !== gen) return;
            setGhostSectionId((curId) => (curId === section.id ? null : curId));
            setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
            logConsole('error', `事务回滚：${course.name}（${section.teacher}）未成功入库`);
            setToast({
              type: 'error',
              text: '服务器事务回滚：刚才的选课请求未成功入库，请重试！',
            });
          }, 3000 + Math.random() * 1200);
          return;
        }
        const nextCountVal = isLottery ? cur + 1 : Math.min(effCap, cur + 1);
        const nextCounts = { ...enrolledCountsRef.current, [section.id]: nextCountVal };
        enrolledCountsRef.current = nextCounts;
        setEnrolledCounts((prev) => {
          const prevVal = prev[section.id] ?? section.initialEnrolled;
          return {
            ...prev,
            [section.id]: isLottery ? prevVal + 1 : Math.min(effCap, prevVal + 1),
          };
        });
        const nextEnrollments: Enrollment[] = [
          ...latestEnrollments,
          {
            sectionId: section.id,
            courseId: course.id,
            status: isLottery ? 'pending' : 'enrolled',
            round: phase,
          },
        ];
        const wasBatchDrop = batchDropSectionIdsRef.current.has(section.id);
        const wasIntel = intelSectionIdsRef.current.has(section.id);
        if (wasBatchDrop) batchDropSectionIdsRef.current.delete(section.id);
        if (wasIntel) intelSectionIdsRef.current.delete(section.id);
        if (wasBatchDrop || wasIntel) {
          setStats((s) => ({
            ...s,
            snipedFromChat: (s.snipedFromChat ?? 0) + (wasIntel ? 1 : 0),
            batchDropSnipes: (s.batchDropSnipes ?? 0) + (wasBatchDrop ? 1 : 0),
          }));
        }
        enrollmentsRef.current = nextEnrollments;
        setEnrollments(nextEnrollments);
        playSuccess();
        logConsole('log', `${isLottery ? '已加入志愿' : '选课成功'}：${course.name}（${section.teacher}）`);
        setToast({
          type: 'success',
          text: isLottery
            ? '已选入志愿，等待筛选。'
            : wasBatchDrop
            ? '选课成功！集中放课抢座成功 🔥'
            : wasIntel
            ? '选课成功！群聊捡漏得手 ⚡'
            : '选课成功！',
        });
      },
      !isLottery,
      '/xsxk/zzxkyzb_xkBcZy.html',
      'POST'
    );
  };

  const handleConfirmDrop = () => {
    if (!dropTargetId) return;
    const info = findSection(dropTargetId);
    const nextEnrollments = enrollmentsRef.current.filter((e) => e.sectionId !== dropTargetId);
    const nextCounts = {
      ...enrolledCountsRef.current,
      [dropTargetId]: Math.max(0, (enrolledCountsRef.current[dropTargetId] ?? 1) - 1),
    };
    enrollmentsRef.current = nextEnrollments;
    enrolledCountsRef.current = nextCounts;
    setEnrollments(nextEnrollments);
    setEnrolledCounts(nextCounts);
    setStats((s) => ({ ...s, droppedCount: s.droppedCount + 1 }));
    setDropTargetId(null);
    logNetwork('POST', '/xsxk/zzxkyzb_tuikBcZzxkYzb.html', 200, 'OK', 160);
    if (info) {
      logConsole('log', `退选成功：${info.course.name}（${info.section.teacher}）`);
    }
    setToast({ type: 'info', text: '退选成功。' });
  };

  const triggerLottery = (
    title: string,
    nextPhase: RoundPhase,
    nextLabel: string,
    nextTransition: string,
    hideFullAfter: boolean
  ) => {
    const result = runLotteryRound({
      enrollments: enrollmentsRef.current,
      enrolledCounts: enrolledCountsRef.current,
      hiddenFullSections,
      courses: COURSES,
      allSections: ALL_SECTIONS,
      hideFullAfter,
      capacityOverrides: capacityOverridesRef.current,
    });
    enrollmentsRef.current = result.after;
    enrolledCountsRef.current = result.updatedCounts;
    setEnrollments(result.after);
    setEnrolledCounts(result.updatedCounts);
    setHiddenFullSections(result.newHidden);
    setStats((s) => ({
      ...s,
      lotteryWon: s.lotteryWon + result.won.length,
      lotteryLost: s.lotteryLost + result.lost.length,
    }));
    logConsole('log', `${title}：中签 ${result.won.length} 门，未中 ${result.lost.length} 门`);
    if (result.won.length > 0) playSuccess();
    else if (result.lost.length > 0) playError();
    setLotteryModal({
      title,
      before: result.before,
      after: result.after,
      won: result.won,
      lost: result.lost,
      nextPhase,
      nextLabel,
      nextTransition,
    });
  };

  const handleTaskbarAction = () => {
    if (transitionText || lotteryModal) return;
    if (scriptRunning) {
      setScriptRunning(false);
      pushScriptLog('info', '[INFO] 选课阶段切换，脚本已自动暂停');
    }
    setPortalFocusTarget(null);
    setToast(null);
    setSysToast(null);
    setShowTimetableModal(false);
    setDropTargetId(null);
    setTabChaos({ type: 'none' });
    setGhostSectionId(null);
    if (phase === 'story_haixuan') {
      phaseGenRef.current += 1;
      triggerLottery(
        '海选筛选结果',
        'story_2045_crash',
        '前往 12月28日 20:44 抢选',
        '2026年12月28日  20:44:55',
        true
      );
    } else if (phase === 'story_2045_crash') {
      flashTransition('2026年12月29日  15:50', () => {
        resetAct3State();
        setTabChaos({ type: 'none' });
        setPhase('story_repair_window');
        const nextTab =
          loggedInTabRef.current === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke';
        if (loggedInTabRef.current === 'none') {
          setLoggedInTab('xuanke');
        }
        setActiveTab(nextTab);
        logConsole('log', '进入 12/29 15:50 修复窗口期（主修课暂不可见，仅只读）');
      });
    } else if (phase === 'story_repair_window') {
      if (!adjustNoticePublished) {
        flashTransition('2026年12月29日  16:10', () => {
          setAdjustNoticePublished(true);
          setJwcActIndex(4);
          setJwcUnread(false);
          setActiveTab('jwc');
          pushSystemNotification(
            '海上浇透大学教务处',
            '发布新通知：关于调整2026-2027学年春季学期选课安排的通知',
            'jwc'
          );
          logConsole('warn', '[教务处] 已发布《关于调整选课安排的通知》');
        });
      } else {
        flashTransition('2026年12月29日  18:00', () => {
          setPhase('story_re_haixuan_1');
          setActiveTab(
            loggedInTabRef.current === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke'
          );
          logConsole('log', '进入 12/29 18:00 第一次海选');
        });
      }
    } else if (phase === 'story_re_haixuan_1') {
      phaseGenRef.current += 1;
      triggerLottery(
        '第一次海选筛选结果',
        'story_re_haixuan_2',
        '进入 12月30日 18:00 第二次海选',
        '2026年12月30日  18:00',
        true
      );
    } else if (phase === 'story_re_haixuan_2') {
      phaseGenRef.current += 1;
      triggerLottery(
        '第二次海选筛选结果',
        'story_migration_eve',
        '前往 12月31日 16:20 查看选课系统',
        '2026年12月31日  16:20',
        false
      );
    } else if (phase === 'story_migration_eve') {
      if (migrationStage === 'migrating') {
        enterMigrationPostZero();
      } else {
        flashTransition('2026年12月31日  20:45', () => {
          const empty = new Set<string>();
          hiddenFullSectionsRef.current = empty;
          setHiddenFullSections(empty);
          setFinalGrabSeconds(0);
          setBatchDropCount(0);
          setNyDegradedEntered(false);
          setCreditsGlitchZero(false);
          creditsGlitchTriggeredRef.current = false;
          batchDropSectionIdsRef.current = new Set();
          setPhase('story_final_grab');
          setActiveTab(
            loggedInTabRef.current === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke'
          );
          logConsole('log', '已进入 12/31 20:45:00 跨年夜抢选后半阶段（已重新开放全部教学班）');
        });
      }
    } else if (phase === 'story_final_grab' || phase === 'speedrun_live') {
      phaseGenRef.current += 1;
      setStats((s) => ({ ...s, endTime: Date.now() }));
      setPhase('result');
    }
  };

  const handleBrowserReload = () => {
    if (activeTab === 'jwc') {
      setJwcOverride({ customTitle: '', customBody: '', customDate: '', customSigner: '' });
      logNetwork('GET', '/content.jsp?wbnewsid=138561', 200, 'OK', 95);
      return;
    }
    if (activeTab !== 'xuanke' && activeTab !== 'xuanke2') return;
    if (phase === 'story_migration_eve' && migrationStage === 'migrating') {
      handleMigrationRefresh();
      return;
    }
    if (chaos.type === 'rate_limit' || chaos.type === 'wifi_drop') return;
    if (checkRateLimit()) return;
    const targetTab: 'xuanke' | 'xuanke2' = activeTab;
    const isTabLoggedIn = loggedInTab === activeTab;
    if (phase === 'story_2045_crash') {
      if (crashSeconds < 5) {
        const gen = phaseGenRef.current;
        const reqGen = ++crashReqGenRef.current;
        setTabChaos({ type: 'ajax_loading', message: '正在加载数据...' }, targetTab);
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setTabChaos({ type: 'none' });
          logNetwork('GET', '/xsxk/zzxkyzb_cxZzxkYzbIndex.html', 200, 'OK (not open)', 250);
          if (isTabLoggedIn) {
            setToast({ type: 'error', text: '当前不属于选课阶段' });
          }
        }, 250);
      } else if (isTabLoggedIn) {
        triggerStoryCrashStep();
      } else {
        const gen = phaseGenRef.current;
        const reqGen = ++crashReqGenRef.current;
        setLoginError(null);
        setTabChaos(
          { type: 'browser_hang', statusText: '正在等待 jaccount.sjtu.edu.cn 的响应...' },
          targetTab
        );
        const delay = 4500 + Math.random() * 5500;
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          if (Math.random() < 0.45) {
            setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
            const er = Math.random();
            if (er < 0.34) {
              logNetwork('GET', '/xtgl/login_slogin.html', 502, 'Bad Gateway', delay);
              setTabChaos(
                { type: 'gateway_error', status: 502, title: 'Bad Gateway', isStoryCrash: true },
                targetTab
              );
            } else if (er < 0.67) {
              logNetwork('GET', '/xtgl/login_slogin.html', 500, 'Internal Server Error', delay);
              setTabChaos(
                {
                  type: 'gateway_error',
                  status: 500,
                  title: 'Internal Server Error',
                  variant: 'tomcat',
                  isStoryCrash: true,
                },
                targetTab
              );
            } else {
              logNetwork('GET', '/xtgl/login_slogin.html', 'failed', 'ERR_TIMED_OUT', delay);
              setTabChaos(
                { type: 'chrome_error', code: 'ERR_TIMED_OUT', isStoryCrash: true },
                targetTab
              );
            }
          } else {
            logNetwork('GET', '/xtgl/login_slogin.html', 200, 'OK', delay);
            setTabChaos({ type: 'none' });
          }
        }, delay);
      }
      return;
    }
    withRealisticAjax(
      '正在加载数据...',
      () => setToast(null),
      phase === 'story_final_grab' || phase === 'speedrun_live',
      '/xsxk/zzxkyzb_cxZzxkYzbIndex.html',
      'GET'
    );
  };
  handleBrowserReloadRef.current = handleBrowserReload;

  const handleLogin = (target: 'xuanke' | 'xuanke2') => {
    if (
      chaos.type === 'rate_limit' ||
      chaos.type === 'browser_hang' ||
      chaos.type === 'ajax_loading' ||
      chaos.type === 'wifi_drop'
    ) {
      return;
    }
    const other: 'xuanke' | 'xuanke2' = target === 'xuanke' ? 'xuanke2' : 'xuanke';
    if (phase === 'story_2045_crash' && crashSeconds >= 5) {
      const gen = phaseGenRef.current;
      const reqGen = ++crashReqGenRef.current;
      setLoginError(null);
      setTabChaos(
        { type: 'browser_hang', statusText: '正在等待 jaccount.sjtu.edu.cn 的响应...' },
        target
      );
      const delay = 5000 + Math.random() * 6000;
      window.setTimeout(() => {
        if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
        if (Math.random() < 0.5) {
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          const failRoll = Math.random();
          if (failRoll < 0.4) {
            logNetwork('POST', '/jaccount/ulogin', 504, 'Auth Timeout', delay);
            setTabChaos({ type: 'none' });
            setLoginError('统一身份认证响应超时，请重试。');
          } else if (failRoll < 0.6) {
            logNetwork('POST', '/jaccount/ulogin', 500, 'Internal Server Error', delay);
            setTabChaos(
              {
                type: 'gateway_error',
                status: 500,
                title: 'Internal Server Error',
                variant: 'tomcat',
                isStoryCrash: true,
              },
              target
            );
          } else if (failRoll < 0.8) {
            logNetwork('POST', '/jaccount/ulogin', 502, 'Bad Gateway', delay);
            setTabChaos(
              { type: 'gateway_error', status: 502, title: 'Bad Gateway', isStoryCrash: true },
              target
            );
          } else {
            logNetwork('POST', '/jaccount/ulogin', 'failed', 'ERR_CONNECTION_RESET', delay);
            setTabChaos(
              { type: 'chrome_error', code: 'ERR_CONNECTION_RESET', isStoryCrash: true },
              target
            );
          }
          return;
        }
        if (loggedInTabRef.current === other) {
          setKickedTabs((prev) => ({ ...prev, [target]: false, [other]: true }));
          setStats((s) => ({ ...s, kickoutCount: s.kickoutCount + 1 }));
        } else {
          setKickedTabs((prev) => ({ ...prev, [target]: false }));
        }
        setSessionDroppedTabs((prev) => ({ ...prev, [target]: false }));
        setLoggedInTab(target);
        setTabChaos({ type: 'none' });
        setPortalFrozen(false);
        logNetwork('POST', '/jaccount/ulogin', 200, 'OK', delay);
        const modeRoll = Math.random();
        setCrashPortalMode(
          modeRoll < 0.45 ? 'frozen_portal' : modeRoll < 0.75 ? 'raw_html_broken' : 'blank_loading'
        );
      }, delay);
      return;
    }

    if (loggedInTab === other) {
      setKickedTabs((prev) => ({ ...prev, [target]: false, [other]: true }));
      setStats((s) => ({ ...s, kickoutCount: s.kickoutCount + 1 }));
      logConsole('warn', `检测到多端登录，已踢出 ${other}`);
    } else {
      setKickedTabs((prev) => ({ ...prev, [target]: false }));
    }
    setSessionDroppedTabs((prev) => ({ ...prev, [target]: false }));
    setLoginError(null);
    setLoggedInTab(target);
    setTabChaos({ type: 'none' });
    logNetwork('POST', '/jaccount/ulogin', 200, 'OK', 180);
    logConsole('log', `jAccount 登录成功（标签：${target}，学号：${profile.studentId}）`);
  };

  // Community / JWC history helpers
  const currentCommunitySectionId = communityHistory[communityIdx] ?? null;
  const navigateCommunity = (sectionId: string | null) => {
    if (sectionId === currentCommunitySectionId) return;
    setCommunityHistory((prev) => [...prev.slice(0, communityIdx + 1), sectionId]);
    setCommunityIdx((i) => i + 1);
  };

  const currentJwcNoticeId = jwcHistory[jwcIdx] ?? null;
  const navigateJwc = (noticeId: string) => {
    if (noticeId === currentJwcNoticeId) return;
    setJwcHistory((prev) => [...prev.slice(0, jwcIdx + 1), noticeId]);
    setJwcIdx((i) => i + 1);
  };

  const canGoBack =
    activeTab === 'community'
      ? communityIdx > 0
      : activeTab === 'jwc'
      ? jwcIdx > 0
      : false;

  const canGoForward =
    activeTab === 'community'
      ? communityIdx < communityHistory.length - 1
      : activeTab === 'jwc'
      ? jwcIdx < jwcHistory.length - 1
      : false;

  const handleBack = () => {
    if (activeTab === 'community' && communityIdx > 0) setCommunityIdx((i) => i - 1);
    else if (activeTab === 'jwc' && jwcIdx > 0) setJwcIdx((i) => i - 1);
  };

  const handleForward = () => {
    if (activeTab === 'community' && communityIdx < communityHistory.length - 1) {
      setCommunityIdx((i) => i + 1);
    } else if (activeTab === 'jwc' && jwcIdx < jwcHistory.length - 1) {
      setJwcIdx((i) => i + 1);
    }
  };

  const getClock = () => {
    switch (phase) {
      case 'story_haixuan':
        return { date: '2026/12/16', time: '13:20' };
      case 'story_2045_crash':
        return {
          date: '2026/12/28',
          time: crashNoticePublished
            ? formatClockSec(21 * 3600 + 14 * 60, Math.max(0, crashSeconds - crashNoticeAtSec))
            : formatClockSec(20 * 3600 + 44 * 60 + 55, crashSeconds),
        };
      case 'story_repair_window':
        return { date: '2026/12/29', time: adjustNoticePublished ? '16:10' : '15:50' };
      case 'story_re_haixuan_1':
        return { date: '2026/12/29', time: '18:18' };
      case 'story_re_haixuan_2':
        return { date: '2026/12/30', time: jwcReplyDelivered ? '19:31' : '18:12' };
      case 'story_migration_eve':
        return { date: '2026/12/31', time: migrationStage === 'migrating' ? '16:20' : '19:30' };
      case 'story_final_grab':
        return { date: '2026/12/31', time: formatClockSec(20 * 3600 + 45 * 60, finalGrabSeconds) };
      case 'speedrun_countdown':
        return {
          date: '2026/12/28',
          time: formatClockSec(20 * 3600 + 44 * 60 + 55, Math.max(0, 5 - (speedrunTimeLeft ?? 5))),
        };
      case 'speedrun_live':
        return {
          date: '2026/12/28',
          time: formatClockSec(20 * 3600 + 45 * 60, Math.max(0, 90 - (speedrunTimeLeft ?? 90))),
        };
      default:
        return { date: '2026/12/28', time: '20:45:00' };
    }
  };

  const getTaskbarAction = (): { label?: string; disabled?: boolean } => {
    if (phase === 'story_2045_crash' && crashNoticePublished) {
      return { label: '快进到 12/29 15:50 修复窗口期 ▶' };
    }
    if (phase === 'story_migration_eve') {
      return {
        label:
          migrationStage === 'migrating'
            ? '快进到 12/31 19:30 迁移完成 ▶'
            : '快进到 12/31 20:45 跨年夜抢选 ▶',
      };
    }
    if (!hasActiveSession) return {};
    switch (phase) {
      case 'story_haixuan':
        return { label: '快进到 12/24 海选放榜 ▶' };
      case 'story_repair_window':
        return adjustNoticePublished
          ? { label: '快进到 12/29 18:00 第一次海选 ▶' }
          : { label: '快进到 12/29 16:10 查看新通知 ▶' };
      case 'story_re_haixuan_1':
        return { label: '快进到 12/30 放榜 ▶' };
      case 'story_re_haixuan_2':
        return { label: '快进到 12/31 放榜 ▶' };
      case 'story_final_grab':
      case 'speedrun_live':
        return { label: '结束选课并生成课表 ▶' };
      default:
        return {};
    }
  };

  if (phase === 'start') {
    return (
      <>
        <StartScreen
          mode={mode}
          onModeChange={setMode}
          role={role}
          onRoleChange={setRole}
          goalId={goalId}
          onGoalChange={setGoalId}
          lagLevel={lagLevel}
          onLagChange={setLagLevel}
          profile={profile}
          onProfileChange={setProfile}
          enableTutorial={enableTutorial}
          onToggleTutorial={setEnableTutorial}
          savedSession={savedSession}
          onResumeSaved={handleResumeSaved}
          onClearSaved={handleClearSaved}
          collection={collection}
          onOpenCollection={() => setCollectionModalOpen(true)}
          onStart={startSimulation}
        />
        {collectionModalOpen && (
          <CollectionModal
            collection={collection}
            onReset={() => setCollection(clearCollection())}
            onClose={() => setCollectionModalOpen(false)}
          />
        )}
      </>
    );
  }

  if (phase === 'result') {
    return (
      <>
        <ResultReport
          mode={mode}
          role={role}
          goalId={goalId}
          acceptedWafInterview={acceptedWafInterview}
          newlyUnlockedEnding={lastRunUnlock.ending}
          newlyUnlockedTitles={lastRunUnlock.titles}
          onOpenCollection={() => setCollectionModalOpen(true)}
          profile={profile}
          enrollments={enrollments}
          stats={stats}
          onRestart={(m) => {
            phaseGenRef.current += 1;
            resetAct3State();
            resetCommonUi();
            setAcceptedWafInterview(false);
            setMode(m);
            setPhase('start');
          }}
        />
        {collectionModalOpen && (
          <CollectionModal
            collection={collection}
            onReset={() => setCollection(clearCollection())}
            onClose={() => setCollectionModalOpen(false)}
          />
        )}
      </>
    );
  }

  const shuiyuanStage = getShuiyuanUnlockStage({
    phase,
    crashSeconds,
    crashNoticePublished,
    adjustNoticePublished,
    jwcReplyDelivered,
    migrationStage,
    nyDegradedEntered,
    finalGrabSeconds,
    batchDropCount,
  });
  const shuiyuanVisibleBuiltIn =
    shuiyuanStage === 0
      ? SHUIYUAN_POSTS.filter((p) => p.unlockStage === 0)
      : SHUIYUAN_POSTS.filter((p) => p.unlockStage >= 1 && p.unlockStage <= shuiyuanStage);
  const shuiyuanReadIdSet = new Set(shuiyuanReadIds);
  const shuiyuanUnreadCount = shuiyuanVisibleBuiltIn.filter(
    (p) => !shuiyuanReadIdSet.has(p.id)
  ).length;

  const clock = getClock();
  const tbAction = getTaskbarAction();
  const currentUrl =
    activeTab === 'community'
      ? currentCommunitySectionId
        ? `${URL_MAP.community}course/${currentCommunitySectionId}`
        : URL_MAP.community
      : activeTab === 'jwc'
      ? currentJwcNoticeId
        ? `https://www.jwc.sjtu.edu.cn/content.jsp?id=${currentJwcNoticeId}`
        : URL_MAP.jwc
      : activeTab === 'shuiyuan'
      ? shuiyuanStage === 0
        ? SHUIYUAN_PRE_TOPIC_META.url
        : SHUIYUAN_TOPIC_META.url
      : activeTab === 'xuanke2'
      ? loggedInTab !== 'xuanke2'
        ? kickedTabs.xuanke2
          ? URL_MAP.kickout
          : sessionDroppedTabs.xuanke2
          ? URL_MAP.timeout
          : URL_MAP.login
        : URL_MAP.xuanke
      : loggedInTab !== 'xuanke'
      ? kickedTabs.xuanke
        ? URL_MAP.kickout
        : sessionDroppedTabs.xuanke
        ? URL_MAP.timeout
        : URL_MAP.login
      : URL_MAP.xuanke;

  const isChaosVisibleOnActiveTab =
    chaos.type !== 'none' && (chaosScope === 'all' || chaosScope === activeTab);

  const isCurrentTabHanging =
    (chaos.type === 'browser_hang' || (chaos.type === 'white_screen' && !!chaos.statusText)) &&
    chaosScope === activeTab;

  const isCurrentTabXuanke = activeTab === 'xuanke' || activeTab === 'xuanke2';
  const shouldHighlightReload =
    isCurrentTabXuanke &&
    ((isChaosVisibleOnActiveTab &&
      (chaos.type === 'gateway_error' || chaos.type === 'white_screen')) ||
      portalFrozen);

  const getTabTitle = (tabKey: 'xuanke' | 'xuanke2') => {
    if (phase === 'story_migration_eve' && migrationStage === 'migrating') {
      return '服务器正在迁移中';
    }
    const ownsChaos = chaosScope === 'all' || chaosScope === tabKey;
    if (ownsChaos) {
      if (chaos.type === 'chrome_error') return 'i.sjtu.edu.cn';
      if (chaos.type === 'gateway_error') return `${chaos.status} ${chaos.title}`;
      if (chaos.type === 'white_screen') return '无标题';
    }
    return loggedInTab !== tabKey ? '海上浇透大学教学信息服务网' : '自主选课';
  };

  const isBusy =
    chaos.type === 'ajax_loading' ||
    chaos.type === 'browser_hang' ||
    chaos.type === 'rate_limit';

  const renderXuankeTab = (tabKey: 'xuanke' | 'xuanke2') => (
    <>
      {phase === 'story_migration_eve' && migrationStage === 'migrating' ? (
        <ServerMigrationPage
          countdown={migrationCountdown}
          refreshing={migrationRefreshing}
          onRefresh={handleMigrationRefresh}
        />
      ) : loggedInTab !== tabKey ? (
        <JAccountPage
          studentId={profile.studentId}
          isKickout={kickedTabs[tabKey]}
          sessionDropped={sessionDroppedTabs[tabKey]}
          loginError={activeTab === tabKey ? loginError : null}
          onLogin={() => handleLogin(tabKey)}
        />
      ) : phase === 'story_final_grab' && !nyDegradedEntered ? (
        <DegradedPortalHome
          profile={profile}
          enrolledCount={enrollments.length}
          onEnterXuanke={() =>
            withRealisticAjax(
              '正在进入自主选课...',
              () => {
                setNyDegradedEntered(true);
                playClick();
                logConsole('warn', '[降级模式] 已通过极简三按钮入口进入自主选课');
              },
              false,
              '/xsxk/zzxkyzb_cxZzxkYzbIndex.html',
              'GET'
            )
          }
          onOpenTimetable={() => setShowTimetableModal(true)}
        />
      ) : (
        <CoursePortal
          courses={COURSES}
          profile={profile}
          phase={phase}
          enrolledCounts={enrolledCounts}
          capacityOverrides={capacityOverrides}
          hiddenFullSections={hiddenFullSections}
          enrollments={enrollments}
          toast={toast}
          crashPortalMode={crashPortalMode}
          migrationPostZero={phase === 'story_migration_eve' && migrationStage === 'post_zero'}
          showDegradedAiCourses={phase === 'story_final_grab' && nyDegradedEntered}
          creditsGlitchZero={creditsGlitchZero}
          portalFrozen={portalFrozen}
          ghostSectionId={ghostSectionId}
          isBusy={isBusy}
          onCrashPortalInteract={handleCrashPortalInteract}
          onSelect={handleSelect}
          onRequestDrop={(id) => setDropTargetId(id)}
          onOpenTimetableModal={() => setShowTimetableModal(true)}
          focusTarget={portalFocusTarget}
          onConsumeFocusTarget={() => setPortalFocusTarget(null)}
          onLazyExpand={(cb) => {
            if (lagLevel >= 1) {
              withRealisticAjax('正在加载...', cb, false, '/xsxk/zzxkyzb_cxJxbWithKchZzxkYzb.html', 'GET');
            } else {
              cb();
            }
          }}
        />
      )}
    </>
  );

  const dropInfo = dropTargetId ? findSection(dropTargetId) : null;
  const mailUnread = emails.filter((e) => e.unread).length;
  const canSendFeedback =
    mode === 'story' &&
    !jwcReplyDelivered &&
    (phase === 'story_repair_window' ||
      phase === 'story_re_haixuan_1' ||
      phase === 'story_re_haixuan_2');

  return (
    <div className="desktop-shell">
      <BrowserChrome
        activeTab={activeTab}
        hasSecondXuankeTab={hasSecondXuankeTab}
        xuankeTabTitle={getTabTitle('xuanke')}
        xuanke2TabTitle={getTabTitle('xuanke2')}
        jwcUnread={jwcUnread}
        shuiyuanUnread={shuiyuanUnreadCount > 0}
        shuiyuanUnreadCount={shuiyuanUnreadCount}
        shuiyuanTabTitle={shuiyuanStage === 0 ? '水源社区 · 选课广场' : '水源社区 · 抢课依旧卡住'}
        url={currentUrl}
        isLoading={isCurrentTabHanging}
        devToolsOpen={devToolsOpen}
        highlightReload={shouldHighlightReload}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onBack={handleBack}
        onForward={handleForward}
        onSelectTab={(t) => {
          setActiveTab(t);
          if (t === 'jwc') setJwcUnread(false);
        }}
        onOpenSecondXuankeTab={() => {
          if (hasSecondXuankeTab) {
            if (activeTab !== 'xuanke2') {
              setActiveTab('xuanke2');
            }
            return;
          }
          setHasSecondXuankeTab(true);
          setActiveTab('xuanke2');
          if (chaos.type !== 'rate_limit' && chaos.type !== 'wifi_drop') setTabChaos({ type: 'none' });
          if (loggedInTab === 'xuanke') {
            setLoggedInTab('xuanke2');
            setKickedTabs({ xuanke: true, xuanke2: false });
            setStats((s) => ({ ...s, kickoutCount: s.kickoutCount + 1 }));
            logConsole('warn', '新开选课标签页已触发 kickout=1 互踢下线');
          }
        }}
        onCloseSecondXuankeTab={() => {
          setHasSecondXuankeTab(false);
          if (chaosScope === 'xuanke2') {
            crashReqGenRef.current += 1;
            setTabChaos({ type: 'none' });
          }
          if (loggedInTab === 'xuanke2') setLoggedInTab('none');
          if (activeTab === 'xuanke2') setActiveTab('xuanke');
        }}
        onReload={handleBrowserReload}
        onStopLoad={handleStopLoad}
        onToggleDevTools={() => setDevToolsOpen((v) => !v)}
        overlay={
          isChaosVisibleOnActiveTab ? (
            <ChaosOverlay
              state={chaos}
              onRetryCrash={() => {
                if (chaos.type === 'chrome_error' && chaos.isStoryCrash) {
                  handleBrowserReload();
                } else {
                  setTabChaos({ type: 'none' });
                }
              }}
              onDismissCrash={() => setTabChaos({ type: 'none' })}
              onWaitUnresponsive={handleWaitUnresponsive}
              onKillUnresponsive={handleKillUnresponsive}
              onRecoverWifi={() => {
                setTabChaos({ type: 'none' });
                setUsingHotspot(true);
                setStats((s) => ({ ...s, wifiRecovered: (s.wifiRecovered ?? 0) + 1 }));
                playSuccess();
                logConsole('log', '[网络恢复] 已切换手机 5G 热点，继续选课！');
                setToast({ type: 'success', text: '已切换手机 5G 热点，网络已恢复！' });
                pushPeerMessage('我也开热点续命了，流量燃烧中 🔥', { peerIdx: 2 });
              }}
            />
          ) : undefined
        }
        devTools={
          <DevToolsPanel
            override={jwcOverride}
            consoleLogs={consoleLogs}
            networkLogs={networkLogs}
            onChange={(next) => {
              setJwcOverride(next);
              const hasOverride = Boolean(
                next.customTitle || next.customBody || next.customDate || next.customSigner
              );
              if (hasOverride && activeTab !== 'jwc') {
                setActiveTab('jwc');
                setJwcUnread(false);
              }
            }}
            onClearConsole={() => setConsoleLogs([])}
            onClearNetwork={() => setNetworkLogs([])}
            onClose={() => setDevToolsOpen(false)}
          />
        }
      >
        {activeTab === 'xuanke' && renderXuankeTab('xuanke')}
        {activeTab === 'xuanke2' && renderXuankeTab('xuanke2')}
        {activeTab === 'community' && (
          <CommunityTab
            courses={COURSES}
            selectedSectionId={currentCommunitySectionId}
            onSelectSection={navigateCommunity}
            wishlistSectionIds={wishlistSectionIds}
            onToggleWishlist={handleToggleWishlist}
            onJumpToPortal={handleJumpToPortal}
          />
        )}
        {activeTab === 'jwc' && (
          <JwcTab
            actIndex={jwcActIndex}
            override={jwcOverride}
            selectedNoticeId={currentJwcNoticeId}
            extraNotices={dynamicNotices}
            onSelectNotice={navigateJwc}
            onNoticeViewed={() => setJwcUnread(false)}
          />
        )}
        {activeTab === 'shuiyuan' && (
          <ShuiyuanTab
            unlockStage={shuiyuanStage}
            clockDate={clock.date}
            clockTime={clock.time}
            profile={profile}
            userPosts={shuiyuanUserPosts}
            readPostIds={shuiyuanReadIdSet}
            onAddUserPost={(p) => setShuiyuanUserPosts((prev) => [...prev, p])}
            onMarkPostsRead={(ids) =>
              setShuiyuanReadIds((prev) => Array.from(new Set([...prev, ...ids])))
            }
            onInteract={() => {
              playClick();
              setStats((s) => ({ ...s, shuiyuanInteracted: true }));
            }}
          />
        )}
      </BrowserChrome>

      <WindowsTaskbar
        clockDate={clock.date}
        clockTime={clock.time}
        role={role}
        openWindows={openWindows}
        onToggleWindow={toggleWindow}
        chatUnread={chatUnread}
        mailUnread={mailUnread}
        scriptRunning={scriptRunning}
        goalPassed={goalId !== 'free' && evaluateChallengeGoal(goalId, enrollments, COURSES).passed}
        actionLabel={tbAction.label}
        actionDisabled={tbAction.disabled}
        notifications={notifications}
        onNotificationClick={(target) => {
          setSysToast(null);
          if (target) {
            if (chaosRef.current.type !== 'wifi_drop' && chaosRef.current.type !== 'rate_limit') {
              setTabChaos({ type: 'none' });
            }
            setActiveTab(target);
            if (target === 'jwc') setJwcUnread(false);
          } else {
            openFloatingWindow('mail');
          }
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        }}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onAction={handleTaskbarAction}
        onOpenTutorial={() => {
          setPhaseGuideDismissed(false);
          setTutorialStep(0);
        }}
        onBackToStart={() => {
          phaseGenRef.current += 1;
          resetAct3State();
          resetCommonUi();
          setSavedSession(loadSession());
          setPhase('start');
        }}
        speedrunSecondsLeft={
          phase === 'speedrun_countdown' || phase === 'speedrun_live' ? speedrunTimeLeft : null
        }
        muted={soundMuted}
        onToggleMute={handleToggleMute}
        usingHotspot={usingHotspot}
      />

      {openWindows.chat && (
        <ChatGroupWindow
          messages={chatMessages}
          courses={COURSES}
          enrolledCounts={enrolledCounts}
          capacityOverrides={capacityOverrides}
          enrolledCourseIds={new Set(enrollments.map((e) => e.courseId))}
          jwcReplyDelivered={jwcReplyDelivered}
          migrationStage={phase === 'story_migration_eve' ? migrationStage : 'none'}
          isWave2Final={phase === 'story_final_grab'}
          onSendMessage={handleSendChatMessage}
          onJumpToPortal={(secId) => {
            setActiveTab(
              loggedInTabRef.current === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke'
            );
            setOpenWindows((prev) => ({ ...prev, chat: false }));
            if (secId) {
              const info = findSection(secId);
              if (info) {
                setPortalFocusTarget({
                  courseId: info.course.id,
                  category: info.course.category,
                  nonce: Date.now(),
                });
              }
            }
          }}
          onClose={() => setOpenWindows((prev) => ({ ...prev, chat: false }))}
          zIndex={620 + windowOrder.indexOf('chat') * 10}
          onFocus={() => focusWindow('chat')}
        />
      )}

      {openWindows.notepad && (
        <NotepadWindow
          goalId={goalId}
          enrollments={enrollments}
          courses={COURSES}
          notes={notepadText}
          onNotesChange={setNotepadText}
          wishlistSectionIds={wishlistSectionIds}
          onRemoveWishlist={handleToggleWishlist}
          onClearWishlist={() => setWishlistSectionIds([])}
          onJumpToPortal={handleJumpToPortal}
          role={role}
          onSyncWishlistToScript={handleSyncWishlistToScript}
          onClose={() => setOpenWindows((prev) => ({ ...prev, notepad: false }))}
          zIndex={620 + windowOrder.indexOf('notepad') * 10}
          onFocus={() => focusWindow('notepad')}
        />
      )}

      {openWindows.mail && (
        <MailClientWindow
          emails={emails}
          canSendFeedback={canSendFeedback}
          feedbackSent={feedbackEmailSent}
          onSelectEmail={handleSelectEmail}
          onSendFeedback={handleSendFeedbackEmail}
          onClose={() => setOpenWindows((prev) => ({ ...prev, mail: false }))}
          zIndex={620 + windowOrder.indexOf('mail') * 10}
          onFocus={() => focusWindow('mail')}
        />
      )}

      {role === 'scripter' && openWindows.script && (
        <ScriptTerminalWindow
          courses={COURSES}
          enrolledCourseIds={new Set(enrollments.map((e) => e.courseId))}
          hiddenFullSections={hiddenFullSections}
          studentId={profile.studentId || '114514'}
          isLoggedIn={hasActiveSession}
          config={scriptConfig}
          onConfigChange={(next) => {
            scriptConfigRef.current = next;
            setScriptConfig(next);
          }}
          running={scriptRunning}
          onToggleRunning={() => {
            if (scriptRunning) {
              setScriptRunning(false);
              pushScriptLog('warn', '已手动停止脚本。');
              return;
            }
            const curCfg = scriptConfigRef.current;
            if (curCfg.targetSectionIds.length === 0) {
              pushScriptLog('warn', '[WARN] TARGETS 为空，请先在「目标教学班」标签页勾选至少一个目标教学班');
              return;
            }
            setScriptRunning(true);
            pushScriptLog(
              'info',
              `启动模拟并发 (${curCfg.threads} 线程 / ${curCfg.intervalMs}ms)...`
            );
          }}
          serverLoad={serverLoad}
          wafRisk={wafRisk}
          runStats={scriptRunStats}
          logs={scriptLogs}
          onClearLogs={() => setScriptLogs([])}
          onClose={() => setOpenWindows((prev) => ({ ...prev, script: false }))}
          zIndex={620 + windowOrder.indexOf('script') * 10}
          onFocus={() => focusWindow('script')}
        />
      )}

      {wafArrestModal && (
        <div className="modal-backdrop">
          <div className="modal-card waf-arrest-card" style={{ maxWidth: 480 }}>
            <div className="modal-hdr waf-arrest-hdr">
              <strong>🚨 教务处异常访问锁定 (WAF-403)</strong>
            </div>
            <div className="modal-body" style={{ lineHeight: 1.7 }}>
              <p style={{ marginTop: 0 }}>
                网络信息中心监测到学号 <strong>{profile.studentId || '114514'}</strong>{' '}
                在短时间内发出大量异常选课请求，已触发全校最高级别防护策略！
              </p>
              <p style={{ fontSize: 12.5, color: '#6b7280', marginBottom: 0 }}>
                提示：你当前处于纯本地前端沙盒，请选择接下来的剧情走向：
              </p>
            </div>
            <div className="modal-ftr">
              <button
                type="button"
                className="btn-zf-reset"
                onClick={() => {
                  setWafArrestModal(false);
                  setWafRisk(30);
                  pushScriptLog('warn', '[WAF] 已提交《文明选课检讨书》，风控值降至 30%');
                  pushPeerMessage('刚才群里好像有大佬被 WAF 锁号写检讨了哈哈哈', { peerIdx: 1 });
                }}
              >
                写检讨解封继续手抢
              </button>
              <button
                type="button"
                className="zf-op-btn drop"
                onClick={() => {
                  setScriptRunning(false);
                  setWafArrestModal(false);
                  setAcceptedWafInterview(true);
                  setStats((s) => ({ ...s, endTime: Date.now() }));
                  setPhase('result');
                }}
              >
                接受教务处约谈
              </button>
            </div>
          </div>
        </div>
      )}

      {sysToast && (
        <div
          className="win-sys-toast"
          role="button"
          tabIndex={0}
          onClick={() => {
            const targetWin = sysToast.targetWindow;
            const target = sysToast.targetTab ?? 'jwc';
            setSysToast(null);
            if (targetWin) {
              openFloatingWindow(targetWin);
            } else {
              if (chaosRef.current.type !== 'wifi_drop' && chaosRef.current.type !== 'rate_limit') {
                setTabChaos({ type: 'none' });
              }
              setActiveTab(target);
              if (target === 'jwc') setJwcUnread(false);
            }
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              const targetWin = sysToast.targetWindow;
              const target = sysToast.targetTab ?? 'jwc';
              setSysToast(null);
              if (targetWin) {
                openFloatingWindow(targetWin);
              } else {
                if (chaosRef.current.type !== 'wifi_drop' && chaosRef.current.type !== 'rate_limit') {
                  setTabChaos({ type: 'none' });
                }
                setActiveTab(target);
                if (target === 'jwc') setJwcUnread(false);
              }
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
            }
          }}
        >
          <div className="win-sys-toast-content">
            <div className="win-sys-toast-title">{sysToast.title}</div>
            <div className="win-sys-toast-body">{sysToast.body}</div>
          </div>
          <button
            type="button"
            className="win-sys-toast-close"
            aria-label="关闭通知"
            onClick={(e) => {
              e.stopPropagation();
              setSysToast(null);
            }}
          >
            ×
          </button>
        </div>
      )}

      {transitionText && (
        <div className="time-transition-screen">
          <div className="time-transition-text">{transitionText}</div>
        </div>
      )}

      <TutorialOverlay
        step={hasActiveSession ? tutorialStep : null}
        mode={mode}
        role={role}
        phase={phase}
        hasActiveSession={hasActiveSession}
        crashSeconds={crashSeconds}
        crashNoticePublished={crashNoticePublished}
        adjustNoticePublished={adjustNoticePublished}
        jwcReplyDelivered={jwcReplyDelivered}
        migrationStage={migrationStage}
        nyDegradedEntered={nyDegradedEntered}
        showPhaseGuide={!phaseGuideDismissed && !transitionText && !lotteryModal && !wafArrestModal}
        onPrev={() => setTutorialStep((s) => (s === null ? null : Math.max(0, s - 1)))}
        onNext={() =>
          setTutorialStep((s) =>
            s === null || s + 1 >= getTutorialSteps(role, mode).length ? null : s + 1
          )
        }
        onClose={() => setTutorialStep(null)}
        onDismissPhaseGuide={() => setPhaseGuideDismissed(true)}
        onReopenWalkthrough={() => {
          setPhaseGuideDismissed(false);
          setTutorialStep(0);
        }}
      />

      {lotteryModal && (
        <ComparisonModal
          title={lotteryModal.title}
          beforeEnrollments={lotteryModal.before}
          afterEnrollments={lotteryModal.after}
          won={lotteryModal.won}
          lost={lotteryModal.lost}
          nextLabel={lotteryModal.nextLabel}
          onContinue={() => {
            const { nextPhase, nextTransition } = lotteryModal;
            setLotteryModal(null);
            const apply = () => {
              setPortalFocusTarget(null);
              setPhase(nextPhase);
              setActiveTab(
                loggedInTabRef.current === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke'
              );
              if (nextPhase === 'story_2045_crash') {
                resetAct3State();
                crashDeckRef.current = buildCrashDeck(true);
                logConsole('warn', '已进入 12/28 20:44:55 抢选阶段');
              } else if (nextPhase === 'story_migration_eve') {
                const empty = new Set<string>();
                hiddenFullSectionsRef.current = empty;
                setHiddenFullSections(empty);
                setMigrationStage('migrating');
                migrationStageRef.current = 'migrating';
                setMigrationCountdown(51);
                setMigrationRefreshing(false);
                migrationRefreshCountRef.current = 0;
                setStats((s) => ({ ...s, witnessedMigration: true }));
                logConsole('warn', '已进入 12/31 16:20 服务器迁移维护页');
              } else if (nextPhase === 'story_final_grab') {
                const empty = new Set<string>();
                hiddenFullSectionsRef.current = empty;
                setHiddenFullSections(empty);
                setFinalGrabSeconds(0);
                setBatchDropCount(0);
                setNyDegradedEntered(false);
                setCreditsGlitchZero(false);
                creditsGlitchTriggeredRef.current = false;
                batchDropSectionIdsRef.current = new Set();
                logConsole('log', '已进入 12/31 20:45:00 跨年夜抢选后半阶段（已重新开放全部教学班）');
              }
            };
            if (nextTransition) flashTransition(nextTransition, apply);
            else {
              phaseGenRef.current += 1;
              apply();
            }
          }}
        />
      )}

      {showTimetableModal && (
        <div className="modal-backdrop" onClick={() => setShowTimetableModal(false)}>
          <div
            className="modal-card wide"
            style={{ maxWidth: 1020 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-hdr">
              <strong>个人课表</strong>
              <button
                type="button"
                className="btn-zf-reset"
                onClick={() => setShowTimetableModal(false)}
              >
                关闭
              </button>
            </div>
            <div className="modal-body">
              <PrintTimetableSheet
                enrollments={enrollments}
                profile={profile}
                printDate={clock.date.replace(/\//g, '-')}
                exported={timetableExported}
                onExport={() => {
                  const items = enrollments
                    .map((e) => {
                      const f = findSection(e.sectionId);
                      return f ? { ...f, enrollment: e } : null;
                    })
                    .filter((x): x is NonNullable<typeof x> => x !== null);
                  if (
                    exportTimetablePng(
                      items,
                      profile,
                      '2026-2027学年第2学期',
                      clock.date.replace(/\//g, '-')
                    )
                  ) {
                    setTimetableExported(true);
                    setTimeout(() => setTimetableExported(false), 2000);
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {dropInfo && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="modal-hdr">
              <strong>退选确认</strong>
            </div>
            <div className="modal-body">
              确认退选 <strong>{dropInfo.course.name}（{dropInfo.section.teacher}）</strong>？
            </div>
            <div className="modal-ftr">
              <button type="button" className="btn-zf-reset" onClick={() => setDropTargetId(null)}>
                取消
              </button>
              <button type="button" className="zf-op-btn drop" onClick={handleConfirmDrop}>
                确定退选
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
