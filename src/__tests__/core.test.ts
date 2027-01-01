import { describe, expect, it } from 'vitest';
import { ALL_SECTIONS, COURSES } from '../data/courses';
import {
  buildMergedDayTimetableBlocks,
  buildShareSummaryText,
  countEarlyEightSlots,
  formatElapsed,
  hasTimeOverlap,
  parseWeeks,
} from '../utils/schedule';
import { runLotteryRound } from '../utils/lottery';
import { buildCrashDeck, rollNoticeTargetSec } from '../utils/crashDeck';
import { clearSession, loadSession, loadShuiyuanState, saveSession, saveShuiyuanState } from '../utils/storage';
import {
  computeScriptTickMetrics,
  generateGrabPy,
  parseGrabPy,
  SCRIPT_TEMPLATES,
} from '../utils/scriptEngine';
import { evaluateChallengeGoal } from '../data/challenges';
import {
  ALL_ENDINGS_CATALOG,
  ALL_TITLES_CATALOG,
  evaluateEndingAndTitles,
} from '../utils/achievements';
import {
  buildCapacityExpandNotice,
  getEffectiveCapacity,
  pickExpansionCandidate,
} from '../utils/campusEvents';
import {
  createEmptyCollection,
  recordRunToCollection,
} from '../utils/collection';
import { isSoundMuted, playClick, playSuccess, setSoundMuted } from '../utils/sound';
import {
  createInitialEmails,
  createJwcReplyEmail,
  createPlayerFeedbackEmail,
} from '../data/emails';
import {
  DEGRADED_AI_GHOST_COURSES,
  getShuiyuanTopicStats,
  getShuiyuanUnlockStage,
  parseShuiyuanTimeMs,
  SHUIYUAN_POSTS,
  SHUIYUAN_PRE_TOPIC_META,
  SHUIYUAN_TOPIC_META,
  ShuiyuanStageParams,
} from '../data/shuiyuan';
import {
  getPhaseGuide,
  getTutorialSteps,
  PhaseGuideParams,
  TUTORIAL_STEPS,
} from '../components/TutorialOverlay';
import { Section } from '../types';

const makeSec = (id: string, day: number, start: number, end: number, weeks: string): Section => ({
  id,
  courseId: `c-${id}`,
  sectionCode: `(${id})`,
  teacher: '测试',
  title: '教授',
  timeSlots: [{ day, start, end, weeks }],
  timeText: '',
  location: '东中院',
  campus: '闵行',
  capacity: 50,
  initialEnrolled: 10,
  botDemand: 1,
  botSpeed: 0.5,
  language: '中文',
  review: {
    rating: 4.0,
    reviewCount: 10,
    tags: [],
    summary: { grading: '', workload: '', teaching: '', advice: '' },
    comments: [],
  },
});

describe('schedule utils', () => {
  it('parses ranges, odd/even weeks, and discrete lists', () => {
    expect(Array.from(parseWeeks('2-5周') ?? [])).toEqual([2, 3, 4, 5]);
    expect(Array.from(parseWeeks('1-7周(单)') ?? [])).toEqual([1, 3, 5, 7]);
    expect(Array.from(parseWeeks('2-8周(双)') ?? [])).toEqual([2, 4, 6, 8]);
    expect(Array.from(parseWeeks('3周,7周,11周,15周') ?? [])).toEqual([3, 7, 11, 15]);
    expect(parseWeeks('')).toBeNull();
  });

  it('detects time overlaps accurately across weeks', () => {
    const odd = makeSec('odd', 1, 1, 2, '1-15周(单)');
    const even = makeSec('even', 1, 1, 2, '2-16周(双)');
    const same = makeSec('same', 1, 2, 3, '3-5周');
    const otherDay = makeSec('other', 2, 1, 2, '1-16周');

    expect(hasTimeOverlap(odd, even)).toBe(false);
    expect(hasTimeOverlap(odd, same)).toBe(true);
    expect(hasTimeOverlap(odd, otherDay)).toBe(false);
  });

  it('counts early-8 slots and formats elapsed duration', () => {
    const early = makeSec('e', 1, 1, 2, '1-16周');
    const late = makeSec('l', 1, 6, 8, '1-16周');
    expect(countEarlyEightSlots([{ section: early }, { section: late }])).toBe(1);
    expect(formatElapsed(45_000)).toBe('45秒');
    expect(formatElapsed(125_000)).toBe('2分05秒');
  });

  it('builds share summary text cleanly', () => {
    const text = buildShareSummaryText({
      mode: 'story',
      profile: { name: '张三', studentId: '114514' },
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 65_000,
        crashCount: 3,
        kickoutCount: 1,
        rateLimitCount: 0,
        lotteryWon: 2,
        lotteryLost: 1,
        droppedCount: 0,
      },
      courses: COURSES,
    });
    expect(text).toContain('114514');
    expect(text).toContain('https://fuckjwc-sjtu.pages.dev');
  });

  it('merges overlapping timetable slots on the same day into disjoint blocks', () => {
    const blocks = buildMergedDayTimetableBlocks([
      { day: 1, start: 1, end: 2, title: 'A', detail: '单周' },
      { day: 1, start: 2, end: 3, title: 'B', detail: '双周' },
      { day: 1, start: 6, end: 8, title: 'C', detail: '全周' },
      { day: 2, start: 1, end: 2, title: 'D', detail: '全周' },
    ]);
    expect(blocks.length).toBe(3);
    expect(blocks[0]).toMatchObject({ day: 1, start: 1, end: 3 });
    expect(blocks[0].entries.map((e) => e.title)).toEqual(['A', 'B']);
    expect(blocks[1]).toMatchObject({ day: 1, start: 6, end: 8 });
    expect(blocks[2]).toMatchObject({ day: 2, start: 1, end: 2 });
  });
});

