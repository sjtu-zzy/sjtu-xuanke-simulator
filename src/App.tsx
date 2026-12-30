import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrowserTabId,
  ConsoleLogEntry,
  Course,
  Enrollment,
  GameMode,
  GameStats,
  JwcOverride,
  LagLevel,
  NetworkLogEntry,
  RoundPhase,
  SavedSessionState,
  Section,
  StudentProfile,
  SystemNotificationItem,
} from './types';
import { ALL_SECTIONS, COURSES, findSection } from './data/courses';
import { JWC_NOTICES } from './data/notices';
import { hasTimeOverlap } from './utils/schedule';
import { runLotteryRound } from './utils/lottery';
import { buildCrashDeck, CrashOutcome, rollNoticeTargetSec } from './utils/crashDeck';
import { clearSession, loadSession, saveSession } from './utils/storage';
import { StartScreen } from './components/StartScreen';
import { BrowserChrome } from './components/BrowserChrome';
import { DevToolsPanel } from './components/DevToolsPanel';
import { WindowsTaskbar } from './components/WindowsTaskbar';
import { JAccountPage } from './components/JAccountPage';
import { CoursePortal, CrashPortalMode } from './components/CoursePortal';
import { CommunityTab } from './components/CommunityTab';
import { JwcTab } from './components/JwcTab';
import { ChaosOverlay, ChaosState } from './components/ChaosOverlay';
import { ComparisonModal } from './components/ComparisonModal';
import { PrintTimetableSheet, ResultReport } from './components/ResultReport';
import { TUTORIAL_STEPS, TutorialOverlay } from './components/TutorialOverlay';
import { exportTimetablePng } from './utils/exportTimetable';

