import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Course,
  Enrollment,
  GameMode,
  GameStats,
  PersistentData,
  RoundPhase,
  SandboxSettings,
  Section,
} from './types';
import { ALL_SECTIONS, COURSES, findSection } from './data/courses';
import { JAccountLogin } from './components/JAccountLogin';
import { CoursePortal, hasTimeOverlap } from './components/CoursePortal';
import { ReviewModal } from './components/ReviewModal';
import { NoticeModal } from './components/NoticeModal';
import { ChaosOverlay, ChaosState } from './components/ChaosOverlay';
import { ResultReport } from './components/ResultReport';
import { ComparisonModal } from './components/ComparisonModal';
import { AchievementsModal } from './components/AchievementsModal';
import { ACT1_TUTORIAL_STEPS, TutorialOverlay } from './components/TutorialOverlay';
import { ALL_ACHIEVEMENTS, loadPersistent, savePersistent } from './utils/storage';
import {
  playCrashSound,
  playErrorSound,
  playFanfareSound,
  playSuccessSound,
  playTickSound,
} from './utils/sound';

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
  totalClicks: 0,
  droppedCount: 0,
  crashCount: 0,
  kickoutCount: 0,
  rateLimitCount: 0,
  lotteryWon: 0,
  lotteryLost: 0,
  conflictBlocked: 0,
  f12Switched: false,
  noticesOpened: 0,
  reviewsChecked: 0,
});

interface LotteryModalData {
  title: string;
  before: Enrollment[];
  after: Enrollment[];
  won: string[];
  lost: string[];
  nextPhase: RoundPhase;
  nextLabel: string;
}

