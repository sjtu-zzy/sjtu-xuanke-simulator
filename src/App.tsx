import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrowserTabId,
  Course,
  Enrollment,
  GameMode,
  GameStats,
  JwcOverride,
  LagLevel,
  RoundPhase,
  Section,
  StudentProfile,
} from './types';
import { ALL_SECTIONS, COURSES, findSection } from './data/courses';
import { StartScreen } from './components/StartScreen';
import { BrowserChrome } from './components/BrowserChrome';
import { DevToolsPanel } from './components/DevToolsPanel';
import { WindowsTaskbar } from './components/WindowsTaskbar';
import { JAccountPage } from './components/JAccountPage';
import { CoursePortal, CrashPortalMode, hasTimeOverlap } from './components/CoursePortal';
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

type CrashOutcome =
  | 'frozen_portal'
  | 'session_dropped'
  | 'blank_loading'
  | 'gateway_502'
  | 'gateway_504'
  | 'chrome_empty'
  | 'chrome_reset'
  | 'chrome_timeout'
  | 'stale_empty';

const shuffle = <T,>(arr: T[]): T[] => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const rollNoticeTargetSec = () => 5 + 75 + Math.floor(Math.random() * 41);

const buildCrashDeck = (guaranteeEarlyVaried = false): CrashOutcome[] => {
  const all: CrashOutcome[] = [
    'frozen_portal',
    'session_dropped',
    'blank_loading',
    'gateway_502',
    'gateway_504',
    'chrome_empty',
    'chrome_reset',
    'chrome_timeout',
    'stale_empty',
  ];
  if (!guaranteeEarlyVaried) {
    return shuffle(all);
  }
  const restPool = shuffle<CrashOutcome>([
    'blank_loading',
    'gateway_502',
    'gateway_504',
    'chrome_empty',
    'chrome_reset',
    'chrome_timeout',
    'stale_empty',
  ]);
  const early = shuffle<CrashOutcome>(['frozen_portal', 'session_dropped', restPool.pop()!]);
  return [...early, ...restPool];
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
  const [mode, setMode] = useState<GameMode>('story');
  const [lagLevel, setLagLevel] = useState<LagLevel>(1);
  const [profile, setProfile] = useState<StudentProfile>({ name: '张三', studentId: '525010910001' });
  const [enableTutorial, setEnableTutorial] = useState(true);

  const [phase, setPhase] = useState<RoundPhase>('start');
  const [activeTab, setActiveTab] = useState<BrowserTabId>('xuanke');
  const [hasSecondXuankeTab, setHasSecondXuankeTab] = useState(false);
  const [loggedInTab, setLoggedInTab] = useState<'none' | 'xuanke' | 'xuanke2'>('none');
  const [kickedTabs, setKickedTabs] = useState<{ xuanke: boolean; xuanke2: boolean }>({
    xuanke: false,
    xuanke2: false,
  });

  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const [jwcOverride, setJwcOverride] = useState<JwcOverride>({ preset: 'none' });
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
  const [chaos, setChaos] = useState<ChaosState>({ type: 'none' });
  const [crashPortalMode, setCrashPortalMode] = useState<CrashPortalMode>('not_open');
  const [portalFrozen, setPortalFrozen] = useState(false);
  const [sessionDroppedTabs, setSessionDroppedTabs] = useState<{ xuanke: boolean; xuanke2: boolean }>({
    xuanke: false,
    xuanke2: false,
  });
  const [loginError, setLoginError] = useState<string | null>(null);
  const [crashSeconds, setCrashSeconds] = useState(0);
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

  enrolledCountsRef.current = enrolledCounts;
  enrollmentsRef.current = enrollments;
  activeTabRef.current = activeTab;
  loggedInTabRef.current = loggedInTab;

  const hasActiveSession =
    loggedInTab === 'xuanke' || (loggedInTab === 'xuanke2' && hasSecondXuankeTab);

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
    setSessionDroppedTabs({ xuanke: false, xuanke2: false });
    setLoginError(null);
    setCrashSeconds(0);
    setCrashNoticePublished(false);
  }, []);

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

  const startSimulation = useCallback(() => {
    phaseGenRef.current += 1;
    setProfile((prev) => ({
      name: prev.name.trim() || '张三',
      studentId: prev.studentId.trim() || '525010910001',
    }));
    setActiveTab('xuanke');
    setHasSecondXuankeTab(false);
    setLoggedInTab('none');
    setKickedTabs({ xuanke: false, xuanke2: false });
    setDevToolsOpen(false);
    setJwcOverride({ preset: 'none' });
    setJwcActIndex(1);
    setJwcUnread(false);
    const initialCounts = createInitialCounts(mode);
    setEnrolledCounts(initialCounts);
    enrolledCountsRef.current = initialCounts;
    setHiddenFullSections(new Set());
    setEnrollments([]);
    enrollmentsRef.current = [];
    setStats(createEmptyStats());
    setToast(null);
    setSysToast(null);
    setChaos({ type: 'none' });
    resetAct3State();
    setAdjustNoticePublished(false);
    setLotteryModal(null);
    setDropTargetId(null);
    setShowTimetableModal(false);
    setTransitionText(null);
    clickTimesRef.current = [];

    if (mode === 'story') {
      setPhase('story_haixuan');
      setSpeedrunTimeLeft(null);
      setTutorialStep(enableTutorial ? 0 : null);
    } else {
      setPhase('speedrun_countdown');
      setSpeedrunTimeLeft(5);
      setTutorialStep(null);
    }
  }, [mode, enableTutorial, resetAct3State]);

  // Act 3 continuous real-time clock starting at 20:44:55
  useEffect(() => {
    if (phase !== 'story_2045_crash') return;
    const id = window.setInterval(() => setCrashSeconds((s) => s + 1), 1000);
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
    setSysToast({
      title: '海上浇透大学教务处',
      body: '发布新通知：关于抢选暂停的紧急通知 — 点击查看',
    });
  }, [phase, crashSeconds, crashNoticePublished]);

  // Speedrun timer
  useEffect(() => {
    if (phase !== 'speedrun_countdown' && phase !== 'speedrun_live') return;
    if (!hasActiveSession || speedrunTimeLeft === null) return;
    if (speedrunTimeLeft <= 0) {
      phaseGenRef.current += 1;
      if (phase === 'speedrun_countdown') {
        setPhase('speedrun_live');
        setSpeedrunTimeLeft(90);
      } else {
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
  }, [phase, hasActiveSession, speedrunTimeLeft]);

  // Bot activity
  useEffect(() => {
    if (!hasActiveSession) return;
    const isLottery =
      phase === 'story_haixuan' || phase === 'story_re_haixuan_1' || phase === 'story_re_haixuan_2';
    const isLive = phase === 'story_final_grab' || phase === 'speedrun_live';
    if (!isLottery && !isLive) return;

    const id = window.setInterval(() => {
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
    }, isLive ? 1400 : 1800);
    return () => window.clearInterval(id);
  }, [phase, hasActiveSession, hiddenFullSections]);

  // Rate-limit countdown
  useEffect(() => {
    if (chaos.type !== 'rate_limit') return;
    if (chaos.secondsLeft <= 0) {
      setChaos({ type: 'none' });
      return;
    }
    const id = window.setTimeout(() => {
      setChaos((c) =>
        c.type === 'rate_limit' ? { type: 'rate_limit', secondsLeft: c.secondsLeft - 1 } : c
      );
    }, 1000);
    return () => window.clearTimeout(id);
  }, [chaos]);

  const checkRateLimit = () => {
    const now = Date.now();
    clickTimesRef.current = [...clickTimesRef.current.filter((t) => now - t < 3000), now];
    if (clickTimesRef.current.length > 5) {
      clickTimesRef.current = [];
      setStats((s) => ({ ...s, rateLimitCount: s.rateLimitCount + 1 }));
      setChaos({ type: 'rate_limit', secondsLeft: 5 });
      return true;
    }
    return false;
  };

  const withRealisticAjax = (message: string, action: () => void, isLiveGrab = false) => {
    const jitter = () => {
      if (isLiveGrab) {
        if (lagLevel === 0) return 240 + Math.random() * 280;
        if (lagLevel === 1) {
          return Math.random() < 0.38 ? 2400 + Math.random() * 1800 : 750 + Math.random() * 750;
        }
        return Math.random() < 0.5 ? 3400 + Math.random() * 2600 : 1400 + Math.random() * 1200;
      }
      if (lagLevel === 0) return 90 + Math.random() * 110;
      if (lagLevel === 1) {
        return Math.random() < 0.2 ? 900 + Math.random() * 600 : 220 + Math.random() * 260;
      }
      return Math.random() < 0.35 ? 1800 + Math.random() * 1200 : 550 + Math.random() * 450;
    };
    const delay = jitter();
    const failChance = isLiveGrab ? (lagLevel === 0 ? 0.04 : lagLevel === 1 ? 0.16 : 0.3) : 0;

    if (delay < 180 && failChance === 0) {
      action();
      return;
    }
    const gen = phaseGenRef.current;
    setChaos({ type: 'ajax_loading', message });
    window.setTimeout(() => {
      if (phaseGenRef.current !== gen) return;
      if (isLiveGrab && Math.random() < failChance) {
        setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        if (Math.random() < 0.55) {
          setChaos({ type: 'none' });
          setToast({
            type: 'error',
            text: Math.random() < 0.5 ? '选课失败：系统繁忙，请稍后再试' : 'HTTP 502 Bad Gateway',
          });
        } else {
          setChaos({
            type: 'chrome_error',
            code: Math.random() < 0.7 ? 'ERR_EMPTY_RESPONSE' : 'ERR_CONNECTION_RESET',
            isStoryCrash: false,
          });
        }
        return;
      }
      setChaos({ type: 'none' });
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
    setToast(null);
    setLoginError(null);
    setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
    setChaos({
      type: 'browser_hang',
      statusText: statuses[Math.floor(Math.random() * statuses.length)],
    });

    const delay = 3500 + Math.random() * 3000;
    window.setTimeout(() => {
      if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
      if (crashNoticePublished && Math.random() < 0.5) {
        setChaos({ type: 'none' });
        setCrashPortalMode('not_open');
        return;
      }
      const outcome = drawCrashOutcome();
      switch (outcome) {
        case 'frozen_portal':
          setChaos({ type: 'none' });
          setCrashPortalMode('frozen_portal');
          setPortalFrozen(false);
          break;
        case 'blank_loading':
          setChaos({ type: 'none' });
          setCrashPortalMode('blank_loading');
          setPortalFrozen(false);
          break;
        case 'stale_empty':
          setChaos({ type: 'none' });
          setCrashPortalMode('stale_empty');
          setPortalFrozen(false);
          break;
        case 'session_dropped':
          setChaos({ type: 'none' });
          setCrashPortalMode('not_open');
          setLoggedInTab('none');
          setSessionDroppedTabs((p) => ({ ...p, [targetTab]: true }));
          setKickedTabs((p) => ({ ...p, [targetTab]: false }));
          break;
        case 'gateway_502':
          setChaos({ type: 'gateway_error', status: 502, title: 'Bad Gateway', isStoryCrash: true });
          break;
        case 'gateway_504':
          setChaos({
            type: 'gateway_error',
            status: 504,
            title: 'Gateway Time-out',
            isStoryCrash: true,
          });
          break;
        case 'chrome_empty':
          setChaos({ type: 'chrome_error', code: 'ERR_EMPTY_RESPONSE', isStoryCrash: true });
          break;
        case 'chrome_reset':
          setChaos({ type: 'chrome_error', code: 'ERR_CONNECTION_RESET', isStoryCrash: true });
          break;
        case 'chrome_timeout':
          setChaos({ type: 'chrome_error', code: 'ERR_TIMED_OUT', isStoryCrash: true });
          break;
      }
    }, delay);
  };

  const handleCrashPortalInteract = (action: 'select' | 'tab' | 'filter' | 'expand') => {
    if (chaos.type === 'rate_limit') return;
    if (phase !== 'story_2045_crash') return;
    if (portalFrozen) return;
    const gen = phaseGenRef.current;
    const reqGen = ++crashReqGenRef.current;
    const targetTab: 'xuanke' | 'xuanke2' = activeTabRef.current === 'xuanke2' ? 'xuanke2' : 'xuanke';

    if (action === 'select') {
      const r = Math.random();
      if (r < 0.3) {
        // 彻底卡死假死
        setPortalFrozen(true);
        setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setToast({ type: 'error', text: '页面无响应，请点击刷新按钮重试。' });
        }, 4500);
      } else if (r < 0.6) {
        // 请求超时
        setChaos({ type: 'ajax_loading', message: '正在选课，请稍候...' });
        const delay = 3800 + Math.random() * 2400;
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setChaos({ type: 'none' });
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          setToast({ type: 'error', text: '选课失败：服务器响应超时，请稍后再试' });
        }, delay);
      } else if (r < 0.8) {
        // 点选课直接卡掉登录
        setChaos({ type: 'ajax_loading', message: '正在选课，请稍候...' });
        const delay = 3800 + Math.random() * 2400;
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setChaos({ type: 'none' });
          setCrashPortalMode('not_open');
          setLoggedInTab('none');
          setSessionDroppedTabs((p) => ({ ...p, [targetTab]: true }));
          setKickedTabs((p) => ({ ...p, [targetTab]: false }));
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        }, delay);
      } else {
        // 点选课崩成 504 或 ERR_CONNECTION_RESET
        setChaos({ type: 'ajax_loading', message: '正在选课，请稍候...' });
        const delay = 3800 + Math.random() * 2400;
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          if (Math.random() < 0.5) {
            setChaos({
              type: 'gateway_error',
              status: 504,
              title: 'Gateway Time-out',
              isStoryCrash: true,
            });
          } else {
            setChaos({
              type: 'chrome_error',
              code: 'ERR_CONNECTION_RESET',
              isStoryCrash: true,
            });
          }
        }, delay);
      }
      return;
    }

    // tab / filter / expand
    if (crashPortalMode === 'frozen_portal') {
      if (Math.random() < 0.5) {
        setPortalFrozen(true);
        setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setToast({ type: 'error', text: '前端脚本无响应，请刷新页面' });
        }, 3400);
      } else {
        setChaos({ type: 'ajax_loading', message: '正在加载...' });
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setChaos({ type: 'none' });
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          setToast({ type: 'error', text: '加载失败：请求超时 (504)' });
        }, 3200 + Math.random() * 2000);
      }
    } else {
      setChaos({ type: 'ajax_loading', message: '正在加载课程数据...' });
      window.setTimeout(() => {
        if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
        setChaos({ type: 'none' });
        setToast({ type: 'error', text: '接口超时，暂无数据返回' });
      }, 3200 + Math.random() * 2000);
    }
  };

  const handleSelect = (course: Course, section: Section) => {
    if (chaos.type === 'rate_limit') return;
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
        setToast({
          type: 'success',
          text: isLottery ? '已选入志愿，等待筛选。' : '选课成功！',
        });
      },
      !isLottery
    );
  };

  const handleConfirmDrop = () => {
    if (!dropTargetId) return;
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
    setToast({ type: 'info', text: '退选成功。' });
  };

  const runLottery = (
    title: string,
    nextPhase: RoundPhase,
    nextLabel: string,
    nextTransition: string,
    hideFullAfter: boolean
  ) => {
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
      const f = findSection(e.sectionId);
      if (!f) continue;
      const cur = updatedCounts[e.sectionId] ?? f.section.initialEnrolled;
      const prob = cur <= f.section.capacity ? 1 : f.section.capacity / cur;
      if (Math.random() <= prob) {
        after.push({ ...e, status: 'enrolled' });
        won.push(`${f.course.name}（${f.section.teacher}）`);
      } else {
        lost.push(`${f.course.name}（${f.section.teacher}）`);
      }
    }

    if (hideFullAfter) {
      for (const s of ALL_SECTIONS) {
        if ((updatedCounts[s.id] ?? s.initialEnrolled) >= s.capacity) newHidden.add(s.id);
      }
      for (const c of COURSES) {
        if (c.category !== 'major' && c.category !== 'pe') continue;
        if (after.some((e) => e.courseId === c.id)) continue;
        const lowest = [...c.sections].sort((a, b) => a.review.rating - b.review.rating)[0];
        if (lowest) {
          newHidden.delete(lowest.id);
          if ((updatedCounts[lowest.id] ?? 0) >= lowest.capacity) {
            updatedCounts[lowest.id] = Math.max(0, lowest.capacity - 8);
          }
        }
      }
    }

    setEnrollments(after);
    setEnrolledCounts(updatedCounts);
    setHiddenFullSections(newHidden);
    setStats((s) => ({
      ...s,
      lotteryWon: s.lotteryWon + won.length,
      lotteryLost: s.lotteryLost + lost.length,
    }));
    setLotteryModal({ title, before, after, won, lost, nextPhase, nextLabel, nextTransition });
  };

  const handleTaskbarAction = () => {
    setToast(null);
    setSysToast(null);
    if (phase === 'story_haixuan') {
      runLottery(
        '海选筛选结果',
        'story_2045_crash',
        '前往 12月28日 20:44 抢选',
        '2026年12月28日  20:44:55',
        true
      );
    } else if (phase === 'story_2045_crash') {
      flashTransition('2026年12月29日  15:50', () => {
        resetAct3State();
        setChaos({ type: 'none' });
        setPhase('story_repair_window');
        const nextTab = loggedInTabRef.current === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke';
        if (loggedInTabRef.current === 'none') {
          setLoggedInTab('xuanke');
        }
        setActiveTab(nextTab);
      });
    } else if (phase === 'story_repair_window') {
      if (!adjustNoticePublished) {
        flashTransition('2026年12月29日  16:10', () => {
          setAdjustNoticePublished(true);
          setJwcActIndex(4);
          setJwcUnread(true);
          setActiveTab('jwc');
        });
      } else {
        flashTransition('2026年12月29日  18:00', () => {
          setPhase('story_re_haixuan_1');
          setActiveTab(loggedInTab === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke');
        });
      }
    } else if (phase === 'story_re_haixuan_1') {
      runLottery(
        '第一次海选筛选结果',
        'story_re_haixuan_2',
        '进入 12月30日 18:00 第二次海选',
        '2026年12月30日  18:00',
        true
      );
    } else if (phase === 'story_re_haixuan_2') {
      runLottery(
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
      setJwcOverride({ preset: 'none' });
      return;
    }
    if (activeTab !== 'xuanke' && activeTab !== 'xuanke2') return;
    if (chaos.type === 'rate_limit') return;
    if (checkRateLimit()) return;
    const isTabLoggedIn = loggedInTab === activeTab;
    if (phase === 'story_2045_crash') {
      if (crashSeconds < 5) {
        const gen = phaseGenRef.current;
        const reqGen = ++crashReqGenRef.current;
        setChaos({ type: 'ajax_loading', message: '正在加载数据...' });
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          setChaos({ type: 'none' });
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
        setChaos({ type: 'browser_hang', statusText: '正在等待 jaccount.sjtu.edu.cn 的响应...' });
        window.setTimeout(() => {
          if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
          if (Math.random() < 0.35) {
            setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
            if (Math.random() < 0.5) {
              setChaos({
                type: 'gateway_error',
                status: 502,
                title: 'Bad Gateway',
                isStoryCrash: true,
              });
            } else {
              setChaos({
                type: 'chrome_error',
                code: 'ERR_EMPTY_RESPONSE',
                isStoryCrash: true,
              });
            }
          } else {
            setChaos({ type: 'none' });
          }
        }, 3000 + Math.random() * 2200);
      }
      return;
    }
    withRealisticAjax(
      '正在加载数据...',
      () => setToast(null),
      phase === 'story_final_grab' || phase === 'speedrun_live'
    );
  };
  handleBrowserReloadRef.current = handleBrowserReload;

  const handleLogin = (target: 'xuanke' | 'xuanke2') => {
    const other: 'xuanke' | 'xuanke2' = target === 'xuanke' ? 'xuanke2' : 'xuanke';
    if (phase === 'story_2045_crash' && crashSeconds >= 5) {
      const gen = phaseGenRef.current;
      const reqGen = ++crashReqGenRef.current;
      setLoginError(null);
      setChaos({ type: 'browser_hang', statusText: '正在等待 jaccount.sjtu.edu.cn 的响应...' });
      window.setTimeout(() => {
        if (phaseGenRef.current !== gen || crashReqGenRef.current !== reqGen) return;
        if (Math.random() < 0.45) {
          setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
          const failRoll = Math.random();
          if (failRoll < 0.5) {
            setChaos({ type: 'none' });
            setLoginError('统一身份认证响应超时，请重试。');
          } else if (failRoll < 0.75) {
            setChaos({
              type: 'gateway_error',
              status: 502,
              title: 'Bad Gateway',
              isStoryCrash: true,
            });
          } else {
            setChaos({
              type: 'chrome_error',
              code: 'ERR_CONNECTION_RESET',
              isStoryCrash: true,
            });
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
        setChaos({ type: 'none' });
        setPortalFrozen(false);
        setCrashPortalMode(Math.random() < 0.65 ? 'frozen_portal' : 'blank_loading');
      }, 3200 + Math.random() * 2600);
      return;
    }

    if (loggedInTab === other) {
      setKickedTabs((prev) => ({ ...prev, [target]: false, [other]: true }));
      setStats((s) => ({ ...s, kickoutCount: s.kickoutCount + 1 }));
    } else {
      setKickedTabs((prev) => ({ ...prev, [target]: false }));
    }
    setSessionDroppedTabs((prev) => ({ ...prev, [target]: false }));
    setLoginError(null);
    setLoggedInTab(target);
    setChaos({ type: 'none' });
  };

  const getClock = () => {
    switch (phase) {
      case 'story_haixuan':
        return { date: '2026/12/16', time: '13:20' };
      case 'story_2045_crash': {
        const totalSec = (20 * 3600 + 44 * 60 + 55 + crashSeconds) % 86400;
        const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
        const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
        const ss = String(totalSec % 60).padStart(2, '0');
        return {
          date: '2026/12/28',
          time: `${hh}:${mm}:${ss}`,
        };
      }
      case 'story_repair_window':
        return { date: '2026/12/29', time: adjustNoticePublished ? '16:10' : '15:50' };
      case 'story_re_haixuan_1':
        return { date: '2026/12/29', time: '18:18' };
      case 'story_re_haixuan_2':
        return { date: '2026/12/30', time: '18:12' };
      case 'story_final_grab':
        return { date: '2026/12/31', time: '20:45' };
      case 'speedrun_countdown':
        return { date: '2026/12/28', time: `20:44:${String(60 - (speedrunTimeLeft ?? 5)).padStart(2, '0')}` };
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
      case 'story_2045_crash':
        return crashNoticePublished
          ? { label: '快进到 12/29 15:50 修复窗口期 ▶' }
          : {};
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
          setMode(m);
          setPhase('start');
        }}
      />
    );
  }

  const clock = getClock();
  const tbAction = getTaskbarAction();
  const gunmuMode = jwcOverride.preset === 'gunmu';
  const currentUrl =
    activeTab === 'community'
      ? URL_MAP.community
      : activeTab === 'jwc'
      ? URL_MAP.jwc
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

  const xuankeTitle =
    chaos.type === 'chrome_error' && activeTab === 'xuanke'
      ? 'i.sjtu.edu.cn'
      : chaos.type === 'gateway_error' && activeTab === 'xuanke'
      ? `${chaos.status} ${chaos.title}`
      : loggedInTab !== 'xuanke'
      ? '海上浇透大学教学信息服务网'
      : '自主选课';

  const xuanke2Title =
    chaos.type === 'chrome_error' && activeTab === 'xuanke2'
      ? 'i.sjtu.edu.cn'
      : chaos.type === 'gateway_error' && activeTab === 'xuanke2'
      ? `${chaos.status} ${chaos.title}`
      : loggedInTab !== 'xuanke2'
      ? '海上浇透大学教学信息服务网'
      : '自主选课';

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
          onCrashPortalInteract={handleCrashPortalInteract}
          onSelect={handleSelect}
          onRequestDrop={(id) => setDropTargetId(id)}
          onOpenTimetableModal={() => setShowTimetableModal(true)}
          onLazyExpand={(cb) => {
            if (lagLevel >= 1) {
              withRealisticAjax('正在加载...', cb, false);
            } else {
              cb();
            }
          }}
        />
      )}
      <ChaosOverlay
        state={chaos}
        onRetryCrash={() => {
          if (chaos.type === 'chrome_error' && chaos.isStoryCrash) {
            handleBrowserReload();
          } else {
            setChaos({ type: 'none' });
          }
        }}
        onDismissCrash={() => setChaos({ type: 'none' })}
      />
    </>
  );

  const dropInfo = dropTargetId ? findSection(dropTargetId) : null;

  return (
    <div className="desktop-shell">
      <BrowserChrome
        activeTab={activeTab}
        hasSecondXuankeTab={hasSecondXuankeTab}
        xuankeTabTitle={xuankeTitle}
        xuanke2TabTitle={xuanke2Title}
        jwcUnread={jwcUnread}
        url={currentUrl}
        isLoading={chaos.type === 'browser_hang'}
        devToolsOpen={devToolsOpen}
        gunmuMode={gunmuMode}
        highlightReload={chaos.type === 'gateway_error' || portalFrozen}
        onSelectTab={(t) => {
          setActiveTab(t);
          if (t === 'jwc') setJwcUnread(false);
        }}
        onOpenSecondXuankeTab={() => {
          setHasSecondXuankeTab(true);
          setActiveTab('xuanke2');
          if (chaos.type !== 'rate_limit') setChaos({ type: 'none' });
          if (loggedInTab === 'xuanke') {
            setLoggedInTab('xuanke2');
            setKickedTabs({ xuanke: true, xuanke2: false });
            setStats((s) => ({ ...s, kickoutCount: s.kickoutCount + 1 }));
          }
        }}
        onCloseSecondXuankeTab={() => {
          setHasSecondXuankeTab(false);
          if (loggedInTab === 'xuanke2') setLoggedInTab('none');
          if (activeTab === 'xuanke2') setActiveTab('xuanke');
        }}
        onReload={handleBrowserReload}
        onToggleDevTools={() => setDevToolsOpen((v) => !v)}
        devTools={
          <DevToolsPanel
            override={jwcOverride}
            onChange={(next) => {
              setJwcOverride(next);
              if (activeTab !== 'jwc') setActiveTab('jwc');
            }}
            onClose={() => setDevToolsOpen(false)}
          />
        }
      >
        {activeTab === 'xuanke' && renderXuankeTab('xuanke')}

        {activeTab === 'xuanke2' && renderXuankeTab('xuanke2')}

        {activeTab === 'community' && <CommunityTab courses={COURSES} />}

        {activeTab === 'jwc' && (
          <JwcTab
            actIndex={jwcActIndex}
            override={jwcOverride}
            onNoticeViewed={() => setJwcUnread(false)}
          />
        )}
      </BrowserChrome>

      <WindowsTaskbar
        clockDate={clock.date}
        clockTime={clock.time}
        gunmuMode={gunmuMode}
        actionLabel={tbAction.label}
        actionDisabled={tbAction.disabled}
        onAction={handleTaskbarAction}
        onOpenTutorial={mode === 'story' ? () => setTutorialStep(0) : undefined}
        onBackToStart={() => {
          phaseGenRef.current += 1;
          resetAct3State();
          setSysToast(null);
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
            setChaos({ type: 'none' });
            setActiveTab('jwc');
            setJwcUnread(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setSysToast(null);
              setChaos({ type: 'none' });
              setActiveTab('jwc');
              setJwcUnread(false);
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
        step={tutorialStep}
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
              setActiveTab(loggedInTab === 'xuanke2' && hasSecondXuankeTab ? 'xuanke2' : 'xuanke');
              if (nextPhase === 'story_2045_crash') {
                resetAct3State();
                crashDeckRef.current = buildCrashDeck(true);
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