describe('lottery engine', () => {
  it('guarantees win when enrolled <= capacity and preserves enrolled courses', () => {
    const first = COURSES[0].sections[0];
    const second = COURSES[1].sections[0];
    const res = runLotteryRound({
      enrollments: [
        { sectionId: first.id, courseId: first.courseId, status: 'pending', round: 'story_haixuan' },
        { sectionId: second.id, courseId: second.courseId, status: 'enrolled', round: 'story_haixuan' },
      ],
      enrolledCounts: { [first.id]: 10, [second.id]: 999 },
      hiddenFullSections: new Set(),
      courses: COURSES,
      allSections: ALL_SECTIONS,
      hideFullAfter: false,
      rng: () => 0.99,
    });
    expect(res.won.length).toBe(1);
    expect(res.lost.length).toBe(0);
    expect(res.after.length).toBe(2);
    expect(res.after.every((e) => e.status === 'enrolled')).toBe(true);
  });

  it('strictly hides every full/over-subscribed section and clamps to capacity when hideFullAfter is true', () => {
    const fullCounts: Record<string, number> = {};
    for (const s of ALL_SECTIONS) fullCounts[s.id] = s.capacity + 20;
    const openSec = ALL_SECTIONS[0];
    fullCounts[openSec.id] = openSec.capacity - 5;

    const res = runLotteryRound({
      enrollments: [],
      enrolledCounts: fullCounts,
      hiddenFullSections: new Set(),
      courses: COURSES,
      allSections: ALL_SECTIONS,
      hideFullAfter: true,
      rng: () => 0.5,
    });

    for (const s of ALL_SECTIONS) {
      if (s.id === openSec.id) {
        expect(res.newHidden.has(s.id)).toBe(false);
        expect(res.updatedCounts[s.id]).toBe(openSec.capacity - 5);
      } else {
        expect(res.newHidden.has(s.id)).toBe(true);
        expect(res.updatedCounts[s.id]).toBe(s.capacity);
      }
    }
  });

  it('clamps over-subscribed counts back to capacity after resolving lottery odds', () => {
    const sec = COURSES[0].sections[0];
    const overCount = sec.capacity * 2;
    const loseRes = runLotteryRound({
      enrollments: [
        { sectionId: sec.id, courseId: sec.courseId, status: 'pending', round: 'story_haixuan' },
      ],
      enrolledCounts: { [sec.id]: overCount },
      hiddenFullSections: new Set(),
      courses: COURSES,
      allSections: ALL_SECTIONS,
      hideFullAfter: false,
      rng: () => 0.8,
    });
    // Probability was 0.5 (capacity / overCount), so rng=0.8 must lose
    expect(loseRes.lost.length).toBe(1);
    expect(loseRes.won.length).toBe(0);
    // Count must now be clamped to capacity
    expect(loseRes.updatedCounts[sec.id]).toBe(sec.capacity);
  });
});

describe('crash deck', () => {
  it('guarantees all 4 signature failures appear in the first 4 draws', () => {
    const deck = buildCrashDeck(true, () => 0.42);
    const first4 = new Set(deck.slice(0, 4));
    expect(first4.has('frozen_portal')).toBe(true);
    expect(first4.has('session_dropped')).toBe(true);
    expect(first4.has('raw_html_broken')).toBe(true);
    expect(first4.has('white_screen')).toBe(true);
    expect(deck.length).toBe(12);
  });

  it('rolls notice target time strictly between 1m20s and 2m00s after start (80..120s)', () => {
    expect(rollNoticeTargetSec(() => 0)).toBe(80);
    expect(rollNoticeTargetSec(() => 0.999)).toBe(120);
  });
});

describe('storage safety', () => {
  it('returns null safely when window.localStorage is unavailable', () => {
    clearSession();
    expect(loadSession()).toBeNull();
    expect(
      saveSession({
        version: 1,
        savedAt: Date.now(),
        mode: 'story',
        lagLevel: 1,
        profile: { name: '张三', studentId: '114514' },
        enableTutorial: true,
        phase: 'story_haixuan',
        enrolledCounts: {},
        hiddenFullSectionIds: [],
        enrollments: [],
        stats: {
          startTime: 1,
          endTime: 1,
          crashCount: 0,
          kickoutCount: 0,
          rateLimitCount: 0,
          lotteryWon: 0,
          lotteryLost: 0,
          droppedCount: 0,
        },
        jwcActIndex: 1,
        adjustNoticePublished: false,
        crashNoticePublished: false,
        crashSeconds: 0,
        speedrunTimeLeft: null,
      })
    ).toBe(false);
  });
});

describe('course catalog integrity', () => {
  it('has 26 courses and 46 unique valid sections with >=5 comments and zero legacy strings', () => {
    expect(COURSES.length).toBe(26);
    expect(ALL_SECTIONS.length).toBe(46);

    const courseIds = new Set<string>();
    const sectionIds = new Set<string>();
    const blob = JSON.stringify(COURSES);
    expect(blob).not.toContain('上海交通大学');
    expect(blob).not.toContain('525010910001');

    for (const c of COURSES) {
      expect(courseIds.has(c.id)).toBe(false);
      courseIds.add(c.id);
      for (const s of c.sections) {
        expect(sectionIds.has(s.id)).toBe(false);
        sectionIds.add(s.id);
        expect(s.review.comments.length).toBeGreaterThanOrEqual(5);
        expect(s.capacity).toBeGreaterThan(0);
        for (const slot of s.timeSlots) {
          expect(slot.day).toBeGreaterThanOrEqual(1);
          expect(slot.day).toBeLessThanOrEqual(7);
          expect(slot.start).toBeGreaterThanOrEqual(1);
          expect(slot.end).toBeLessThanOrEqual(14);
          expect(slot.end).toBeGreaterThanOrEqual(slot.start);
        }
      }
    }
  });
});

