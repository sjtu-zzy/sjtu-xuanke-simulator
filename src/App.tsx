import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Course,
  Enrollment,
  GameMode,
  GameStats,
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

const createInitialCounts = (mode: GameMode): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const s of ALL_SECTIONS) {
    if (mode === 'story') {
      counts[s.id] = s.initialEnrolled;
    } else {
      // Speedrun: leave seats tight but grabbable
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

interface LotterySummary {
  title: string;
  won: string[];
  lost: string[];
  nextPhase: RoundPhase;
  nextLabel: string;
}

export default function App() {
  const [mode, setMode] = useState<GameMode>('story');
  const [phase, setPhase] = useState<RoundPhase>('login');
  const [prevPhaseBeforeKickout, setPrevPhaseBeforeKickout] = useState<RoundPhase>('story_haixuan');
  const [isKickout, setIsKickout] = useState(false);

  const [settings, setSettings] = useState<SandboxSettings>({
    lagLevel: 1,
    memeLevel: 1,
  });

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

  const [reviewTarget, setReviewTarget] = useState<{ course: Course; section: Section } | null>(
    null
  );
  const [showNotice, setShowNotice] = useState(false);
  const [noticeVariant, setNoticeVariant] = useState(0);
  const [noticeAfterClose, setNoticeAfterClose] = useState<RoundPhase | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [lotterySummary, setLotterySummary] = useState<LotterySummary | null>(null);

  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  const clickTimesRef = useRef<number[]>([]);
  const rateLimitTimerRef = useRef<number | null>(null);

  const showToast = useCallback((type: 'info' | 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  const startGame = useCallback((selectedMode: GameMode) => {
    setMode(selectedMode);
    setIsKickout(false);
    setEnrolledCounts(createInitialCounts(selectedMode));
    setHiddenFullSections(new Set());
    setEnrollments([]);
    setStats(createEmptyStats());
    setCrashAttempts(0);
    setChaos({ type: 'none' });
    setLotterySummary(null);
    setShowNotice(false);
    setNoticeAfterClose(null);
    setDropTargetId(null);
    clickTimesRef.current = [];

    if (selectedMode === 'story') {
      setPhase('story_haixuan');
      setTimeLeft(null);
      showToast(
        'info',
        '欢迎来到 2026-2027-2 海选！建议把心仪的 5 门主修 + 1 门体育 + 1 门通识先全部选上（点击老师名可看选课社区评价）。'
      );
    } else {
      setPhase('speedrun_countdown');
      setTimeLeft(5);
      showToast('info', '20:44:55 就绪！5 秒后准点开闸，请把目光锁定目标教学班！');
    }
  }, [showToast]);

  // Speedrun countdown & live timer
  useEffect(() => {
    if (phase !== 'speedrun_countdown' && phase !== 'speedrun_live') return;
    if (timeLeft === null) return;
    if (timeLeft <= 0) {
      if (phase === 'speedrun_countdown') {
        setPhase('speedrun_live');
        setTimeLeft(90);
        showToast('success', '🔥 20:45:00 开闸！冲啊！');
      } else {
        setStats((s) => ({ ...s, endTime: Date.now() }));
        setPhase('result');
      }
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => (t === null ? null : t - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [phase, timeLeft, showToast]);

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
            // Live first-come-first-served race + occasional drops for 捡漏
            if (cur < s.capacity && Math.random() < 0.25 + s.botSpeed * 0.22) {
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
      setChaos((c) => (c.type === 'rate_limit' ? { type: 'rate_limit', secondsLeft: c.secondsLeft - 1 } : c));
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
      setStats((s) => ({ ...s, rateLimitCount: s.rateLimitCount + 1 }));
      setChaos({ type: 'rate_limit', secondsLeft: settings.memeLevel === 2 ? 6 : 4 });
      return true;
    }
    return false;
  };

  const withSimulatedLag = (label: string, action: () => void, forceCrashCheck = false) => {
    const lagBase = settings.lagLevel === 0 ? 120 : settings.lagLevel === 1 ? 450 : 1050;
    const isLive = phase === 'story_final_grab' || phase === 'speedrun_live';
    const crashChance = forceCrashCheck
      ? settings.lagLevel === 0
        ? 0.05
        : settings.lagLevel === 1
        ? 0.16
        : 0.28
      : 0;

    if (lagBase <= 150 && crashChance === 0) {
      action();
      return;
    }

    setChaos({
      type: 'loading',
      message: label,
      queueAhead: Math.floor(Math.random() * 1800) + 120,
      scriptKids: Math.floor(Math.random() * 60) + (settings.memeLevel === 2 ? 80 : 12),
    });

    window.setTimeout(() => {
      if (isLive && Math.random() < crashChance) {
        setStats((s) => ({ ...s, crashCount: s.crashCount + 1 }));
        setChaos({
          type: 'empty_response',
          attempts: 1,
          maxAttempts: 1,
          isStoryCrash: false,
        });
        return;
      }
      setChaos({ type: 'none' });
      action();
    }, lagBase + (isLive ? Math.random() * 350 : 0));
  };

  const triggerKickout = () => {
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
      type: 'loading',
      message: '正在拼命连接 20:45 抢选服务器…',
      queueAhead: 4000 + nextAttempt * 1300,
      scriptKids: 99 + nextAttempt * 42,
    });

    window.setTimeout(() => {
      if (nextAttempt >= 3) {
        setChaos({ type: 'none' });
        setNoticeVariant(0);
        setNoticeAfterClose('story_re_haixuan_1');
        setShowNotice(true);
        setStats((s) => ({ ...s, noticesOpened: s.noticesOpened + 1 }));
      } else {
        setChaos({
          type: 'empty_response',
          attempts: nextAttempt,
          maxAttempts: 3,
          isStoryCrash: true,
        });
      }
    }, 900);
  };

  const handleSelect = (course: Course, section: Section) => {
    if (checkRateLimit()) return;

    if (phase === 'story_2045_crash') {
      triggerStoryCrashStep();
      return;
    }

    // Time conflict check
    const conflictItem = enrollments.find((e) => {
      if (e.courseId === course.id) return false;
      const found = findSection(e.sectionId);
      return found ? hasTimeOverlap(found.section, section) : false;
    });
    if (conflictItem) {
      setStats((s) => ({ ...s, conflictBlocked: s.conflictBlocked + 1 }));
      showToast('error', `无法选课：与已选课程存在时间冲突！`);
      return;
    }

    // Random kickout in high meme mode during live grab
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

    withSimulatedLag(
      `正在提交「${course.name} - ${section.teacher}」…`,
      () => {
        const cur = enrolledCounts[section.id] ?? section.initialEnrolled;
        if (!isLottery && cur >= section.capacity) {
          showToast('error', `手慢一步！「${section.teacher}」刚刚已被抢满（${cur}/${section.capacity}），蹲蹲捡漏吧。`);
          return;
        }
        setEnrolledCounts((prev) => ({ ...prev, [section.id]: (prev[section.id] ?? section.initialEnrolled) + 1 }));
        setEnrollments((prev) => [
          ...prev,
          {
            sectionId: section.id,
            courseId: course.id,
            status: isLottery ? 'pending' : 'enrolled',
            round: phase,
          },
        ]);
        showToast(
          'success',
          isLottery
            ? `已加入海选志愿：${course.name}（${section.teacher}），等待放榜抽签！`
            : `🎉 抢课成功！${course.name}（${section.teacher}）已收入囊中！`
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
    if (found) {
      showToast('info', `已退选：${found.course.name}（${found.section.teacher}），名额已释放回池中。`);
    }
  };

  const runLottery = (
    roundTitle: string,
    nextPhase: RoundPhase,
    nextLabel: string,
    hideFullAfter: boolean
  ) => {
    const won: string[] = [];
    const lost: string[] = [];
    const newHidden = new Set(hiddenFullSections);
    const updatedCounts = { ...enrolledCounts };

    const nextEnrollments: Enrollment[] = [];
    for (const e of enrollments) {
      if (e.status === 'enrolled') {
        nextEnrollments.push(e);
        continue;
      }
      const found = findSection(e.sectionId);
      if (!found) continue;
      const cur = updatedCounts[e.sectionId] ?? found.section.initialEnrolled;
      const prob = cur <= found.section.capacity ? 1 : found.section.capacity / cur;
      if (Math.random() <= prob) {
        nextEnrollments.push({ ...e, status: 'enrolled' });
        won.push(`${found.course.name}（${found.section.teacher}）`);
      } else {
        lost.push(`${found.course.name}（${found.section.teacher}）`);
      }
    }

    if (hideFullAfter) {
      for (const s of ALL_SECTIONS) {
        const cur = updatedCounts[s.id] ?? s.initialEnrolled;
        if (cur >= s.capacity) {
          newHidden.add(s.id);
        }
      }
      // Guarantee at least one fallback section per major & PE remains open
      for (const c of COURSES) {
        if (c.category !== 'major' && c.category !== 'pe') continue;
        const alreadyHave = nextEnrollments.some((e) => e.courseId === c.id);
        if (alreadyHave) continue;
        const lowest = [...c.sections].sort((a, b) => a.review.rating - b.review.rating)[0];
        if (lowest) {
          newHidden.delete(lowest.id);
          if ((updatedCounts[lowest.id] ?? 0) >= lowest.capacity) {
            updatedCounts[lowest.id] = Math.max(0, lowest.capacity - 8);
          }
        }
      }
    }

    setEnrollments(nextEnrollments);
    setEnrolledCounts(updatedCounts);
    setHiddenFullSections(newHidden);
    setStats((s) => ({
      ...s,
      lotteryWon: s.lotteryWon + won.length,
      lotteryLost: s.lotteryLost + lost.length,
    }));
    setLotterySummary({ title: roundTitle, won, lost, nextPhase, nextLabel });
  };

  const handleAdvanceRound = () => {
    if (phase === 'story_haixuan') {
      runLottery('海选放榜结果', 'story_2045_crash', '进入 20:45 抢选生死时速 →', true);
    } else if (phase === 'story_2045_crash') {
      triggerStoryCrashStep();
    } else if (phase === 'story_re_haixuan_1') {
      runLottery('第一次海选放榜结果', 'story_re_haixuan_2', '进入第二次海选 →', true);
    } else if (phase === 'story_re_haixuan_2') {
      runLottery('第二次海选放榜结果', 'story_final_grab', '进入跨年夜 20:45 抢选后半阶段 →', false);
    } else if (phase === 'story_final_grab' || phase === 'speedrun_live') {
      setStats((s) => ({ ...s, endTime: Date.now() }));
      setPhase('result');
    }
  };

  const handleRefresh = () => {
    if (checkRateLimit()) return;
    if (phase === 'story_2045_crash') {
      triggerStoryCrashStep();
      return;
    }
    withSimulatedLag(
      '正在刷新课程余量…',
      () => showToast('info', '已刷新当前教学班实时余量。'),
      true
    );
  };

  if (phase === 'login') {
    return (
      <JAccountLogin
        mode={mode}
        onModeChange={setMode}
        settings={settings}
        onSettingsChange={setSettings}
        isKickout={isKickout}
        onLogin={() => {
          if (isKickout) {
            setIsKickout(false);
            setPhase(prevPhaseBeforeKickout);
            showToast('success', '重登成功！你的已选课程都在，继续抢课吧。');
          } else {
            startGame(mode);
          }
        }}
      />
    );
  }

  if (phase === 'result') {
    return (
      <ResultReport
        mode={mode}
        enrollments={enrollments}
        stats={stats}
        onRestart={(m) => startGame(m)}
      />
    );
  }

  const dropInfo = dropTargetId ? findSection(dropTargetId) : null;

  return (
    <>
      <CoursePortal
        courses={COURSES}
        phase={phase}
        enrolledCounts={enrolledCounts}
        hiddenFullSections={hiddenFullSections}
        enrollments={enrollments}
        timeLeft={timeLeft}
        toast={toast}
        onSelect={handleSelect}
        onRequestDrop={(id) => setDropTargetId(id)}
        onOpenReview={(course, section) => {
          setStats((s) => ({ ...s, reviewsChecked: s.reviewsChecked + 1 }));
          setReviewTarget({ course, section });
        }}
        onOpenNotice={() => {
          setStats((s) => ({ ...s, noticesOpened: s.noticesOpened + 1 }));
          setNoticeAfterClose(null);
          setShowNotice(true);
        }}
        onOpenSettings={() => setShowSettings(true)}
        onTriggerKickout={triggerKickout}
        onRefresh={handleRefresh}
        onAdvanceRound={handleAdvanceRound}
        onSwitchToLogin={() => {
          setIsKickout(false);
          setPhase('login');
        }}
      />

      {reviewTarget && (
        <ReviewModal
          course={reviewTarget.course}
          section={reviewTarget.section}
          onClose={() => setReviewTarget(null)}
        />
      )}

      {showNotice && (
        <NoticeModal
          variantIndex={noticeVariant}
          onCycleVariant={() => {
            setNoticeVariant((v) => v + 1);
            setStats((s) => ({ ...s, f12Switched: true }));
          }}
          closeLabel={noticeAfterClose ? '明白，进入第一次海选 →' : '关闭通知'}
          onClose={() => {
            setShowNotice(false);
            if (noticeAfterClose) {
              setPhase(noticeAfterClose);
              setNoticeAfterClose(null);
              showToast('info', '已进入「第一次海选」！已满额教学班已自动隐藏，挑还有余量的班抽签吧！');
            }
          }}
        />
      )}

      {lotterySummary && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-hdr">
              <div style={{ fontWeight: 700, fontSize: 16 }}>📣 {lotterySummary.title}</div>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontWeight: 700, color: '#1e7e34', marginBottom: 4 }}>
                  ✅ 中签已锁定（{lotterySummary.won.length} 门）
                </div>
                {lotterySummary.won.length === 0 ? (
                  <div style={{ color: '#6b7682', fontSize: 12.5 }}>本轮无新中签课程。</div>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 20 }}>
                    {lotterySummary.won.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <div style={{ fontWeight: 700, color: '#c5221f', marginBottom: 4 }}>
                  ❌ 很遗憾落选（{lotterySummary.lost.length} 门）
                </div>
                {lotterySummary.lost.length === 0 ? (
                  <div style={{ color: '#6b7682', fontSize: 12.5 }}>欧皇附体！零落选！</div>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 20 }}>
                    {lotterySummary.lost.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <div className="modal-ftr">
              <button
                type="button"
                className="btn-crimson"
                onClick={() => {
                  const next = lotterySummary.nextPhase;
                  setLotterySummary(null);
                  setPhase(next);
                  if (next === 'story_2045_crash') {
                    setCrashAttempts(0);
                    showToast(
                      'error',
                      '20:45:00 抢选开闸！全校同时涌入，快试着点「选课」或「刷新」抢剩下的落选课！'
                    );
                  } else if (next === 'story_final_grab') {
                    showToast(
                      'success',
                      '跨年夜 20:45 抢选后半阶段已开启！先到先得、已解锁退改选，抢满后点击结算战报！'
                    );
                  }
                }}
              >
                {lotterySummary.nextLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {dropInfo && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440 }}>
            <div className="modal-hdr">
              <div style={{ fontWeight: 700, color: '#c5221f' }}>⚠ 退选灵魂拷问</div>
            </div>
            <div className="modal-body">
              确定要退选 <strong>{dropInfo.course.name}（{dropInfo.section.teacher}）</strong> 吗？
              <div style={{ marginTop: 8, fontSize: 12.5, color: '#8b1e24' }}>
                手滑党提醒：退掉高分好班的瞬间，蹲在门口的 200 个同学可能会在 0.3 秒内把它抢走！
              </div>
            </div>
            <div className="modal-ftr">
              <button type="button" className="btn-ghost" onClick={() => setDropTargetId(null)}>
                手滑了，赶紧保留！
              </button>
              <button type="button" className="btn-crimson" onClick={handleConfirmDrop}>
                我确定要退选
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
                <span>土豆服务器卡顿强度</span>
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

      <ChaosOverlay
        state={chaos}
        onRetryCrash={() => {
          if (chaos.type === 'empty_response' && chaos.isStoryCrash) {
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
