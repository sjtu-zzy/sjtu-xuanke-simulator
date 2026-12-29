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
import { CoursePortal, hasTimeOverlap } from './components/CoursePortal';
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
  const [tab1LoggedIn, setTab1LoggedIn] = useState(false);
  const [tab1Kickout, setTab1Kickout] = useState(false);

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
  const [chaos, setChaos] = useState<ChaosState>({ type: 'none' });
  const [crashAttempts, setCrashAttempts] = useState(0);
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

  // Global F12 toggles mock Chrome DevTools panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F12' && phase !== 'start' && phase !== 'result') {
        e.preventDefault();
        setDevToolsOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const flashTransition = useCallback((text: string, cb: () => void) => {
    setTransitionText(text);
    window.setTimeout(() => {
      cb();
      window.setTimeout(() => setTransitionText(null), 500);
    }, 550);
  }, []);

  const startSimulation = useCallback(() => {
    setActiveTab('xuanke');
    setHasSecondXuankeTab(false);
    setTab1LoggedIn(false);
    setTab1Kickout(false);
    setDevToolsOpen(false);
    setJwcOverride({ preset: 'none' });
    setJwcActIndex(1);
    setJwcUnread(false);
    setEnrolledCounts(createInitialCounts(mode));
    setHiddenFullSections(new Set());
    setEnrollments([]);
    setStats(createEmptyStats());
    setToast(null);
    setChaos({ type: 'none' });
    setCrashAttempts(0);
    setCrashSeconds(0);
    setCrashNoticePublished(false);
    setAdjustNoticePublished(false);
    setLotteryModal(null);
    setDropTargetId(null);
    setShowTimetableModal(false);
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
  }, [mode, enableTutorial]);

  // Act 3 clock: 20:44:55 -> 20:45:00
  useEffect(() => {
    if (phase !== 'story_2045_crash' || !tab1LoggedIn) return;
    if (crashSeconds >= 5) return;
    const id = window.setTimeout(() => setCrashSeconds((s) => s + 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, tab1LoggedIn, crashSeconds]);

  // Speedrun timer
  useEffect(() => {
    if (phase !== 'speedrun_countdown' && phase !== 'speedrun_live') return;
    if (!tab1LoggedIn || speedrunTimeLeft === null) return;
    if (speedrunTimeLeft <= 0) {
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
  }, [phase, tab1LoggedIn, speedrunTimeLeft]);

  // Bot activity
  useEffect(() => {
    if (!tab1LoggedIn) return;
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
  }, [phase, tab1LoggedIn, hiddenFullSections]);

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
      if (lagLevel === 0) return 100 + Math.random() * 140;
      if (lagLevel === 1) return Math.random() < 0.28 ? 1400 + Math.random() * 1200 : 320 + Math.random() * 480;
      return Math.random() < 0.42 ? 2300 + Math.random() * 1400 : 700 + Math.random() * 900;
    };
    const delay = jitter();
    const failChance = isLiveGrab ? (lagLevel === 0 ? 0.04 : lagLevel === 1 ? 0.16 : 0.3) : 0;

    if (delay < 180 && failChance === 0) {
      action();
      return;
    }
    setChaos({ type: 'ajax_loading', message });
    window.setTimeout(() => {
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
    const nextAttempt = crashAttempts + 1;
    setCrashAttempts(nextAttempt);
    setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
    setChaos({
      type: 'browser_hang',
      statusText:
        nextAttempt === 1
          ? '正在等待 i.sjtu.edu.cn 的响应...'
          : '正在建立安全连接...',
    });

    window.setTimeout(() => {
      if (nextAttempt >= 3) {
        setCrashNoticePublished(true);
        setJwcActIndex(3);
        setJwcUnread(true);
        setChaos({
          type: 'chrome_error',
          code: 'ERR_EMPTY_RESPONSE',
          isStoryCrash: true,
        });
      } else {
        setChaos({
          type: 'chrome_error',
          code: nextAttempt === 1 ? 'ERR_EMPTY_RESPONSE' : 'ERR_CONNECTION_RESET',
          isStoryCrash: true,
        });
      }
    }, nextAttempt === 1 ? 2400 : 2800);
  };

  const handleSelect = (course: Course, section: Section) => {
    if (checkRateLimit()) return;
    if (phase === 'story_repair_window') return;
    if (phase === 'story_2045_crash') {
      if (crashSeconds >= 5) triggerStoryCrashStep();
      return;
    }

    const conflict = enrollments.some((e) => {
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
        const cur = enrolledCounts[section.id] ?? section.initialEnrolled;
        if (!isLottery && cur >= section.capacity) {
          setToast({ type: 'error', text: `该教学班人数已满（${cur}/${section.capacity}）！` });
          return;
        }
        setEnrolledCounts((prev) => ({ ...prev, [section.id]: cur + 1 }));
        setEnrollments((prev) => [
          ...prev,
          {
            sectionId: section.id,
            courseId: course.id,
            status: isLottery ? 'pending' : 'enrolled',
            round: phase,
          },
        ]);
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
    setEnrollments((prev) => prev.filter((e) => e.sectionId !== dropTargetId));
    setEnrolledCounts((prev) => ({
      ...prev,
      [dropTargetId]: Math.max(0, (prev[dropTargetId] ?? 1) - 1),
    }));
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
        setChaos({ type: 'none' });
        setPhase('story_repair_window');
        setActiveTab('xuanke');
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
          setActiveTab('xuanke');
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
      setStats((s) => ({ ...s, endTime: Date.now() }));
      setPhase('result');
    }
  };

  const handleBrowserReload = () => {
    if (activeTab === 'jwc') {
      setJwcOverride({ preset: 'none' });
      return;
    }
    if (activeTab !== 'xuanke') return;
    if (checkRateLimit()) return;
    if (phase === 'story_2045_crash' && tab1LoggedIn) {
      if (crashSeconds >= 5) {
        triggerStoryCrashStep();
      } else {
        setToast({ type: 'error', text: '当前不属于选课阶段' });
      }
      return;
    }
    withRealisticAjax(
      '正在加载数据...',
      () => setToast(null),
      phase === 'story_final_grab' || phase === 'speedrun_live'
    );
  };

  const getClock = () => {
    switch (phase) {
      case 'story_haixuan':
        return { date: '2026/12/16', time: '13:20' };
      case 'story_2045_crash':
        return {
          date: '2026/12/28',
          time: crashNoticePublished
            ? '21:25'
            : crashSeconds >= 5
            ? '20:45'
            : `20:44:${String(55 + crashSeconds).padStart(2, '0')}`,
        };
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
    if (!tab1LoggedIn) return {};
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
      ? URL_MAP.community
      : activeTab === 'jwc'
      ? URL_MAP.jwc
      : activeTab === 'xuanke2'
      ? URL_MAP.xuanke
      : !tab1LoggedIn
      ? tab1Kickout
        ? URL_MAP.kickout
        : URL_MAP.login
      : URL_MAP.xuanke;

  const xuankeTitle =
    chaos.type === 'chrome_error' && activeTab === 'xuanke'
      ? 'i.sjtu.edu.cn'
      : !tab1LoggedIn
      ? '上海交通大学教学信息服务网'
      : '自主选课';

  const dropInfo = dropTargetId ? findSection(dropTargetId) : null;

  return (
    <div className="desktop-shell">
      <BrowserChrome
        activeTab={activeTab}
        hasSecondXuankeTab={hasSecondXuankeTab}
        xuankeTabTitle={xuankeTitle}
        jwcUnread={jwcUnread}
        url={currentUrl}
        isLoading={chaos.type === 'browser_hang'}
        devToolsOpen={devToolsOpen}
        onSelectTab={(t) => {
          setActiveTab(t);
          if (t === 'jwc') setJwcUnread(false);
        }}
        onOpenSecondXuankeTab={() => {
          setHasSecondXuankeTab(true);
          setActiveTab('xuanke2');
          if (tab1LoggedIn) {
            setTab1LoggedIn(false);
            setTab1Kickout(true);
            setStats((s) => ({ ...s, kickoutCount: s.kickoutCount + 1 }));
          }
        }}
        onCloseSecondXuankeTab={() => {
          setHasSecondXuankeTab(false);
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
        {activeTab === 'xuanke' && (
          <>
            {!tab1LoggedIn ? (
              <JAccountPage
                isKickout={tab1Kickout}
                onLogin={() => {
                  setTab1LoggedIn(true);
                  setTab1Kickout(false);
                }}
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
                crashPhaseOpened={crashSeconds >= 5}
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
                  triggerStoryCrashStep();
                } else {
                  setChaos({ type: 'none' });
                }
              }}
              onDismissCrash={() => setChaos({ type: 'none' })}
            />
          </>
        )}

        {activeTab === 'xuanke2' && (
          <CoursePortal
            courses={COURSES}
            profile={profile}
            phase={phase}
            enrolledCounts={enrolledCounts}
            hiddenFullSections={hiddenFullSections}
            enrollments={enrollments}
            toast={{ type: 'info', text: '已在当前标签页登录（原标签页已被踢下线）。' }}
            crashPhaseOpened={crashSeconds >= 5}
            onSelect={handleSelect}
            onRequestDrop={(id) => setDropTargetId(id)}
            onOpenTimetableModal={() => setShowTimetableModal(true)}
            onLazyExpand={(cb) => cb()}
          />
        )}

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
        actionLabel={tbAction.label}
        actionDisabled={tbAction.disabled}
        onAction={handleTaskbarAction}
        onOpenTutorial={mode === 'story' ? () => setTutorialStep(0) : undefined}
        onBackToStart={() => setPhase('start')}
        speedrunSecondsLeft={
          phase === 'speedrun_countdown' || phase === 'speedrun_live' ? speedrunTimeLeft : null
        }
      />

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
              setActiveTab('xuanke');
              if (nextPhase === 'story_2045_crash') {
                setCrashAttempts(0);
                setCrashSeconds(0);
                setCrashNoticePublished(false);
              }
            };
            if (nextTransition) flashTransition(nextTransition, apply);
            else apply();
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
                exported={timetableExported}
                onExport={() => {
                  const items = enrollments
                    .map((e) => {
                      const f = findSection(e.sectionId);
                      return f ? { ...f, enrollment: e } : null;
                    })
                    .filter((x): x is NonNullable<typeof x> => x !== null);
                  if (exportTimetablePng(items, profile)) {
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