describe('script engine', () => {
  it('round-trips generateGrabPy and parseGrabPy cleanly', () => {
    const validIds = new Set(ALL_SECTIONS.map((s) => s.id));
    const sampleCfg = {
      threads: 12,
      intervalMs: 220,
      targetSectionIds: [ALL_SECTIONS[0].id, ALL_SECTIONS[1].id],
      autoRetry: true,
      bypassCaptcha: false,
    };
    const code = generateGrabPy(sampleCfg);
    const parsed = parseGrabPy(code, validIds);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.config).toEqual({
        ...sampleCfg,
        scheduledStart: false,
        useProxyPool: false,
        ocrAccuracy: 85,
      });
    }
  });

  it('rejects out-of-range parameters and unknown section IDs', () => {
    const validIds = new Set([ALL_SECTIONS[0].id]);
    const badThreads = generateGrabPy({
      threads: 64,
      intervalMs: 100,
      targetSectionIds: [ALL_SECTIONS[0].id],
      autoRetry: true,
      bypassCaptcha: true,
    }).replace('THREADS = 64', 'THREADS = 999');
    expect(parseGrabPy(badThreads, validIds).ok).toBe(false);

    const badTarget = generateGrabPy({
      threads: 2,
      intervalMs: 1000,
      targetSectionIds: [ALL_SECTIONS[0].id],
      autoRetry: false,
      bypassCaptcha: false,
    }).replace(ALL_SECTIONS[0].id, 'does-not-exist-99');
    expect(parseGrabPy(badTarget, validIds).ok).toBe(false);
  });

  it('scales QPS, loadDelta, and riskDelta monotonically from safe to ddos', () => {
    const [safe, agg, ddos] = SCRIPT_TEMPLATES.map((t) =>
      computeScriptTickMetrics({ ...t.config, targetSectionIds: [] })
    );
    expect(agg.qps).toBeGreaterThan(safe.qps);
    expect(ddos.qps).toBeGreaterThan(agg.qps);
    expect(ddos.loadDelta).toBeGreaterThan(agg.loadDelta);
    expect(ddos.riskDelta).toBeGreaterThan(safe.riskDelta);
  });
});

describe('challenges and achievements', () => {
  it('evaluates sleep_lover accurately against early-8 courses', () => {
    const earlyCourse = COURSES.find((c) =>
      c.sections.some((s) => s.timeSlots.some((t) => t.start === 1))
    )!;
    const earlySec = earlyCourse.sections.find((s) => s.timeSlots.some((t) => t.start === 1))!;
    const resEarly = evaluateChallengeGoal(
      'sleep_lover',
      [{ sectionId: earlySec.id, courseId: earlyCourse.id, status: 'enrolled', round: 'story_final_grab' }],
      COURSES
    );
    expect(resEarly.passed).toBe(false);
    expect(resEarly.checklist[0].done).toBe(false);

    const nonEarly = COURSES.filter((c) =>
      c.sections.some((s) => s.timeSlots.every((t) => t.start > 1))
    );
    const picked = nonEarly.slice(0, 3).map((c) => ({
      courseId: c.id,
      sectionId: c.sections.find((s) => s.timeSlots.every((t) => t.start > 1))!.id,
      status: 'enrolled' as const,
      round: 'story_final_grab',
    }));
    const resSleep = evaluateChallengeGoal('sleep_lover', picked, COURSES);
    expect(resSleep.checklist[0].done).toBe(true);
    expect(resSleep.checklist[1].done).toBe(true);
  });

  it('unlocks hidden endings and meme titles correctly', () => {
    const wafEnd = evaluateEndingAndTitles({
      mode: 'story',
      role: 'scripter',
      goalId: 'free',
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 1000,
        crashCount: 1,
        kickoutCount: 0,
        rateLimitCount: 3,
        lotteryWon: 0,
        lotteryLost: 0,
        droppedCount: 0,
        scriptRequests: 120,
        serverMeltdowns: 1,
        caughtByWaf: true,
        snipedFromChat: 2,
      },
      courses: COURSES,
      acceptedWafInterview: true,
    });
    expect(wafEnd.ending.id).toBe('waf_arrest');
    expect(wafEnd.titles).toContain('429 终身会员');
    expect(wafEnd.titles).toContain('群聊捡漏王');
    expect(wafEnd.titles).toContain('脚本工程师');

    const mastermind = evaluateEndingAndTitles({
      mode: 'story',
      role: 'scripter',
      goalId: 'free',
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 1000,
        crashCount: 2,
        kickoutCount: 0,
        rateLimitCount: 0,
        lotteryWon: 0,
        lotteryLost: 0,
        droppedCount: 0,
        scriptRequests: 200,
        serverMeltdowns: 2,
      },
      courses: COURSES,
      acceptedWafInterview: false,
    });
    expect(mastermind.ending.id).toBe('mastermind');
    expect(mastermind.titles).toContain('机房纵火犯');
  });

  it('includes ending title and unlocked badges in share summary text', () => {
    const text = buildShareSummaryText({
      mode: 'story',
      role: 'scripter',
      endingTitle: '幕后黑手：你亲自促成了两次海选',
      titles: ['脚本工程师', '429 终身会员'],
      profile: { name: '张三', studentId: '114514' },
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 65_000,
        crashCount: 3,
        kickoutCount: 1,
        rateLimitCount: 2,
        lotteryWon: 2,
        lotteryLost: 1,
        droppedCount: 0,
      },
      courses: COURSES,
    });
    expect(text).toContain('脚本工程师');
    expect(text).toContain('幕后黑手');
    expect(text).toContain('[429 终身会员]');
  });

  it('adapts mastermind ending wording for speedrun vs story mode', () => {
    const speedEnd = evaluateEndingAndTitles({
      mode: 'speedrun',
      role: 'scripter',
      goalId: 'free',
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 1000,
        crashCount: 1,
        kickoutCount: 0,
        rateLimitCount: 0,
        lotteryWon: 0,
        lotteryLost: 0,
        droppedCount: 0,
        serverMeltdowns: 1,
      },
      courses: COURSES,
    });
    expect(speedEnd.ending.id).toBe('mastermind');
    expect(speedEnd.ending.title).toContain('土豆终结者');
    expect(speedEnd.ending.title).not.toContain('两次海选');
  });

  it('persists and restores notepadText via localStorage when available', () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      },
    });
    try {
      saveSession({
        version: 1,
        savedAt: Date.now(),
        mode: 'story',
        lagLevel: 1,
        role: 'scripter',
        goalId: 'sleep_lover',
        notepadText: '第一顺位宋浩，备选汤家凤',
        profile: { name: '张三', studentId: '114514' },
        enableTutorial: false,
        phase: 'story_haixuan',
        enrolledCounts: {},
        hiddenFullSectionIds: [],
        enrollments: [],
        stats: {
          startTime: 1,
          endTime: 1,
          crashCount: 0,
          kickoutCount: 0,
          rateLimitCount: 0,
          lotteryWon: 0,
          lotteryLost: 0,
          droppedCount: 0,
        },
        jwcActIndex: 1,
        adjustNoticePublished: false,
        crashNoticePublished: false,
        crashSeconds: 0,
        speedrunTimeLeft: null,
      });
      const loaded = loadSession();
      expect(loaded?.notepadText).toBe('第一顺位宋浩，备选汤家凤');
      expect(loaded?.role).toBe('scripter');
      expect(loaded?.goalId).toBe('sleep_lover');
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: prevWindow,
      });
    }
  });
});

