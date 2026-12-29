import React, { useState } from 'react';
import { Enrollment, GameMode, GameStats, StudentProfile } from '../types';
import { COURSES, findSection } from '../data/courses';
import { exportTimetablePng } from '../utils/exportTimetable';

interface ResultReportProps {
  mode: GameMode;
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

  interface CellEntry {
    end: number;
    name: string;
    detail: string;
  }
  const startCellMap = new Map<string, CellEntry[]>();
  const skipCells = new Set<string>();
  for (const item of items) {
    const sym = item.section.symbol ?? item.course.symbol ?? '◇';
    const courseTag = item.course.category === 'gened' ? '通识' : '主修';
    for (const slot of item.section.timeSlots) {
      const key = `${slot.day}-${slot.start}`;
      const list = startCellMap.get(key) ?? [];
      list.push({
        end: slot.end,
        name: `${item.course.name}${sym}`,
        detail: `(${slot.start}-${slot.end}节)${slot.weeks}/校区:${item.section.campus}/场地:${item.section.location}/教师:${item.section.teacher}/教学班:${item.section.sectionCode}/课程标记:${courseTag}/学分:${item.course.credits}`,
      });
      startCellMap.set(key, list);
    }
  }

  for (const [key, entries] of startCellMap.entries()) {
    const [dStr, startStr] = key.split('-');
    const start = Number(startStr);
    const maxEnd = Math.max(...entries.map((e) => e.end));
    for (let p = start + 1; p <= maxEnd; p++) {
      skipCells.add(`${dStr}-${p}`);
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
        <span>学号：{profile.studentId || '525010910001'}</span>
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
                    const entries = startCellMap.get(key);
                    if (!entries || entries.length === 0) return <td key={d} />;
                    const maxSpan = Math.max(...entries.map((e) => e.end - p + 1));
                    return (
                      <td key={d} rowSpan={maxSpan} className="print-course-cell">
                        {entries.map((cell, idx) => (
                          <div
                            key={`${cell.name}-${idx}`}
                            style={idx > 0 ? { marginTop: 4, paddingTop: 4, borderTop: '1px dashed #aaa' } : undefined}
                          >
                            <div className="print-course-name">{cell.name}</div>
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
  profile,
  enrollments,
  stats,
  onRestart,
}) => {
  const [exported, setExported] = useState(false);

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

  const printDate = mode === 'story' ? '2026-12-31' : '2026-12-28';

  const handleExport = () => {
    const ok = exportTimetablePng(items, profile, '2026-2027学年第2学期', printDate);
    if (ok) {
      setExported(true);
      setTimeout(() => setExported(false), 2500);
    }
  };

  return (
    <div className="result-shell">
      <div className="result-card">
        <div className="result-hero">
          <div style={{ fontSize: 12, opacity: 0.9, marginBottom: 4 }}>
            {mode === 'story' ? '选课结束 · 最终个人课表' : '抢选结束 · 最终个人课表'}
          </div>
          <h1>
            {totalCredits.toFixed(1)} 学分 · 社区均分 {avgRating.toFixed(2)} / 5.0
          </h1>
          <div style={{ fontSize: 13, opacity: 0.92 }}>
            主修完成 {majorDone}/{majorTotal} · 海选中签 {stats.lotteryWon}/
            {stats.lotteryWon + stats.lotteryLost} · 遭遇炸服 {stats.crashCount} 次 · 踢下线{' '}
            {stats.kickoutCount} 次
          </div>
        </div>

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