const URL_MAP: Record<string, string> = {
  login: 'https://i.sjtu.edu.cn/xtgl/login_slogin.html',
  kickout: 'https://i.sjtu.edu.cn/xtgl/login_slogin.html?kickout=1',
  timeout: 'https://i.sjtu.edu.cn/xtgl/login_slogin.html?timeout=1',
  xuanke: 'https://i.sjtu.edu.cn/xsxk/zzxkyzb_cxZzxkYzbIndex.html?gnmkdm=N253512&layout=default',
  community: 'https://course.sjtu.plus/',
  jwc: 'https://www.jwc.sjtu.edu.cn/content.jsp?urltype=news.NewsContentUrl&wbtreeid=1222&wbnewsid=138561',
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
});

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
  const [lagLevel, setLagLevel] = useState<LagLevel>(1);
  const [profile, setProfile] = useState<StudentProfile>({ name: '张三', studentId: '114514' });
  const [enableTutorial, setEnableTutorial] = useState(true);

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

  const [enrolledCounts, setEnrolledCounts] = useState<Record<string, number>>(() =>
    createInitialCounts('story')
  );
  const [hiddenFullSections, setHiddenFullSections] = useState<Set<string>>(new Set());
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [stats, setStats] = useState<GameStats>(createEmptyStats);

  const [toast, setToast] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(
    null
  );
  const [sysToast, setSysToast] = useState<{ title: string; body: string } | null>(null);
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

  const [lotteryModal, setLotteryModal] = useState<LotteryModalData | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [showTimetableModal, setShowTimetableModal] = useState(false);
  const [timetableExported, setTimetableExported] = useState(false);
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);
  const [transitionText, setTransitionText] = useState<string | null>(null);
  const [speedrunTimeLeft, setSpeedrunTimeLeft] = useState<number | null>(null);

  const clickTimesRef = useRef<number[]>([]);
  const phaseGenRef = useRef(0);
  const crashReqGenRef = useRef(0);
  const crashDeckRef = useRef<CrashOutcome[]>([]);
  const crashNoticeTargetSecRef = useRef<number>(95);
  const enrolledCountsRef = useRef(enrolledCounts);
  const enrollmentsRef = useRef(enrollments);
  const activeTabRef = useRef(activeTab);
  const loggedInTabRef = useRef(loggedInTab);
  const handleBrowserReloadRef = useRef<() => void>(() => {});
  const logSeqRef = useRef(0);

  enrolledCountsRef.current = enrolledCounts;
  enrollmentsRef.current = enrollments;
  activeTabRef.current = activeTab;
  loggedInTabRef.current = loggedInTab;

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

  const pushSystemNotification = useCallback(
    (title: string, body: string, targetTab: BrowserTabId = 'jwc') => {
      logSeqRef.current += 1;
      const item: SystemNotificationItem = {
        id: `sn-${logSeqRef.current}`,
        title,
        body,
        time: nowTimeStr(),
        read: false,
        targetTab,
      };
      setNotifications((prev) => [item, ...prev].slice(0, 20));
      setSysToast({ title, body });
    },
    []
  );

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
    };
    saveSession(payload);
  }, [
    phase,
    mode,
    lagLevel,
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
        if (lotteryModal || showTimetableModal || dropTargetId) return;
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
    clickTimesRef.current = [];
  }, [setTabChaos]);

  const startSimulation = useCallback(() => {
    phaseGenRef.current += 1;
    clearSession();
    setSavedSession(null);
    setProfile((prev) => ({
      name: prev.name.trim() || '张三',
      studentId: prev.studentId.trim() || '114514',
    }));
    resetCommonUi();
    setJwcActIndex(1);
    setJwcUnread(false);
    const initialCounts = createInitialCounts(mode);
    setEnrolledCounts(initialCounts);
    enrolledCountsRef.current = initialCounts;
    setHiddenFullSections(new Set());
    setEnrollments([]);
    enrollmentsRef.current = [];
    setStats(createEmptyStats());
    setNetworkLogs([]);
    setConsoleLogs([]);
    setNotifications([]);
    resetAct3State();
    setFinalGrabSeconds(0);
    setAdjustNoticePublished(false);

    logConsole('log', `已启动「${mode === 'story' ? '完整还原模式' : '纯抢选极限模式'}」，等待 jAccount 登录...`);

    if (mode === 'story') {
      setPhase('story_haixuan');
      setSpeedrunTimeLeft(null);
      setTutorialStep(enableTutorial ? 0 : null);
    } else {
      setPhase('speedrun_countdown');
      setSpeedrunTimeLeft(5);
      setTutorialStep(null);
    }
  }, [mode, enableTutorial, resetAct3State, resetCommonUi, logConsole]);

  const handleResumeSaved = useCallback(() => {
    if (!savedSession) return;
    phaseGenRef.current += 1;
    resetCommonUi();
    setMode(savedSession.mode);
    setLagLevel(savedSession.lagLevel);
    setProfile(savedSession.profile);
    setEnableTutorial(savedSession.enableTutorial);
    setEnrolledCounts(savedSession.enrolledCounts);
    enrolledCountsRef.current = savedSession.enrolledCounts;
    setHiddenFullSections(new Set(savedSession.hiddenFullSectionIds));
    setEnrollments(savedSession.enrollments);
    enrollmentsRef.current = savedSession.enrollments;
    setStats(savedSession.stats);
    setJwcActIndex(savedSession.jwcActIndex);
    setAdjustNoticePublished(savedSession.adjustNoticePublished);
    setCrashNoticePublished(savedSession.crashNoticePublished);
    setCrashSeconds(savedSession.crashSeconds);
    crashNoticeTargetSecRef.current = rollNoticeTargetSec();
    setSpeedrunTimeLeft(savedSession.speedrunTimeLeft);
    setPhase(savedSession.phase);
    if (savedSession.phase === 'story_2045_crash') {
      crashDeckRef.current = buildCrashDeck(true);
    }
    logConsole('log', `已恢复本地存档：${savedSession.phase}（需重新通过验证码登录）`);
  }, [savedSession, resetCommonUi, logConsole]);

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
    setJwcActIndex(3);
    if (activeTabRef.current !== 'jwc') setJwcUnread(true);
    pushSystemNotification(
      '海上浇透大学教务处',
      '发布新通知：关于抢选暂停的紧急通知 — 点击查看',
      'jwc'
    );
    logConsole('warn', '[教务处] 已发布《关于抢选暂停的紧急通知》');
  }, [phase, crashSeconds, crashNoticePublished, pushSystemNotification, logConsole]);

  // Speedrun timer
  useEffect(() => {
    if (phase !== 'speedrun_countdown' && phase !== 'speedrun_live') return;
    if (!hasActiveSession || speedrunTimeLeft === null) return;
    if (speedrunTimeLeft <= 0) {
      phaseGenRef.current += 1;
      if (phase === 'speedrun_countdown') {
        setPhase('speedrun_live');
        setSpeedrunTimeLeft(90);
        logConsole('log', '20:45:00 开闸！纯抢选正式开始');
      } else {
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
  }, [phase, hasActiveSession, speedrunTimeLeft, setTabChaos, logConsole]);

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
              const target = Math.round(s.capacity * s.botDemand);
              if (cur < target && Math.random() < 0.45) {
                next[s.id] = cur + Math.max(1, Math.round((target - cur) * 0.12));
              }
            } else {
              if (cur < s.capacity && Math.random() < 0.24 + s.botSpeed * 0.22) {
                next[s.id] = cur + 1;
              } else if (cur >= s.capacity && Math.random() < 0.08 && s.review.rating >= 4.0) {
                next[s.id] = s.capacity - 1;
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
      chaos.type === 'rate_limit'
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
        setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        const r = Math.random();
        if (r < 0.45) {
          setTabChaos({ type: 'none' });
          logNetwork(method, apiPath, 504, 'Gateway Time-out', delay);
          logConsole('error', `${method} ${apiPath} 504 (系统繁忙/超时)`);
          setToast({
            type: 'error',
            text: Math.random() < 0.5 ? '选课失败：系统繁忙，请稍后再试' : '选课失败：服务器响应超时 (504)',
          });
        } else if (r < 0.65) {
          const st = Math.random() < 0.5 ? 502 : 504;
          const title = st === 502 ? 'Bad Gateway' : 'Gateway Time-out';
          logNetwork(method, apiPath, st, title, delay);
          logConsole('error', `${method} ${apiPath} ${st} ${title}`);
          setTabChaos({ type: 'gateway_error', status: st, title, isStoryCrash: false }, scopeTab);
        } else if (r < 0.8) {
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
          setLoggedInTab('none');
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
          setLoggedInTab('none');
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
      chaos.type === 'browser_hang'
    ) {
      return;
    }
    if (checkRateLimit()) return;
    if (phase === 'story_repair_window') return;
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
        if (!isLottery && cur >= section.capacity) {
          setToast({ type: 'error', text: `该教学班人数已满（${cur}/${section.capacity}）！` });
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
        const nextCounts = { ...enrolledCountsRef.current, [section.id]: cur + 1 };
        enrolledCountsRef.current = nextCounts;
        setEnrolledCounts((prev) => ({
          ...prev,
          [section.id]: (prev[section.id] ?? section.initialEnrolled) + 1,
        }));
        const nextEnrollments: Enrollment[] = [
          ...latestEnrollments,
          {
            sectionId: section.id,
            courseId: course.id,
            status: isLottery ? 'pending' : 'enrolled',
            round: phase,
          },
        ];
        enrollmentsRef.current = nextEnrollments;
        setEnrollments(nextEnrollments);
        logConsole('log', `${isLottery ? '已加入志愿' : '选课成功'}：${course.name}（${section.teacher}）`);
        setToast({
          type: 'success',
          text: isLottery ? '已选入志愿，等待筛选。' : '选课成功！',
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
        'story_final_grab',
        '进入 12月31日 20:45 抢选后半阶段',
        '2026年12月31日  20:45',
        false
      );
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
    if (chaos.type === 'rate_limit') return;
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
      chaos.type === 'ajax_loading'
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
        return { date: '2026/12/28', time: formatClockSec(20 * 3600 + 44 * 60 + 55, crashSeconds) };
      case 'story_repair_window':
        return { date: '2026/12/29', time: adjustNoticePublished ? '16:10' : '15:50' };
      case 'story_re_haixuan_1':
        return { date: '2026/12/29', time: '18:18' };
      case 'story_re_haixuan_2':
        return { date: '2026/12/30', time: '18:12' };
      case 'story_final_grab':
        return { date: '2026/12/31', time: formatClockSec(20 * 3600 + 45 * 60, finalGrabSeconds) };
      case 'speedrun_countdown':
        return {
          date: '2026/12/28',
          time: `20:44:${String(60 - (speedrunTimeLeft ?? 5)).padStart(2, '0')}`,
        };
      default:
        return { date: '2026/12/28', time: '20:45' };
    }
  };

  const getTaskbarAction = (): { label?: string; disabled?: boolean } => {
    if (phase === 'story_2045_crash' && crashNoticePublished) {
      return { label: '快进到 12/29 15:50 修复窗口期 ▶' };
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
      <StartScreen
        mode={mode}
        onModeChange={setMode}
        lagLevel={lagLevel}
        onLagChange={setLagLevel}
        profile={profile}
        onProfileChange={setProfile}
        enableTutorial={enableTutorial}
        onToggleTutorial={setEnableTutorial}
        savedSession={savedSession}
        onResumeSaved={handleResumeSaved}
        onClearSaved={handleClearSaved}
        onStart={startSimulation}
      />
    );
  }

  if (phase === 'result') {
    return (
      <ResultReport
        mode={mode}
        profile={profile}
        enrollments={enrollments}
        stats={stats}
        onRestart={(m) => {
          phaseGenRef.current += 1;
          resetAct3State();
          resetCommonUi();
          setMode(m);
          setPhase('start');
        }}
      />
    );
  }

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
      {loggedInTab !== tabKey ? (
        <JAccountPage
          studentId={profile.studentId}
          isKickout={kickedTabs[tabKey]}
          sessionDropped={sessionDroppedTabs[tabKey]}
          loginError={activeTab === tabKey ? loginError : null}
          onLogin={() => handleLogin(tabKey)}
        />
      ) : (
        <CoursePortal
          courses={COURSES}
          profile={profile}
          phase={phase}
          enrolledCounts={enrolledCounts}
          hiddenFullSections={hiddenFullSections}
          enrollments={enrollments}
          toast={toast}
          crashPortalMode={crashPortalMode}
          portalFrozen={portalFrozen}
          ghostSectionId={ghostSectionId}
          isBusy={isBusy}
          onCrashPortalInteract={handleCrashPortalInteract}
          onSelect={handleSelect}
          onRequestDrop={(id) => setDropTargetId(id)}
          onOpenTimetableModal={() => setShowTimetableModal(true)}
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

  return (
    <div className="desktop-shell">
      <BrowserChrome
        activeTab={activeTab}
        hasSecondXuankeTab={hasSecondXuankeTab}
        xuankeTabTitle={getTabTitle('xuanke')}
        xuanke2TabTitle={getTabTitle('xuanke2')}
        jwcUnread={jwcUnread}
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
          setHasSecondXuankeTab(true);
          setActiveTab('xuanke2');
          if (chaos.type !== 'rate_limit') setTabChaos({ type: 'none' });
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
              if (activeTab !== 'jwc') {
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
          />
        )}
        {activeTab === 'jwc' && (
          <JwcTab
            actIndex={jwcActIndex}
            override={jwcOverride}
            selectedNoticeId={currentJwcNoticeId}
            onSelectNotice={navigateJwc}
            onNoticeViewed={() => setJwcUnread(false)}
          />
        )}
      </BrowserChrome>

      <WindowsTaskbar
        clockDate={clock.date}
        clockTime={clock.time}
        actionLabel={tbAction.label}
        actionDisabled={tbAction.disabled}
        notifications={notifications}
        onNotificationClick={(target) => {
          setSysToast(null);
          setTabChaos({ type: 'none' });
          if (target) {
            setActiveTab(target);
            if (target === 'jwc') setJwcUnread(false);
          }
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        }}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onAction={handleTaskbarAction}
        onOpenTutorial={mode === 'story' ? () => setTutorialStep(0) : undefined}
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
      />

      {sysToast && (
        <div
          className="win-sys-toast"
          role="button"
          tabIndex={0}
          onClick={() => {
            setSysToast(null);
            setTabChaos({ type: 'none' });
            setActiveTab('jwc');
            setJwcUnread(false);
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setSysToast(null);
              setTabChaos({ type: 'none' });
              setActiveTab('jwc');
              setJwcUnread(false);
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
        onPrev={() => setTutorialStep((s) => (s === null ? null : Math.max(0, s - 1)))}
        onNext={() =>
          setTutorialStep((s) => (s === null || s + 1 >= TUTORIAL_STEPS.length ? null : s + 1))
        }
        onClose={() => setTutorialStep(null)}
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
              setPhase(nextPhase);
              setActiveTab(
                loggedInTabRef.current === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke'
              );
              if (nextPhase === 'story_2045_crash') {
                resetAct3State();
                crashDeckRef.current = buildCrashDeck(true);
                logConsole('warn', '已进入 12/28 20:44:55 抢选阶段');
              } else if (nextPhase === 'story_final_grab') {
                setFinalGrabSeconds(0);
                logConsole('log', '已进入 12/31 20:45:00 跨年夜抢选后半阶段');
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