describe('campus events, collection, and sound', () => {
  it('computes effective capacity, skips enrolled courses for expansion, and builds JWC notice', () => {
    const first = COURSES[0];
    const sec = first.sections[0];
    expect(getEffectiveCapacity(sec)).toBe(sec.capacity);
    expect(getEffectiveCapacity(sec, { [sec.id]: 15 })).toBe(sec.capacity + 15);

    const enrolledAllExceptOne = COURSES.filter((c) => c.id !== first.id).map((c) => ({
      courseId: c.id,
      sectionId: c.sections[0].id,
      status: 'enrolled' as const,
      round: 'story_final_grab',
    }));
    const cand = pickExpansionCandidate(
      COURSES,
      enrolledAllExceptOne,
      { [sec.id]: sec.capacity },
      {},
      () => 0
    );
    expect(cand?.course.id).toBe(first.id);

    const notice = buildCapacityExpandNotice(first, sec, 15, '2026-12-31');
    expect(notice.id).toBe(`dynamic-expand-${sec.id}`);
    expect(notice.title).toContain(first.name);
    expect(notice.paragraphs.join(' ')).toContain('15');
  });

  it('respects capacityOverrides in runLotteryRound odds and post-lottery clamping', () => {
    const sec = COURSES[0].sections[0];
    const expandedCap = sec.capacity + 20;
    const res = runLotteryRound({
      enrollments: [
        { sectionId: sec.id, courseId: sec.courseId, status: 'pending', round: 'story_re_haixuan_1' },
      ],
      enrolledCounts: { [sec.id]: expandedCap - 5 },
      hiddenFullSections: new Set(),
      courses: COURSES,
      allSections: ALL_SECTIONS,
      hideFullAfter: false,
      capacityOverrides: { [sec.id]: 20 },
      rng: () => 0.99,
    });
    expect(res.won.length).toBe(1);
    expect(res.updatedCounts[sec.id]).toBe(expandedCap - 5);

    const clamped = runLotteryRound({
      enrollments: [],
      enrolledCounts: { [sec.id]: expandedCap + 30 },
      hiddenFullSections: new Set(),
      courses: COURSES,
      allSections: ALL_SECTIONS,
      hideFullAfter: false,
      capacityOverrides: { [sec.id]: 20 },
    });
    expect(clamped.updatedCounts[sec.id]).toBe(expandedCap);
  });

  it('round-trips new scriptEngine fields, keeps backward compatibility, and validates OCR_ACCURACY', () => {
    const validIds = new Set(ALL_SECTIONS.map((s) => s.id));
    const cfg = {
      threads: 12,
      intervalMs: 220,
      targetSectionIds: [ALL_SECTIONS[0].id],
      autoRetry: true,
      bypassCaptcha: true,
      scheduledStart: true,
      useProxyPool: true,
      ocrAccuracy: 92,
    };
    const code = generateGrabPy(cfg);
    const parsed = parseGrabPy(code, validIds);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.config).toEqual(cfg);
    }

    const legacyCode = code
      .replace(/^\s*SCHEDULED_START.*\n/m, '')
      .replace(/^\s*USE_PROXY_POOL.*\n/m, '')
      .replace(/^\s*OCR_ACCURACY.*\n/m, '');
    const legacyParsed = parseGrabPy(legacyCode, validIds);
    expect(legacyParsed.ok).toBe(true);
    if (legacyParsed.ok) {
      expect(legacyParsed.config.scheduledStart).toBe(false);
      expect(legacyParsed.config.useProxyPool).toBe(false);
      expect(legacyParsed.config.ocrAccuracy).toBe(85);
    }

    const badOcr = code.replace('OCR_ACCURACY = 92', 'OCR_ACCURACY = 120');
    expect(parseGrabPy(badOcr, validIds).ok).toBe(false);

    const noProxy = computeScriptTickMetrics({ ...cfg, useProxyPool: false });
    const withProxy = computeScriptTickMetrics({ ...cfg, useProxyPool: true });
    expect(withProxy.riskDelta).toBeLessThan(noProxy.riskDelta);
  });

  it('records multi-run collection unlocks and ignores <3-course speedrun times', () => {
    const ending = {
      id: 'normal_done',
      title: '平安落地·选课毕',
      subtitle: 'test',
      badge: '常规结局',
      tone: 'blue' as const,
    };
    const r1 = recordRunToCollection(createEmptyCollection(), {
      mode: 'speedrun',
      ending,
      titles: ['热点续命战士'],
      enrolledCount: 1,
      totalCredits: 2,
      avgRating: 4.5,
      elapsedMs: 1000,
    });
    expect(r1.newlyUnlockedEnding).toBe(true);
    expect(r1.newlyUnlockedTitles).toEqual(['热点续命战士']);
    expect(r1.next.totalRuns).toBe(1);
    expect(r1.next.bestSpeedrunElapsedMs).toBeNull();

    const r2 = recordRunToCollection(r1.next, {
      mode: 'speedrun',
      ending,
      titles: ['热点续命战士', '群聊捡漏王'],
      enrolledCount: 4,
      totalCredits: 10,
      avgRating: 4.7,
      elapsedMs: 42_000,
    });
    expect(r2.newlyUnlockedEnding).toBe(false);
    expect(r2.newlyUnlockedTitles).toEqual(['群聊捡漏王']);
    expect(r2.next.bestSpeedrunElapsedMs).toBe(42_000);
    expect(r2.next.unlockedEndings.normal_done.count).toBe(2);
  });

  it('unlocks 热点续命战士 title and keeps catalogs complete', () => {
    expect(ALL_ENDINGS_CATALOG.length).toBe(9);
    expect(ALL_TITLES_CATALOG.length).toBe(20);
    const res = evaluateEndingAndTitles({
      mode: 'story',
      role: 'manual',
      goalId: 'free',
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 1000,
        crashCount: 0,
        kickoutCount: 0,
        rateLimitCount: 0,
        lotteryWon: 0,
        lotteryLost: 0,
        droppedCount: 0,
        wifiRecovered: 1,
      },
      courses: COURSES,
    });
    expect(res.titles).toContain('热点续命战士');
  });

  it('handles sound helpers safely without browser AudioContext', () => {
    expect(() => setSoundMuted(true)).not.toThrow();
    expect(isSoundMuted()).toBe(false);
    expect(() => playClick()).not.toThrow();
    expect(() => playSuccess()).not.toThrow();
  });
});

