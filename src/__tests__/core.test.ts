import { describe, expect, it } from 'vitest';
import { ALL_SECTIONS, COURSES } from '../data/courses';
import {
  buildShareSummaryText,
  countEarlyEightSlots,
  formatElapsed,
  hasTimeOverlap,
  parseWeeks,
} from '../utils/schedule';
import { runLotteryRound } from '../utils/lottery';
import { buildCrashDeck, rollNoticeTargetSec } from '../utils/crashDeck';
import { clearSession, loadSession, saveSession } from '../utils/storage';
import {
  computeScriptTickMetrics,
  generateGrabPy,
  parseGrabPy,
  SCRIPT_TEMPLATES,
} from '../utils/scriptEngine';
import { evaluateChallengeGoal } from '../data/challenges';
import { evaluateEndingAndTitles } from '../utils/achievements';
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

  it('keeps fallback open sections for major, pe, and at least 2 gened courses when hideFullAfter is true', () => {
    const fullCounts: Record<string, number> = {};
    for (const s of ALL_SECTIONS) fullCounts[s.id] = s.capacity + 20;

    const res = runLotteryRound({
      enrollments: [],
      enrolledCounts: fullCounts,
      hiddenFullSections: new Set(),
      courses: COURSES,
      allSections: ALL_SECTIONS,
      hideFullAfter: true,
      rng: () => 0.5,
    });

    const openGenEd = COURSES.filter((c) => c.category === 'gened').filter((c) =>
      c.sections.some((s) => !res.newHidden.has(s.id) && res.updatedCounts[s.id] < s.capacity)
    );
    expect(openGenEd.length).toBeGreaterThanOrEqual(2);

    const openMajor = COURSES.filter((c) => c.category === 'major').every((c) =>
      c.sections.some((s) => !res.newHidden.has(s.id) && res.updatedCounts[s.id] < s.capacity)
    );
    expect(openMajor).toBe(true);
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
      expect(parsed.config).toEqual(sampleCfg);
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
