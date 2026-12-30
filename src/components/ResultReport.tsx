import React, { useState } from 'react';
import {
  ChallengeGoalId,
  Enrollment,
  GameMode,
  GameStats,
  PlayerRole,
  StudentProfile,
} from '../types';
import { COURSES, findSection } from '../data/courses';
import { CHALLENGE_GOALS } from '../data/challenges';
import { evaluateEndingAndTitles } from '../utils/achievements';
import { exportTimetablePng } from '../utils/exportTimetable';
import {
  buildMergedDayTimetableBlocks,
  buildShareSummaryText,
  countEarlyEightSlots,
  formatElapsed,
  TimetableSlotItem,
} from '../utils/schedule';

interface ResultReportProps {
  mode: GameMode;
  role: PlayerRole;
  goalId: ChallengeGoalId;
  acceptedWafInterview?: boolean;
  newlyUnlockedEnding?: boolean;
  newlyUnlockedTitles?: string[];
  onOpenCollection?: () => void;
  profile: StudentProfile;
  enrollments: Enrollment[];
  stats: GameStats;
  onRestart: (newMode: GameMode) => void;
}

const DAY_LABELS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];

export const PrintTimetableSheet: React.FC<{
  enrollments: Enrollment[];
  profile: StudentProfile;
  printDate?: string;
  onExport?: () => void;
  exported?: boolean;
}> = ({ enrollments, profile, printDate: printDateProp, onExport, exported }) => {
  const items = enrollments
    .map((e) => {
      const f = findSection(e.sectionId);
      return f ? { ...f, enrollment: e } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const rawSlots: TimetableSlotItem[] = [];
  for (const item of items) {
    const sym = item.section.symbol ?? item.course.symbol ?? '◇';
    const courseTag = item.course.category === 'gened' ? '通识' : '主修';
    for (const slot of item.section.timeSlots) {
      rawSlots.push({
        day: slot.day,
        start: slot.start,
        end: slot.end,
        title: `${item.course.name}${sym}`,
        detail: `(${slot.start}-${slot.end}节)${slot.weeks}/校区:${item.section.campus}/场地:${item.section.location}/教师:${item.section.teacher}/教学班:${item.section.sectionCode}/课程标记:${courseTag}/学分:${item.course.credits}`,
      });
    }
  }

  const mergedBlocks = buildMergedDayTimetableBlocks(rawSlots);
  const blockMap = new Map<string, (typeof mergedBlocks)[number]>();
  const skipCells = new Set<string>();
  for (const block of mergedBlocks) {
    blockMap.set(`${block.day}-${block.start}`, block);
    for (let p = block.start + 1; p <= block.end; p++) {
      skipCells.add(`${block.day}-${p}`);
    }
  }

  const today = new Date();
  const printDate =
    printDateProp ||
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const bands: Record<number, { label: string; span: number }> = {
    1: { label: '上午', span: 4 },
    5: { label: '中午', span: 1 },
    6: { label: '下午', span: 5 },
    11: { label: '晚上', span: 4 },
  };

  return (
    <div className="print-sheet">
      <div className="print-sheet-hdr">
        <span>2026-2027学年第2学期</span>
        <strong className="print-sheet-title">{profile.name || '张三'}课表</strong>
        <span>学号：{profile.studentId || '114514'}</span>
      </div>
      <div className="table-scroll">
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: 48 }}>时间段</th>
              <th style={{ width: 38 }}>节次</th>
              {DAY_LABELS.map((d) => (
                <th key={d}>{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 14 }, (_, i) => i + 1).map((p) => {
              const band = bands[p];
              return (
                <tr key={p}>
                  {band && (
                    <td rowSpan={band.span} className="print-band">
                      {band.label}
                    </td>
                  )}
                  <td className="print-period">{p}</td>
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                    const key = `${d}-${p}`;
                    if (skipCells.has(key)) return null;
                    const block = blockMap.get(key);
                    if (!block) return <td key={d} />;
                    const maxSpan = block.end - block.start + 1;
                    return (
                      <td key={d} rowSpan={maxSpan} className="print-course-cell">
                        {block.entries.map((cell, idx) => (
                          <div
                            key={`${cell.title}-${idx}`}
                            style={idx > 0 ? { marginTop: 4, paddingTop: 4, borderTop: '1px dashed #aaa' } : undefined}
                          >
                            <div className="print-course-name">{cell.title}</div>
                            <div className="print-course-detail">{cell.detail}</div>
                          </div>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="print-sheet-ftr">
        <span>○:实习 ★:上机 ☆:课程设计 ▲:其他 ◇:理论 ●:实验</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span>打印时间：{printDate}</span>
          {onExport && (
            <button type="button" className="btn-zf-query" onClick={onExport}>
              {exported ? '已导出 PNG' : '保存 PNG 图片'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const ResultReport: React.FC<ResultReportProps> = ({
  mode,
  role,
  goalId,
  acceptedWafInterview = false,
  newlyUnlockedEnding = false,
  newlyUnlockedTitles = [],
  onOpenCollection,
  profile,
  enrollments,
  stats,
  onRestart,
}) => {
  const [exported, setExported] = useState(false);
  const [copied, setCopied] = useState(false);

  const items = enrollments
    .map((e) => {
      const f = findSection(e.sectionId);
      return f ? { ...f, enrollment: e } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const totalCredits = items.reduce((s, x) => s + x.course.credits, 0);
  const avgRating =
    items.length > 0
      ? items.reduce((s, x) => s + x.section.review.rating, 0) / items.length
      : 0;
  const majorTotal = COURSES.filter((c) => c.category === 'major').length;
  const majorDone = COURSES.filter((c) => c.category === 'major').filter((c) =>
    items.some((x) => x.course.id === c.id)
  ).length;
  const peDone = items.filter((x) => x.course.category === 'pe').length;
  const genEdDone = items.filter((x) => x.course.category === 'gened').length;
  const early8Count = countEarlyEightSlots(items);
  const elapsedLabel = formatElapsed(stats.endTime - stats.startTime);
  const lotteryTotal = stats.lotteryWon + stats.lotteryLost;
  const lotteryPct = lotteryTotal > 0 ? `${Math.round((stats.lotteryWon / lotteryTotal) * 100)}%` : '—';

  const printDate = mode === 'story' ? '2026-12-31' : '2026-12-28';

  const handleExport = () => {
    const ok = exportTimetablePng(items, profile, '2026-2027学年第2学期', printDate);
    if (ok) {
      setExported(true);
      setTimeout(() => setExported(false), 2500);
    }
  };

  const { ending, titles, goalResult } = evaluateEndingAndTitles({
    mode,
    role,
    goalId,
    enrollments,
    stats,
    courses: COURSES,
    acceptedWafInterview,
  });
  const activeGoalDef = CHALLENGE_GOALS.find((g) => g.id === goalId);

  const handleCopyShare = async () => {
    const text = buildShareSummaryText({
      mode,
      role,
      goalId,
      endingTitle: ending.title,
      titles,
      profile,
      enrollments,
      stats,
      courses: COURSES,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('复制以下战绩文案：', text);
    }
  };

  return (
    <div className="result-shell">
      <div className="result-card">
        <div className="result-hero">
          <div style={{ fontSize: 12, opacity: 0.9, marginBottom: 4 }}>
            {acceptedWafInterview
              ? '选课终止 · 教务处约谈笔录'
              : mode === 'story'
              ? '选课结束 · 最终个人课表'
              : '抢选结束 · 最终个人课表'}
            {role === 'scripter' ? ' · 脚本工程师视角' : ''}
          </div>
          <h1>
            {totalCredits.toFixed(1)} 学分 · 社区均分 {avgRating.toFixed(2)} / 5.0
          </h1>
          <div style={{ fontSize: 13, opacity: 0.92 }}>
            用时 {elapsedLabel} · 早八 {early8Count} 节 · 海选中签 {stats.lotteryWon}/{lotteryTotal}（{lotteryPct}）
          </div>
        </div>

        <div className={`result-ending-banner ${ending.tone}`}>
          <div className="result-ending-badge">
            {ending.badge}
            {newlyUnlockedEnding && <span className="new-badge">NEW</span>}
          </div>
          <div className="result-ending-title">{ending.title}</div>
          <div className="result-ending-sub">{ending.subtitle}</div>
          <div className="result-titles-row">
            {titles.map((t) => (
              <span key={t} className="result-title-chip">
                {t}
                {newlyUnlockedTitles.includes(t) && <span className="new-badge">NEW</span>}
              </span>
            ))}
          </div>
        </div>

        {goalId !== 'free' && activeGoalDef && (
          <div className={`result-goal-box ${goalResult.passed ? 'passed' : 'missed'}`}>
            <div className="result-goal-hdr">
              <strong>挑战目标：{activeGoalDef.name}</strong>
              <span>{goalResult.passed ? '达成 ✓' : '未全部达成'}</span>
            </div>
            <div className="result-goal-items">
              {goalResult.checklist.map((item) => (
                <span key={item.label} className={`result-goal-item ${item.done ? 'done' : ''}`}>
                  {item.done ? '[✓]' : '[ ]'} {item.label}（{item.detail}）
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="result-stats-grid">
          <div className="result-stat-card">
            <div className="rsc-val">
              {majorDone}/{majorTotal}
            </div>
            <div className="rsc-lbl">主修完成</div>
          </div>
          <div className="result-stat-card">
            <div className="rsc-val">
              {peDone} / {genEdDone}
            </div>
            <div className="rsc-lbl">体育 / 通识</div>
          </div>
          <div className="result-stat-card">
            <div className="rsc-val">{early8Count} 节</div>
            <div className="rsc-lbl">早八指数</div>
          </div>
          <div className="result-stat-card">
            <div className="rsc-val">{stats.crashCount} 次</div>
            <div className="rsc-lbl">遭遇炸服</div>
          </div>
          <div className="result-stat-card">
            <div className="rsc-val">{stats.kickoutCount} 次</div>
            <div className="rsc-lbl">踢下线</div>
          </div>
          <div className="result-stat-card">
            <div className="rsc-val">{stats.rateLimitCount} 次</div>
            <div className="rsc-lbl">触发 429</div>
          </div>
        </div>

        {(role === 'scripter' || (stats.snipedFromChat ?? 0) > 0) && (
          <div className="result-extra-stats">
            <div className="result-extra-chip">
              <span>脚本请求</span>
              <strong>{stats.scriptRequests ?? 0} 次</strong>
            </div>
            <div className="result-extra-chip">
              <span>脚本抢中</span>
              <strong>{stats.scriptSuccesses ?? 0} 门</strong>
            </div>
            <div className="result-extra-chip">
              <span>触发熔断</span>
              <strong>{stats.serverMeltdowns ?? 0} 次</strong>
            </div>
            <div className="result-extra-chip">
              <span>群聊捡漏</span>
              <strong>{stats.snipedFromChat ?? 0} 门</strong>
            </div>
          </div>
        )}

        <div style={{ padding: 20 }}>
          <PrintTimetableSheet
            enrollments={enrollments}
            profile={profile}
            printDate={printDate}
            onExport={handleExport}
            exported={exported}
          />
        </div>

        <div className="result-actions">
          <button type="button" className="btn-zf-query" onClick={handleCopyShare}>
            {copied ? '已复制战绩文案 ✓' : '复制战绩文案'}
          </button>
          {onOpenCollection && (
            <button type="button" className="btn-zf-reset" onClick={onOpenCollection}>
              🏆 查看图鉴与纪录
            </button>
          )}
          <button type="button" className="btn-zf-query" onClick={() => onRestart('story')}>
            重新开始完整还原
          </button>
          <button type="button" className="btn-zf-reset" onClick={() => onRestart('speedrun')}>
            挑战纯抢选模式
          </button>
        </div>
      </div>
    </div>
  );
};