describe('mail storyline and crash-night ending', () => {
  it('builds initial, feedback, and 12/30 19:31 JWC reply emails with strict branding', () => {
    const profile = { name: '张三', studentId: '114514' };
    const initial = createInitialEmails(profile);
    expect(initial.length).toBe(1);
    expect(initial[0].id).toBe('mail-welcome');
    expect(initial[0].unread).toBe(false);
    expect(initial[0].toDisplay).toContain('114514@sjtu.edu.cn');

    const sent = createPlayerFeedbackEmail(profile, 'rollback', '2026年12月29日 下午 4:10');
    expect(sent.folder).toBe('sent');
    expect(sent.id).toBe('mail-player-feedback');
    expect(sent.toDisplay).toBe('教务处选课反馈组 <jwc-xk@sjtu.edu.cn>');

    const directReply = createJwcReplyEmail(profile, {
      directReply: true,
      hadCrashNightGrab: true,
      isScripter: true,
    });
    expect(directReply.id).toBe('mail-jwc-reply-1230');
    expect(directReply.folder).toBe('inbox');
    expect(directReply.unread).toBe(true);
    expect(directReply.isOfficialJwcReply).toBe(true);
    expect(directReply.subject.startsWith('Re: ')).toBe(true);
    expect(directReply.fromName).toBe('教务处选课反馈组');
    expect(directReply.fromEmail).toBe('jwc-xk@sjtu.edu.cn');
    expect(directReply.timeText).toBe('2026年12月30日 下午 7:31');
    expect(directReply.closingQuote).toBe('祝一切顺利！');

    const forwardedReply = createJwcReplyEmail(profile, {
      directReply: false,
      hadCrashNightGrab: false,
      isScripter: false,
    });
    expect(forwardedReply.subject.startsWith('Fw: Re: ')).toBe(true);
    expect(forwardedReply.fromEmail).toBe('classmate@sjtu.edu.cn');
    expect(forwardedReply.timeText).toBe('2026年12月30日 下午 7:31');
    expect(forwardedReply.closingQuote).toBe('祝一切顺利！');

    const allText = JSON.stringify([initial, sent, directReply, forwardedReply]);
    expect(allText).toContain('海上浇透大学');
    expect(allText).toContain('祝一切顺利！');
    expect(allText).not.toContain('上海交通大学');
    expect(allText).not.toContain('peiranhu');
    expect(allText).not.toContain('525010910001');
  });

  it('unlocks evidence_insufficient ending and new meme titles with correct priority', () => {
    const manualCrashGrab = evaluateEndingAndTitles({
      mode: 'story',
      role: 'manual',
      goalId: 'free',
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 1000,
        crashCount: 6,
        kickoutCount: 0,
        rateLimitCount: 0,
        lotteryWon: 0,
        lotteryLost: 0,
        droppedCount: 0,
        crashNightGrabs: 1,
        feedbackEmailSent: true,
        jwcReplyReceived: true,
      },
      courses: COURSES,
    });
    expect(manualCrashGrab.ending.id).toBe('evidence_insufficient');
    expect(manualCrashGrab.ending.subtitle).toContain('炸服炼狱');
    expect(manualCrashGrab.titles).toContain('极少数成功记录');
    expect(manualCrashGrab.titles).toContain('热心建言人');
    expect(manualCrashGrab.titles).toContain('祝一切顺利');

    const scripterCrashGrab = evaluateEndingAndTitles({
      mode: 'story',
      role: 'scripter',
      goalId: 'free',
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 1000,
        crashCount: 3,
        kickoutCount: 0,
        rateLimitCount: 0,
        lotteryWon: 0,
        lotteryLost: 0,
        droppedCount: 0,
        serverMeltdowns: 2,
        crashNightGrabs: 1,
      },
      courses: COURSES,
      acceptedWafInterview: false,
    });
    expect(scripterCrashGrab.ending.id).toBe('evidence_insufficient');
    expect(scripterCrashGrab.ending.subtitle).toContain('现有证据和技术手段');

    const wafBeatsEvidence = evaluateEndingAndTitles({
      mode: 'story',
      role: 'scripter',
      goalId: 'free',
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 1000,
        crashCount: 3,
        kickoutCount: 0,
        rateLimitCount: 0,
        lotteryWon: 0,
        lotteryLost: 0,
        droppedCount: 0,
        caughtByWaf: true,
        crashNightGrabs: 1,
      },
      courses: COURSES,
      acceptedWafInterview: true,
    });
    expect(wafBeatsEvidence.ending.id).toBe('waf_arrest');
  });

  it('round-trips emails, feedbackEmailSent, jwcReplyDelivered, and crashNightGrabs via storage', () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      },
    });
    try {
      const profile = { name: '张三', studentId: '114514' };
      const emails = [
        createJwcReplyEmail(profile, {
          directReply: true,
          hadCrashNightGrab: true,
          isScripter: false,
        }),
        createPlayerFeedbackEmail(profile, 'script_check', '2026年12月29日 下午 6:18'),
        ...createInitialEmails(profile),
      ];
      saveSession({
        version: 1,
        savedAt: Date.now(),
        mode: 'story',
        lagLevel: 1,
        role: 'manual',
        goalId: 'free',
        profile,
        enableTutorial: false,
        phase: 'story_re_haixuan_2',
        enrolledCounts: {},
        hiddenFullSectionIds: [],
        enrollments: [],
        stats: {
          startTime: 1,
          endTime: 1,
          crashCount: 2,
          kickoutCount: 0,
          rateLimitCount: 0,
          lotteryWon: 0,
          lotteryLost: 0,
          droppedCount: 0,
          crashNightGrabs: 1,
          feedbackEmailSent: true,
          jwcReplyReceived: true,
        },
        jwcActIndex: 4,
        adjustNoticePublished: true,
        crashNoticePublished: true,
        crashSeconds: 90,
        speedrunTimeLeft: null,
        emails,
        feedbackEmailSent: true,
        jwcReplyDelivered: true,
      });
      const loaded = loadSession();
      expect(loaded?.emails?.length).toBe(3);
      expect(loaded?.emails?.[0].id).toBe('mail-jwc-reply-1230');
      expect(loaded?.emails?.[0].closingQuote).toBe('祝一切顺利！');
      expect(loaded?.feedbackEmailSent).toBe(true);
      expect(loaded?.jwcReplyDelivered).toBe(true);
      expect(loaded?.stats.crashNightGrabs).toBe(1);
      expect(loaded?.stats.feedbackEmailSent).toBe(true);
      expect(loaded?.stats.jwcReplyReceived).toBe(true);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: prevWindow,
      });
    }
  });

  it('unlocks 土豆迁移见证者 title and round-trips story_migration_eve state', () => {
    const res = evaluateEndingAndTitles({
      mode: 'story',
      role: 'manual',
      goalId: 'free',
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 1000,
        crashCount: 0,
        kickoutCount: 0,
        rateLimitCount: 0,
        lotteryWon: 0,
        lotteryLost: 0,
        droppedCount: 0,
        witnessedMigration: true,
      },
      courses: COURSES,
    });
    expect(res.titles).toContain('土豆迁移见证者');

    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      },
    });
    try {
      saveSession({
        version: 1,
        savedAt: Date.now(),
        mode: 'story',
        lagLevel: 1,
        profile: { name: '张三', studentId: '114514' },
        enableTutorial: false,
        phase: 'story_migration_eve',
        migrationStage: 'post_zero',
        enrolledCounts: {},
        hiddenFullSectionIds: [],
        enrollments: [],
        stats: {
          startTime: 1,
          endTime: 1,
          crashCount: 0,
          kickoutCount: 0,
          rateLimitCount: 0,
          lotteryWon: 0,
          lotteryLost: 0,
          droppedCount: 0,
          witnessedMigration: true,
        },
        jwcActIndex: 4,
        adjustNoticePublished: true,
        crashNoticePublished: true,
        crashSeconds: 90,
        speedrunTimeLeft: null,
      });
      const loaded = loadSession();
      expect(loaded?.phase).toBe('story_migration_eve');
      expect(loaded?.migrationStage).toBe('post_zero');
      expect(loaded?.stats.witnessedMigration).toBe(true);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: prevWindow,
      });
    }
  });
});