export default function App() {
  const [persist, setPersist] = useState<PersistentData>(() => loadPersistent());
  const [mode, setMode] = useState<GameMode>('story');
  const [phase, setPhase] = useState<RoundPhase>('login');
  const [prevPhaseBeforeKickout, setPrevPhaseBeforeKickout] = useState<RoundPhase>('story_haixuan');
  const [isKickout, setIsKickout] = useState(false);

  const [settings, setSettings] = useState<SandboxSettings>(() => ({
    lagLevel: 1,
    memeLevel: 1,
    soundEnabled: loadPersistent().soundEnabled,
    tickerEnabled: loadPersistent().tickerEnabled,
  }));

  const [enrolledCounts, setEnrolledCounts] = useState<Record<string, number>>(() =>
    createInitialCounts('story')
  );
  const [hiddenFullSections, setHiddenFullSections] = useState<Set<string>>(new Set());
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [stats, setStats] = useState<GameStats>(createEmptyStats);
  const [sessionAchievements, setSessionAchievements] = useState<string[]>([]);

  const [toast, setToast] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(
    null
  );
  const [chaos, setChaos] = useState<ChaosState>({ type: 'none' });
  const [crashAttempts, setCrashAttempts] = useState(0);
  const [crashSeconds, setCrashSeconds] = useState(0); // 0..5 => 20:44:55 -> 20:45:00

  const [reviewTarget, setReviewTarget] = useState<{ course: Course; section: Section } | null>(
    null
  );
  const [noticeModal, setNoticeModal] = useState<{
    kind: 'pause' | 'adjust';
    afterClose: RoundPhase | null;
    closeLabel: string;
  } | null>(null);
  const [noticeVariant, setNoticeVariant] = useState(0);

  const [showSettings, setShowSettings] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [lotteryModal, setLotteryModal] = useState<LotteryModalData | null>(null);

  const [tutorialStep, setTutorialStep] = useState<number | null>(null);
  const [showActBrief, setShowActBrief] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  const clickTimesRef = useRef<number[]>([]);
  const rateLimitTimerRef = useRef<number | null>(null);

  const updatePersist = useCallback((fn: (prev: PersistentData) => PersistentData) => {
    setPersist((prev) => {
      const next = fn(prev);
      savePersistent(next);
      return next;
    });
  }, []);

  const showToast = useCallback((type: 'info' | 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  const startGame = useCallback(
    (selectedMode: GameMode) => {
      setMode(selectedMode);
      setIsKickout(false);
      setEnrolledCounts(createInitialCounts(selectedMode));
      setHiddenFullSections(new Set());
      setEnrollments([]);
      setStats(createEmptyStats());
      setSessionAchievements([]);
      setCrashAttempts(0);
      setCrashSeconds(0);
      setChaos({ type: 'none' });
      setLotteryModal(null);
      setNoticeModal(null);
      setDropTargetId(null);
      clickTimesRef.current = [];

      if (selectedMode === 'story') {
        setPhase('story_haixuan');
        setTimeLeft(null);
        setShowActBrief(false);
        setTutorialStep(0);
        showToast(
          'info',
          '第 1 幕：2026-12-16 海选开始！点击老师名可看选课社区评价，选完点击右上角「结束海选并放榜」。'
        );
      } else {
        setPhase('speedrun_countdown');
        setTutorialStep(null);
        setShowActBrief(false);
        setTimeLeft(5);
        showToast('info', '20:44:55 就绪！5 秒后准点开闸！');
      }
    },
    [showToast]
  );

  // Act 3 clock ticking 20:44:55 -> 20:45:00
  useEffect(() => {
    if (phase !== 'story_2045_crash') return;
    if (crashSeconds >= 5) return;
    const id = window.setTimeout(() => {
      setCrashSeconds((s) => {
        const next = s + 1;
        playTickSound(settings.soundEnabled);
        if (next === 5) {
          showToast('error', '20:45:00 到了！全校同时涌入，快点「刷新」或「选课」开抢！');
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, crashSeconds, settings.soundEnabled, showToast]);

  // Speedrun countdown & live timer
  useEffect(() => {
    if (phase !== 'speedrun_countdown' && phase !== 'speedrun_live') return;
    if (timeLeft === null) return;
    if (timeLeft <= 0) {
      if (phase === 'speedrun_countdown') {
        setPhase('speedrun_live');
        setTimeLeft(90);
        playFanfareSound(settings.soundEnabled);
        showToast('success', '🔥 20:45:00 开闸！冲啊！');
      } else {
        finishGame();
      }
      return;
    }
    const id = window.setTimeout(() => {
      setTimeLeft((t) => (t === null ? null : t - 1));
      if (phase === 'speedrun_countdown') playTickSound(settings.soundEnabled);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, timeLeft, settings.soundEnabled]);

  // Bot simulation ticking during active rounds
  useEffect(() => {
    const isLottery =
      phase === 'story_haixuan' || phase === 'story_re_haixuan_1' || phase === 'story_re_haixuan_2';
    const isLive = phase === 'story_final_grab' || phase === 'speedrun_live';
    if (!isLottery && !isLive) return;

    const intervalMs = isLive ? 1400 : 1800;
    const id = window.setInterval(() => {
      setEnrolledCounts((prev) => {
        const next = { ...prev };
        for (const s of ALL_SECTIONS) {
          if (hiddenFullSections.has(s.id)) continue;
          const cur = next[s.id] ?? s.initialEnrolled;
          if (isLottery) {
            const targetCap = Math.round(s.capacity * s.botDemand);
            if (cur < targetCap && Math.random() < 0.45) {
              next[s.id] = cur + Math.max(1, Math.round((targetCap - cur) * 0.12));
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
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [phase, hiddenFullSections]);

  // Rate-limit countdown
  useEffect(() => {
    if (chaos.type !== 'rate_limit') return;
    if (chaos.secondsLeft <= 0) {
      setChaos({ type: 'none' });
      return;
    }
    rateLimitTimerRef.current = window.setTimeout(() => {
      setChaos((c) =>
        c.type === 'rate_limit' ? { type: 'rate_limit', secondsLeft: c.secondsLeft - 1 } : c
      );
    }, 1000);
    return () => {
      if (rateLimitTimerRef.current) window.clearTimeout(rateLimitTimerRef.current);
    };
  }, [chaos]);

  const checkRateLimit = (): boolean => {
    const now = Date.now();
    clickTimesRef.current = [...clickTimesRef.current.filter((t) => now - t < 3000), now];
    setStats((s) => ({ ...s, totalClicks: s.totalClicks + 1 }));
    if (clickTimesRef.current.length > 5) {
      clickTimesRef.current = [];
      playErrorSound(settings.soundEnabled);
      setStats((s) => ({ ...s, rateLimitCount: s.rateLimitCount + 1 }));
      setChaos({ type: 'rate_limit', secondsLeft: settings.memeLevel === 2 ? 6 : 4 });
      return true;
    }
    return false;
  };

  /** 超拟真长尾延迟模拟（AJAX 请求用正方灰色 loading 条，无假队列弹窗） */
  const withRealisticAjax = (
    message: string,
    action: () => void,
    isLiveGrab = false
  ) => {
    const jitter = () => {
      if (settings.lagLevel === 0) return 80 + Math.random() * 140;
      if (settings.lagLevel === 1) {
        return Math.random() < 0.25 ? 1400 + Math.random() * 1100 : 320 + Math.random() * 480;
      }
      // 地狱土豆：长尾卡顿极其逼真
      return Math.random() < 0.4 ? 2200 + Math.random() * 1400 : 650 + Math.random() * 900;
    };

    const delay = jitter();
    const failChance = isLiveGrab
      ? settings.lagLevel === 0
        ? 0.04
        : settings.lagLevel === 1
        ? 0.16
        : 0.3
      : 0;

    if (delay < 180 && failChance === 0) {
      action();
      return;
    }

    setChaos({ type: 'ajax_loading', message });
    window.setTimeout(() => {
      if (isLiveGrab && Math.random() < failChance) {
        playCrashSound(settings.soundEnabled);
        setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        if (Math.random() < 0.55) {
          setChaos({ type: 'none' });
          showToast(
            'error',
            Math.random() < 0.5
              ? '选课失败：当前并发请求过多，系统繁忙，请稍后重试！'
              : 'HTTP 502 Bad Gateway：上游教务节点响应超时'
          );
        } else {
          setChaos({
            type: 'chrome_error',
            code: Math.random() < 0.7 ? 'ERR_EMPTY_RESPONSE' : 'ERR_CONNECTION_RESET',
            attempts: 1,
            maxAttempts: 1,
            isStoryCrash: false,
          });
        }
        return;
      }
      setChaos({ type: 'none' });
      action();
    }, delay);
  };

  const triggerKickout = () => {
    playErrorSound(settings.soundEnabled);
    setPrevPhaseBeforeKickout(phase);
    setIsKickout(true);
    setStats((s) => ({ ...s, kickoutCount: s.kickoutCount + 1 }));
    setPhase('login');
  };

  const triggerStoryCrashStep = () => {
    const nextAttempt = crashAttempts + 1;
    setCrashAttempts(nextAttempt);
    setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));

    setChaos({
      type: 'browser_hang',
      statusText:
        nextAttempt === 1
          ? '正在等待 i.sjtu.mock 的响应…'
          : '正在建立安全连接…（服务器无响应）',
    });

    const hangMs = nextAttempt === 1 ? 2200 : nextAttempt === 2 ? 2600 : 1900;
    window.setTimeout(() => {
      playCrashSound(settings.soundEnabled);
      if (nextAttempt >= 3) {
        setChaos({ type: 'none' });
        setNoticeVariant(0);
        setNoticeModal({
          kind: 'pause',
          afterClose: 'story_repair_window',
          closeLabel: '前往 12月29日 15:50 修复窗口期 →',
        });
        setStats((s) => ({ ...s, noticesOpened: s.noticesOpened + 1 }));
      } else {
        setChaos({
          type: 'chrome_error',
          code: nextAttempt === 1 ? 'ERR_EMPTY_RESPONSE' : 'ERR_CONNECTION_RESET',
          attempts: nextAttempt,
          maxAttempts: 3,
          isStoryCrash: true,
        });
      }
    }, hangMs);
  };

  const finishGame = useCallback(() => {
    const endTime = Date.now();
    const finalStats = { ...stats, endTime };
    setStats(finalStats);

    const items = enrollments
      .map((e) => findSection(e.sectionId))
      .filter((x): x is NonNullable<typeof x> => x !== undefined);

    const totalCredits = items.reduce((s, x) => s + x.course.credits, 0);
    const avgRating =
      items.length > 0
        ? items.reduce((s, x) => s + x.section.review.rating, 0) / items.length
        : 0;
    const early8Count = items.filter((x) =>
      x.section.timeSlots.some((slot) => slot.start <= 2)
    ).length;
    const lowRatingCount = items.filter((x) => x.section.review.rating < 2.5).length;

    const achievedIds: string[] = [];
    if (finalStats.crashCount > 0) achievedIds.push('potato_survivor');
    if (finalStats.rateLimitCount > 0) achievedIds.push('script_kid');
    if (finalStats.kickoutCount > 0) achievedIds.push('kickout_veteran');
    if (finalStats.f12Switched) achievedIds.push('f12_master');
    if (lowRatingCount === 0 && items.length >= 5) achievedIds.push('zero_mine');
    if (items.some((x) => x.section.teacher === '马保国')) achievedIds.push('ma_baoguo');
    if (items.some((x) => x.section.teacher === '孙笑川')) achievedIds.push('sun_xiaochuan');
    if (items.some((x) => x.section.teacher === '张雪峰')) achievedIds.push('zhang_xuefeng');
    if (early8Count >= 3) achievedIds.push('early_bird');
    if (mode === 'story') {
      achievedIds.push('repair_scout');
      achievedIds.push('story_clear');
    } else {
      achievedIds.push('speedrun_clear');
    }
    if (finalStats.droppedCount > 0) achievedIds.push('drop_survivor');
    if (lowRatingCount >= 2) achievedIds.push('hell_collector');

    const titles = achievedIds
      .map((id) => ALL_ACHIEVEMENTS.find((a) => a.id === id)?.title)
      .filter((t): t is string => !!t);
    setSessionAchievements(titles);

    updatePersist((prev) => {
      const nextAch = { ...prev.unlockedAchievements };
      for (const id of achievedIds) {
        const def = ALL_ACHIEVEMENTS.find((a) => a.id === id);
        if (def && !nextAch[id]) {
          nextAch[id] = { title: def.title, desc: def.desc, firstUnlockedAt: Date.now() };
        }
      }
      return {
        ...prev,
        totalRuns: prev.totalRuns + 1,
        bestAvgRating: Math.max(prev.bestAvgRating, avgRating),
        bestCredits: Math.max(prev.bestCredits, totalCredits),
        unlockedAchievements: nextAch,
      };
    });

    playFanfareSound(settings.soundEnabled);
    setPhase('result');
  }, [stats, enrollments, mode, settings.soundEnabled, updatePersist]);

  const handleSelect = (course: Course, section: Section) => {
    if (checkRateLimit()) return;
    if (phase === 'story_repair_window') return;

    if (phase === 'story_2045_crash') {
      if (crashSeconds < 5) {
        playErrorSound(settings.soundEnabled);
        showToast('error', '对不起，当前不属于选课阶段（未到 20:45:00）！');
        return;
      }
      triggerStoryCrashStep();
      return;
    }

    const conflictItem = enrollments.find((e) => {
      if (e.courseId === course.id) return false;
      const found = findSection(e.sectionId);
      return found ? hasTimeOverlap(found.section, section) : false;
    });
    if (conflictItem) {
      playErrorSound(settings.soundEnabled);
      setStats((s) => ({ ...s, conflictBlocked: s.conflictBlocked + 1 }));
      showToast('error', '选课失败：与已选课程存在时间冲突！');
      return;
    }

    if (
      (phase === 'story_final_grab' || phase === 'speedrun_live') &&
      settings.memeLevel === 2 &&
      Math.random() < 0.08
    ) {
      triggerKickout();
      return;
    }

    const isLottery =
      phase === 'story_haixuan' || phase === 'story_re_haixuan_1' || phase === 'story_re_haixuan_2';

    withRealisticAjax(
      isLottery ? '正在提交海选志愿，请稍候…' : '正在提交选课请求，请稍候…',
      () => {
        const cur = enrolledCounts[section.id] ?? section.initialEnrolled;
        if (!isLottery && cur >= section.capacity) {
          playErrorSound(settings.soundEnabled);
          showToast(
            'error',
            `选课失败：${section.teacher} 教学班人数已满（${cur}/${section.capacity}），请等待他人退课。`
          );
          return;
        }
        setEnrolledCounts((prev) => ({
          ...prev,
          [section.id]: (prev[section.id] ?? section.initialEnrolled) + 1,
        }));
        setEnrollments((prev) => [
          ...prev,
          {
            sectionId: section.id,
            courseId: course.id,
            status: isLottery ? 'pending' : 'enrolled',
            round: phase,
          },
        ]);
        playSuccessSound(settings.soundEnabled);
        showToast(
          'success',
          isLottery
            ? `已加入海选志愿：${course.name}（${section.teacher}）`
            : `选课成功：${course.name}（${section.teacher}）已加入课表！`
        );
      },
      !isLottery
    );
  };

  const handleConfirmDrop = () => {
    if (!dropTargetId) return;
    const found = findSection(dropTargetId);
    setEnrollments((prev) => prev.filter((e) => e.sectionId !== dropTargetId));
    setEnrolledCounts((prev) => ({
      ...prev,
      [dropTargetId]: Math.max(0, (prev[dropTargetId] ?? 1) - 1),
    }));
    setStats((s) => ({ ...s, droppedCount: s.droppedCount + 1 }));
    setDropTargetId(null);
    playTickSound(settings.soundEnabled);
    if (found) {
      showToast('info', `已退选：${found.course.name}（${found.section.teacher}），名额已释放。`);
    }
  };

  const runLottery = (
    roundTitle: string,
    nextPhase: RoundPhase,
    nextLabel: string,
    hideFullAfter: boolean
  ) => {
    const before = [...enrollments];
    const won: string[] = [];
    const lost: string[] = [];
    const newHidden = new Set(hiddenFullSections);
    const updatedCounts = { ...enrolledCounts };

    const after: Enrollment[] = [];
    for (const e of enrollments) {
      if (e.status === 'enrolled') {
        after.push(e);
        continue;
      }
      const found = findSection(e.sectionId);
      if (!found) continue;
      const cur = updatedCounts[e.sectionId] ?? found.section.initialEnrolled;
      const prob = cur <= found.section.capacity ? 1 : found.section.capacity / cur;
      if (Math.random() <= prob) {
        after.push({ ...e, status: 'enrolled' });
        won.push(`${found.course.name}（${found.section.teacher}）`);
      } else {
        lost.push(`${found.course.name}（${found.section.teacher}）`);
      }
    }

    if (hideFullAfter) {
      for (const s of ALL_SECTIONS) {
        const cur = updatedCounts[s.id] ?? s.initialEnrolled;
        if (cur >= s.capacity) newHidden.add(s.id);
      }
      // Guarantee at least one fallback per major & PE remains available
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
    setLotteryModal({ title: roundTitle, before, after, won, lost, nextPhase, nextLabel });
  };

  const handleAdvanceRound = () => {
    if (phase === 'story_haixuan') {
      runLottery('第 2 幕 · 12/24 海选放榜前后对比', 'story_2045_crash', '前往 12月28日 20:45 抢选 →', true);
    } else if (phase === 'story_2045_crash') {
      if (crashSeconds < 5) {
        playErrorSound(settings.soundEnabled);
        showToast('error', '未到 20:45:00，当前不属于选课阶段！');
      } else {
        triggerStoryCrashStep();
      }
    } else if (phase === 'story_repair_window') {
      setNoticeModal({
        kind: 'adjust',
        afterClose: 'story_re_haixuan_1',
        closeLabel: '明白，进入 12/29 18:00 第一次海选 →',
      });
      setStats((s) => ({ ...s, noticesOpened: s.noticesOpened + 1 }));
    } else if (phase === 'story_re_haixuan_1') {
      runLottery('第一次海选放榜前后对比', 'story_re_haixuan_2', '进入 12/30 第二次海选 →', true);
    } else if (phase === 'story_re_haixuan_2') {
      runLottery('第二次海选放榜前后对比', 'story_final_grab', '进入 12/31 跨年夜抢选后半阶段 →', false);
    } else if (phase === 'story_final_grab' || phase === 'speedrun_live') {
      finishGame();
    }
  };

  const handleRefresh = () => {
    if (checkRateLimit()) return;
    if (phase === 'story_2045_crash') {
      if (crashSeconds < 5) {
        playErrorSound(settings.soundEnabled);
        showToast('error', '对不起，当前不属于选课阶段（未到 20:45:00）。');
        return;
      }
      triggerStoryCrashStep();
      return;
    }
    withRealisticAjax(
      '正在刷新教学班容量…',
      () => showToast('info', '已刷新最新教学班人数。'),
      phase === 'story_final_grab' || phase === 'speedrun_live'
    );
  };

  const crashClockText = `20:44:${String(55 + Math.min(4, crashSeconds)).padStart(2, '0')}`;
  const formattedCrashClock = crashSeconds >= 5 ? '20:45:00' : crashClockText;

  if (phase === 'login') {
    return (
      <>
        <JAccountLogin
          mode={mode}
          onModeChange={setMode}
          settings={settings}
          onSettingsChange={(s) => {
            setSettings(s);
            updatePersist((p) => ({
              ...p,
              soundEnabled: s.soundEnabled,
              tickerEnabled: s.tickerEnabled,
            }));
          }}
          profile={persist.profile}
          onProfileChange={(profile) => updatePersist((p) => ({ ...p, profile }))}
          onOpenAchievements={() => setShowAchievements(true)}
          isKickout={isKickout}
          onLogin={() => {
            if (isKickout) {
              setIsKickout(false);
              setPhase(prevPhaseBeforeKickout);
              showToast('success', '重登成功！已选课程已保留，继续抢课吧。');
            } else {
              startGame(mode);
            }
          }}
        />
        {showAchievements && (
          <AchievementsModal data={persist} onClose={() => setShowAchievements(false)} />
        )}
      </>
    );
  }

  if (phase === 'result') {
    return (
      <>
        <ResultReport
          mode={mode}
          profile={persist.profile}
          enrollments={enrollments}
          stats={stats}
          newAchievements={sessionAchievements}
          onRestart={(m) => startGame(m)}
          onOpenAchievements={() => setShowAchievements(true)}
        />
        {showAchievements && (
          <AchievementsModal data={persist} onClose={() => setShowAchievements(false)} />
        )}
      </>
    );
  }

  const dropInfo = dropTargetId ? findSection(dropTargetId) : null;

  return (
    <>
      <CoursePortal
        courses={COURSES}
        profile={persist.profile}
        phase={phase}
        enrolledCounts={enrolledCounts}
        hiddenFullSections={hiddenFullSections}
        enrollments={enrollments}
        timeLeft={timeLeft}
        toast={toast}
        soundEnabled={settings.soundEnabled}
        tickerEnabled={settings.tickerEnabled}
        showActBrief={showActBrief}
        crashClockText={formattedCrashClock}
        crashPhaseOpened={crashSeconds >= 5}
        onDismissActBrief={() => setShowActBrief(false)}
        onToggleSound={() => {
          const nextVal = !settings.soundEnabled;
          setSettings((s) => ({ ...s, soundEnabled: nextVal }));
          updatePersist((p) => ({ ...p, soundEnabled: nextVal }));
        }}
        onToggleTicker={() => {
          const nextVal = !settings.tickerEnabled;
          setSettings((s) => ({ ...s, tickerEnabled: nextVal }));
          updatePersist((p) => ({ ...p, tickerEnabled: nextVal }));
        }}
        onSelect={handleSelect}
        onRequestDrop={(id) => setDropTargetId(id)}
        onOpenReview={(course, section) => {
          setStats((s) => ({ ...s, reviewsChecked: s.reviewsChecked + 1 }));
          setReviewTarget({ course, section });
        }}
        onOpenNotice={() => {
          setStats((s) => ({ ...s, noticesOpened: s.noticesOpened + 1 }));
          setNoticeModal({
            kind:
              phase === 'story_repair_window' ||
              phase === 'story_re_haixuan_1' ||
              phase === 'story_re_haixuan_2' ||
              phase === 'story_final_grab'
                ? 'adjust'
                : 'pause',
            afterClose: null,
            closeLabel: '关闭通知',
          });
        }}
        onOpenSettings={() => setShowSettings(true)}
        onOpenTutorial={() => setTutorialStep(0)}
        onOpenAchievements={() => setShowAchievements(true)}
        onTriggerKickout={triggerKickout}
        onRefresh={handleRefresh}
        onAdvanceRound={handleAdvanceRound}
        onSwitchToLogin={() => {
          setIsKickout(false);
          setPhase('login');
        }}
        onLazyExpand={(cb) => {
          if (settings.lagLevel >= 1) {
            withRealisticAjax('正在加载教学班数据…', cb, false);
          } else {
            cb();
          }
        }}
      />

      <TutorialOverlay
        stepIndex={tutorialStep}
        onPrev={() => setTutorialStep((i) => (i === null ? null : Math.max(0, i - 1)))}
        onNext={() =>
          setTutorialStep((i) => {
            if (i === null) return null;
            return i + 1 >= ACT1_TUTORIAL_STEPS.length ? null : i + 1;
          })
        }
        onSkip={() => setTutorialStep(null)}
      />

      {reviewTarget && (
        <ReviewModal
          course={reviewTarget.course}
          section={reviewTarget.section}
          onClose={() => setReviewTarget(null)}
        />
      )}

      {noticeModal && (
        <NoticeModal
          kind={noticeModal.kind}
          variantIndex={noticeVariant}
          closeLabel={noticeModal.closeLabel}
          onCycleVariant={() => {
            setNoticeVariant((v) => v + 1);
            setStats((s) => ({ ...s, f12Switched: true }));
          }}
          onClose={() => {
            const next = noticeModal.afterClose;
            setNoticeModal(null);
            if (next) {
              setPhase(next);
              setShowActBrief(true);
            }
          }}
        />
      )}

      {lotteryModal && (
        <ComparisonModal
          title={lotteryModal.title}
          beforeEnrollments={lotteryModal.before}
          afterEnrollments={lotteryModal.after}
          won={lotteryModal.won}
          lost={lotteryModal.lost}
          nextLabel={lotteryModal.nextLabel}
          onContinue={() => {
            const next = lotteryModal.nextPhase;
            setLotteryModal(null);
            setPhase(next);
            setShowActBrief(true);
            if (next === 'story_2045_crash') {
              setCrashAttempts(0);
              setCrashSeconds(0);
            }
          }}
        />
      )}

      {dropInfo && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="modal-hdr">
              <div style={{ fontWeight: 700, color: '#c5221f' }}>⚠ 退选确认</div>
            </div>
            <div className="modal-body">
              确定要退选 <strong>{dropInfo.course.name}（{dropInfo.section.teacher}）</strong> 吗？
              <div style={{ marginTop: 8, fontSize: 12.5, color: '#8b1e24' }}>
                提醒：退掉高分好班的瞬间，其他同学可能在 0.3 秒内就把名额抢走了！
              </div>
            </div>
            <div className="modal-ftr">
              <button type="button" className="btn-ghost" onClick={() => setDropTargetId(null)}>
                手滑了，保留
              </button>
              <button type="button" className="btn-crimson" onClick={handleConfirmDrop}>
                确定退选
              </button>
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="modal-backdrop" onClick={() => setShowSettings(false)}>
          <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-hdr">
              <div style={{ fontWeight: 700 }}>⚙ 沙盒参数调节</div>
              <button type="button" className="btn-ghost" onClick={() => setShowSettings(false)}>
                关闭
              </button>
            </div>
            <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
              <div className="slider-row">
                <span>服务器卡顿强度</span>
                <div className="seg-btns">
                  {(['丝滑校园网', '正常期末周', '地狱土豆'] as const).map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      className={settings.lagLevel === idx ? 'active' : ''}
                      onClick={() => setSettings({ ...settings, lagLevel: idx as 0 | 1 | 2 })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="slider-row">
                <span>整活与梗浓度</span>
                <div className="seg-btns">
                  {(['温和写实', '经典交大', '抽象拉满'] as const).map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      className={settings.memeLevel === idx ? 'active' : ''}
                      onClick={() => setSettings({ ...settings, memeLevel: idx as 0 | 1 | 2 })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="modal-ftr">
              <button type="button" className="btn-primary" onClick={() => setShowSettings(false)}>
                保存并继续
              </button>
            </div>
          </div>
        </div>
      )}

      {showAchievements && (
        <AchievementsModal data={persist} onClose={() => setShowAchievements(false)} />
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
  );
}