describe('shuiyuan live tab and wave-2 degraded finale', () => {
  it('defines clean chronological shuiyuan posts, AI ghost courses, monotonic floors, and zero future posts', () => {
    expect(SHUIYUAN_PRE_TOPIC_META.id).toBe(545801);
    expect(SHUIYUAN_TOPIC_META.id).toBe(546325);
    expect(SHUIYUAN_POSTS.length).toBeGreaterThanOrEqual(20);
    expect(DEGRADED_AI_GHOST_COURSES.length).toBe(3);
    for (const c of DEGRADED_AI_GHOST_COURSES) {
      expect(c.id.startsWith('ai-ghost-')).toBe(true);
      expect(c.category).toBe('major');
      for (const s of c.sections) {
        expect(s.initialEnrolled).toBe(0);
        expect(s.capacity).toBe(60);
      }
    }

    const blob = JSON.stringify([
      SHUIYUAN_PRE_TOPIC_META,
      SHUIYUAN_TOPIC_META,
      SHUIYUAN_POSTS,
      DEGRADED_AI_GHOST_COURSES,
    ]);
    expect(blob).not.toContain('上海交通大学');
    expect(blob).not.toContain('525010910001');
    expect(blob).not.toContain('peiranhu');

    // Main topic (#546325, stage >= 1): strictly ascending floor (gaps >= 10), non-decreasing stage & time
    const mainPosts = SHUIYUAN_POSTS.filter((p) => p.unlockStage >= 1);
    for (let i = 1; i < mainPosts.length; i++) {
      expect(mainPosts[i].floor - mainPosts[i - 1].floor).toBeGreaterThanOrEqual(10);
      expect(mainPosts[i].unlockStage).toBeGreaterThanOrEqual(mainPosts[i - 1].unlockStage);
      expect(parseShuiyuanTimeMs(mainPosts[i].timeText)).toBeGreaterThanOrEqual(
        parseShuiyuanTimeMs(mainPosts[i - 1].timeText)
      );
    }

    // Strict ZERO-future-posts invariant across every phase & sub-stage
    const scenarios: { label: string; params: ShuiyuanStageParams; clockMs: number; expectedStage: number }[] = [
      {
        label: 'story_haixuan (12/16 13:20)',
        params: { phase: 'story_haixuan' },
        clockMs: new Date(2026, 11, 16, 13, 20, 0).getTime(),
        expectedStage: 0,
      },
      {
        label: 'speedrun_countdown (12/28 20:44:55)',
        params: { phase: 'speedrun_countdown' },
        clockMs: new Date(2026, 11, 28, 20, 44, 55).getTime(),
        expectedStage: 0,
      },
      {
        label: 'story_2045_crash pre-open (12/28 20:44:59)',
        params: { phase: 'story_2045_crash', crashSeconds: 4 },
        clockMs: new Date(2026, 11, 28, 20, 44, 59).getTime(),
        expectedStage: 0,
      },
      {
        label: 'story_2045_crash open (12/28 20:45:00)',
        params: { phase: 'story_2045_crash', crashSeconds: 5 },
        clockMs: new Date(2026, 11, 28, 20, 45, 0).getTime(),
        expectedStage: 1,
      },
      {
        label: 'story_2045_crash 30s (12/28 20:45:25)',
        params: { phase: 'story_2045_crash', crashSeconds: 30 },
        clockMs: new Date(2026, 11, 28, 20, 45, 25).getTime(),
        expectedStage: 2,
      },
      {
        label: 'speedrun_live (12/28 20:45:00)',
        params: { phase: 'speedrun_live' },
        clockMs: new Date(2026, 11, 28, 20, 45, 0).getTime(),
        expectedStage: 2,
      },
      {
        label: 'story_2045_crash notice (12/28 21:14:00)',
        params: { phase: 'story_2045_crash', crashSeconds: 95, crashNoticePublished: true },
        clockMs: new Date(2026, 11, 28, 21, 14, 0).getTime(),
        expectedStage: 3,
      },
      {
        label: 'story_repair_window pre-notice (12/29 15:50)',
        params: { phase: 'story_repair_window', adjustNoticePublished: false },
        clockMs: new Date(2026, 11, 29, 15, 50, 0).getTime(),
        expectedStage: 4,
      },
      {
        label: 'story_repair_window post-notice (12/29 16:10)',
        params: { phase: 'story_repair_window', adjustNoticePublished: true },
        clockMs: new Date(2026, 11, 29, 16, 10, 0).getTime(),
        expectedStage: 5,
      },
      {
        label: 'story_re_haixuan_1 (12/29 18:18)',
        params: { phase: 'story_re_haixuan_1' },
        clockMs: new Date(2026, 11, 29, 18, 18, 0).getTime(),
        expectedStage: 6,
      },
      {
        label: 'story_re_haixuan_2 pre-reply (12/30 18:12)',
        params: { phase: 'story_re_haixuan_2', jwcReplyDelivered: false },
        clockMs: new Date(2026, 11, 30, 18, 12, 0).getTime(),
        expectedStage: 7,
      },
      {
        label: 'story_re_haixuan_2 post-reply (12/30 19:31)',
        params: { phase: 'story_re_haixuan_2', jwcReplyDelivered: true },
        clockMs: new Date(2026, 11, 30, 19, 31, 0).getTime(),
        expectedStage: 8,
      },
      {
        label: 'story_migration_eve migrating (12/31 16:20)',
        params: { phase: 'story_migration_eve', migrationStage: 'migrating' },
        clockMs: new Date(2026, 11, 31, 16, 20, 0).getTime(),
        expectedStage: 9,
      },
      {
        label: 'story_migration_eve post_zero (12/31 19:30)',
        params: { phase: 'story_migration_eve', migrationStage: 'post_zero' },
        clockMs: new Date(2026, 11, 31, 19, 30, 0).getTime(),
        expectedStage: 10,
      },
      {
        label: 'story_final_grab start (12/31 20:45)',
        params: { phase: 'story_final_grab', nyDegradedEntered: false, finalGrabSeconds: 0 },
        clockMs: new Date(2026, 11, 31, 20, 45, 0).getTime(),
        expectedStage: 11,
      },
      {
        label: 'story_final_grab mid (12/31 20:45:12)',
        params: { phase: 'story_final_grab', nyDegradedEntered: true, finalGrabSeconds: 12 },
        clockMs: new Date(2026, 11, 31, 20, 45, 12).getTime(),
        expectedStage: 12,
      },
      {
        label: 'story_final_grab batch_drop (12/31 20:45:26)',
        params: { phase: 'story_final_grab', nyDegradedEntered: true, finalGrabSeconds: 26, batchDropCount: 1 },
        clockMs: new Date(2026, 11, 31, 20, 45, 26).getTime(),
        expectedStage: 13,
      },
    ];

    for (const sc of scenarios) {
      const st = getShuiyuanUnlockStage(sc.params);
      expect(st, sc.label).toBe(sc.expectedStage);
      const visible =
        st === 0
          ? SHUIYUAN_POSTS.filter((p) => p.unlockStage === 0)
          : SHUIYUAN_POSTS.filter((p) => p.unlockStage >= 1 && p.unlockStage <= st);
      expect(visible.length, sc.label).toBeGreaterThan(0);
      for (const p of visible) {
        const postMs = parseShuiyuanTimeMs(p.timeText);
        expect(Number.isFinite(postMs), `${sc.label} ${p.id}`).toBe(true);
        expect(postMs, `${sc.label} ${p.id} (${p.timeText})`).toBeLessThanOrEqual(sc.clockMs);
      }
      expect(getShuiyuanTopicStats(st).participants).toBeGreaterThan(0);
    }
  });

  it('unlocks all 4 new wave-2 and shuiyuan titles', () => {
    const res = evaluateEndingAndTitles({
      mode: 'story',
      role: 'manual',
      goalId: 'free',
      enrollments: [],
      stats: {
        startTime: 0,
        endTime: 1000,
        crashCount: 2,
        kickoutCount: 0,
        rateLimitCount: 0,
        lotteryWon: 0,
        lotteryLost: 0,
        droppedCount: 0,
        js1Errors: 1,
        err503Count: 2,
        batchDropSnipes: 1,
        shuiyuanInteracted: true,
      },
      courses: COURSES,
    });
    expect(res.titles).toContain('JS-1 受害者');
    expect(res.titles).toContain('503 课代表');
    expect(res.titles).toContain('跨年蹲放课人');
    expect(res.titles).toContain('水源吃瓜群众');
  });

  it('round-trips ShuiyuanLocalState, nyDegradedEntered, and new stats via storage', () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      },
    });
    try {
      saveShuiyuanState({
        likedIds: ['sy-321'],
        potatoIds: ['sy-1310'],
        userPosts: [
          {
            id: 'user-1',
            floor: 1676,
            author: '张三',
            avatarText: '张',
            avatarColor: '#0284c7',
            badge: '我',
            timeText: '刚刚 21:10',
            content: '跨年抢课打卡！',
            baseLikes: 0,
            basePotatoes: 0,
            unlockStage: 0,
            isUser: true,
          },
        ],
      });
      const sy = loadShuiyuanState();
      expect(sy.likedIds).toEqual(['sy-321']);
      expect(sy.potatoIds).toEqual(['sy-1310']);
      expect(sy.userPosts.length).toBe(1);
      expect(sy.userPosts[0].content).toBe('跨年抢课打卡！');

      saveSession({
        version: 1,
        savedAt: Date.now(),
        mode: 'story',
        lagLevel: 1,
        profile: { name: '张三', studentId: '114514' },
        enableTutorial: false,
        phase: 'story_final_grab',
        enrolledCounts: {},
        hiddenFullSectionIds: [],
        enrollments: [],
        stats: {
          startTime: 1,
          endTime: 1,
          crashCount: 0,
          kickoutCount: 0,
          rateLimitCount: 0,
          lotteryWon: 0,
          lotteryLost: 0,
          droppedCount: 0,
          js1Errors: 2,
          err503Count: 3,
          batchDropSnipes: 1,
          shuiyuanInteracted: true,
        },
        jwcActIndex: 4,
        adjustNoticePublished: true,
        crashNoticePublished: true,
        crashSeconds: 90,
        speedrunTimeLeft: null,
        nyDegradedEntered: true,
        shuiyuanUserPosts: [
          {
            id: 'user-session-1',
            floor: 1676,
            author: '张三',
            avatarText: '张',
            avatarColor: '#0284c7',
            badge: '我',
            timeText: '2026年12月31日 20:45',
            content: '本局存档回复',
            baseLikes: 0,
            basePotatoes: 0,
            unlockStage: 11,
            isUser: true,
          },
        ],
        shuiyuanReadIds: ['sy-1', 'sy-12'],
      });
      const sess = loadSession();
      expect(sess?.nyDegradedEntered).toBe(true);
      expect(sess?.stats.js1Errors).toBe(2);
      expect(sess?.stats.err503Count).toBe(3);
      expect(sess?.stats.batchDropSnipes).toBe(1);
      expect(sess?.stats.shuiyuanInteracted).toBe(true);
      expect(sess?.shuiyuanUserPosts?.length).toBe(1);
      expect(sess?.shuiyuanUserPosts?.[0].id).toBe('user-session-1');
      expect(sess?.shuiyuanReadIds).toEqual(['sy-1', 'sy-12']);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: prevWindow,
      });
    }
  });
});

describe('newbie onboarding tutorial and phase guide', () => {
  const forbiddenRe = /上海交通大学|525010910001|peiranhu/;

  it('returns tailored steps for story and speedrun modes across roles', () => {
    const storyManual = getTutorialSteps('manual', 'story');
    const storyScripter = getTutorialSteps('scripter', 'story');
    const srManual = getTutorialSteps('manual', 'speedrun');
    const srScripter = getTutorialSteps('scripter', 'speedrun');

    expect(storyManual).toHaveLength(6);
    expect(storyScripter).toHaveLength(6);
    expect(srManual).toHaveLength(3);
    expect(srScripter).toHaveLength(3);
    expect(TUTORIAL_STEPS).toHaveLength(6);

    expect(new Set(storyManual.map((s) => s.id)).size).toBe(6);
    expect(new Set(srManual.map((s) => s.id)).size).toBe(3);

    expect(storyScripter.some((s) => s.content.includes('grab_course.py'))).toBe(true);
    expect(storyManual.some((s) => s.content.includes('grab_course.py'))).toBe(false);
    expect(srScripter.some((s) => s.content.includes('grab_course.py'))).toBe(true);
    expect(srManual.some((s) => s.content.includes('grab_course.py'))).toBe(false);

    for (const step of [...storyManual, ...storyScripter, ...srManual, ...srScripter]) {
      const combined = `${step.title} ${step.content} ${step.tip ?? ''}`;
      expect(combined).not.toMatch(forbiddenRe);
    }
  });

  it('covers login and every phase/sub-stage with actionable, brand-safe guidance', () => {
    const base: PhaseGuideParams = {
      mode: 'story',
      role: 'manual',
      phase: 'story_haixuan',
      hasActiveSession: true,
      crashSeconds: 0,
      crashNoticePublished: false,
      adjustNoticePublished: false,
      jwcReplyDelivered: false,
      migrationStage: 'migrating',
      nyDegradedEntered: false,
    };

    expect(getPhaseGuide({ ...base, phase: 'start' })).toBeNull();
    expect(getPhaseGuide({ ...base, phase: 'result' })).toBeNull();

    const loginGuide = getPhaseGuide({ ...base, hasActiveSession: false });
    expect(loginGuide?.key).toBe('login');

    const migrationNoSession = getPhaseGuide({
      ...base,
      phase: 'story_migration_eve',
      migrationStage: 'migrating',
      hasActiveSession: false,
    });
    expect(migrationNoSession?.key).toBe('migration_wait');

    const cases: Array<[string, PhaseGuideParams]> = [
      ['story_haixuan', { ...base, phase: 'story_haixuan' }],
      ['crash_countdown', { ...base, phase: 'story_2045_crash', crashSeconds: 2 }],
      ['crash_live', { ...base, phase: 'story_2045_crash', crashSeconds: 25, crashNoticePublished: false }],
      ['crash_paused', { ...base, phase: 'story_2045_crash', crashSeconds: 90, crashNoticePublished: true }],
      ['repair_wait', { ...base, phase: 'story_repair_window', adjustNoticePublished: false }],
      ['repair_ready', { ...base, phase: 'story_repair_window', adjustNoticePublished: true }],
      ['re_haixuan_1', { ...base, phase: 'story_re_haixuan_1' }],
      ['re_haixuan_2_mail', { ...base, phase: 'story_re_haixuan_2', jwcReplyDelivered: false }],
      ['re_haixuan_2_replied', { ...base, phase: 'story_re_haixuan_2', jwcReplyDelivered: true }],
      ['migration_wait', { ...base, phase: 'story_migration_eve', migrationStage: 'migrating' }],
      ['migration_post_zero', { ...base, phase: 'story_migration_eve', migrationStage: 'post_zero' }],
      ['final_degraded', { ...base, phase: 'story_final_grab', nyDegradedEntered: false }],
      ['final_live', { ...base, phase: 'story_final_grab', nyDegradedEntered: true }],
      ['sr_countdown', { ...base, mode: 'speedrun', phase: 'speedrun_countdown' }],
      ['sr_live', { ...base, mode: 'speedrun', phase: 'speedrun_live' }],
    ];

    for (const [expectedKey, params] of cases) {
      const guide = getPhaseGuide(params);
      expect(guide).not.toBeNull();
      expect(guide?.key).toBe(expectedKey);
      expect(guide?.stageBadge.length).toBeGreaterThan(0);
      expect(guide?.title.length).toBeGreaterThan(0);
      expect(guide?.whatHappened.length).toBeGreaterThan(0);
      expect(guide?.nextAction.length).toBeGreaterThan(0);
      const combined = `${guide?.stageBadge} ${guide?.title} ${guide?.whatHappened} ${guide?.nextAction}`;
      expect(combined).not.toMatch(forbiddenRe);
    }

    const scripterFinal = getPhaseGuide({
      ...base,
      role: 'scripter',
      phase: 'story_final_grab',
      nyDegradedEntered: true,
    });
    expect(scripterFinal?.nextAction).toContain('grab_course.py');
    const scripterSpeedrun = getPhaseGuide({
      ...base,
      mode: 'speedrun',
      role: 'scripter',
      phase: 'speedrun_live',
    });
    expect(scripterSpeedrun?.nextAction).toContain('grab_course.py');
  });
});
