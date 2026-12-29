import React, { useState } from 'react';
import { Enrollment, GameMode, GameStats, StudentProfile } from '../types';
import { COURSES, findSection } from '../data/courses';
import { exportTimetablePng } from '../utils/exportTimetable';

interface ResultReportProps {
  mode: GameMode;
  profile: StudentProfile;
  enrollments: Enrollment[];
  stats: GameStats;
  newAchievements: string[];
  onRestart: (newMode: GameMode) => void;
  onOpenAchievements: () => void;
}

const DAY_LABELS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];

export const ResultReport: React.FC<ResultReportProps> = ({
  mode,
  profile,
  enrollments,
  stats,
  newAchievements,
  onRestart,
  onOpenAchievements,
}) => {
  const [copied, setCopied] = useState(false);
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
  const early8Count = items.filter((x) =>
    x.section.timeSlots.some((slot) => slot.start <= 2)
  ).length;
  const lowRatingCount = items.filter((x) => x.section.review.rating < 2.5).length;

  const majorTotal = COURSES.filter((c) => c.category === 'major').length;
  const majorDone = COURSES.filter((c) => c.category === 'major').filter((c) =>
    items.some((x) => x.course.id === c.id)
  ).length;
  const peDone = items.some((x) => x.course.category === 'pe');
  const genEdDone = items.some((x) => x.course.category === 'gened');

  const elapsedSec = Math.max(1, Math.round((stats.endTime - stats.startTime) / 1000));

  let title = '选课幸存者';
  let subtitle = '不管怎么说，好歹是排出了能上学的课表！';
  if (majorDone === majorTotal && peDone && avgRating >= 4.4 && lowRatingCount === 0) {
    title = '交大天选欧皇 · 抢课真神';
    subtitle = '神仙班全拿、零雷课，你就是 20:45 土豆服务器也拦不住的人！';
  } else if (majorDone >= majorTotal - 1 && peDone && avgRating >= 3.8) {
    title = '海选博弈大师 · 稳健赢家';
    subtitle = '精准判断中签率与兜底班，学分与口碑双丰收。';
  } else if (lowRatingCount >= 2) {
    title = '地狱课程鉴赏家';
    subtitle = '华强、范志毅、宇将军齐聚一堂，祝你下学期心态稳健！';
  } else if (majorDone < 3) {
    title = '退改选捡漏候补生';
    subtitle = '没关系，开学第一周总有大善人退课放出名额的…大概吧。';
  }

  // 构建正方黑白打印课表合并单元格索引
  const startCellMap = new Map<
    string,
    { span: number; textLines: string[] }
  >();
  const skipCells = new Set<string>();
  for (const item of items) {
    const sym = item.section.symbol ?? item.course.symbol ?? '◇';
    for (const slot of item.section.timeSlots) {
      const key = `${slot.day}-${slot.start}`;
      startCellMap.set(key, {
        span: slot.end - slot.start + 1,
        textLines: [
          `${item.course.name}${sym}`,
          `(${slot.start}-${slot.end}节)${slot.weeks}/校区:${item.section.campus}/场地:${item.section.location}/教师:${item.section.teacher}/教学班:${item.section.sectionCode}/学分:${item.course.credits}`,
        ],
      });
      for (let p = slot.start + 1; p <= slot.end; p++) {
        skipCells.add(`${slot.day}-${p}`);
      }
    }
  }

  const today = new Date();
  const printDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const shareText = [
    `【SJTU 抢课模拟器 v2 战报】`,
    `模式：${mode === 'story' ? '完整 8 幕剧情模式' : '纯抢选极限模式'}`,
    `称号：${title}`,
    `课表：${items.length} 门 / ${totalCredits.toFixed(1)} 学分 | 社区均分 ${avgRating.toFixed(2)}/5.0`,
    `必修 ${majorDone}/${majorTotal} · 体育 ${peDone ? '已选' : '未选'} · 通识 ${genEdDone ? '已选' : '未选'} · 用时 ${elapsedSec}s`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleExportPng = () => {
    const ok = exportTimetablePng(items, profile);
    if (ok) {
      setExported(true);
      setTimeout(() => setExported(false), 2500);
    }
  };

  const bands: Record<number, { label: string; span: number }> = {
    1: { label: '上午', span: 4 },
    5: { label: '中午', span: 1 },
    6: { label: '下午', span: 5 },
    11: { label: '晚上', span: 4 },
  };

  return (
    <div className="result-shell">
      <div className="result-card">
        <div className="result-hero">
          <div style={{ fontSize: 12, opacity: 0.88, marginBottom: 6 }}>
            {mode === 'story' ? '完整 8 幕剧情模式 · 跨年夜抢选结束' : '纯抢选极限模式 · 90秒挑战结束'}
          </div>
          <h1>🏆 称号：{title}</h1>
          <div style={{ opacity: 0.92 }}>{subtitle}</div>
        </div>

        <div className="result-metrics">
          <div className="metric-box">
            <div className="metric-val">{totalCredits.toFixed(1)}</div>
            <div className="metric-lbl">总学分（{items.length} 门）</div>
          </div>
          <div className="metric-box">
            <div className="metric-val">{avgRating.toFixed(2)}</div>
            <div className="metric-lbl">社区平均评分 / 5.0</div>
          </div>
          <div className="metric-box">
            <div className="metric-val">
              {majorDone}/{majorTotal}
            </div>
            <div className="metric-lbl">主修完成进度</div>
          </div>
          <div className="metric-box">
            <div className="metric-val">{early8Count}</div>
            <div className="metric-lbl">早八课程数</div>
          </div>
          <div className="metric-box">
            <div className="metric-val">
              {stats.lotteryWon}/{stats.lotteryWon + stats.lotteryLost}
            </div>
            <div className="metric-lbl">海选中签次数</div>
          </div>
          <div className="metric-box">
            <div className="metric-val">{elapsedSec}s</div>
            <div className="metric-lbl">本局总用时</div>
          </div>
        </div>

        <div className="result-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>本局新解锁 / 达成的成就</h3>
            <button type="button" className="btn-ghost" onClick={onOpenAchievements}>
              查看完整成就图鉴
            </button>
          </div>
          <div className="ach-grid">
            {newAchievements.length === 0 ? (
              <span className="ach-badge">🎓 佛系选课体验官</span>
            ) : (
              newAchievements.map((a) => (
                <span key={a} className="ach-badge">
                  🏆 {a}
                </span>
              ))
            )}
          </div>
        </div>

        {/* 仿正方黑白打印版个人课表 */}
        <div className="result-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ margin: 0 }}>仿正方黑白「打印版个人课表」</h3>
            <button type="button" className="btn-crimson" onClick={handleExportPng}>
              {exported ? '✅ 已导出 PNG 课表图片！' : '📸 一键保存 PNG 战报课表'}
            </button>
          </div>

          <div className="print-sheet">
            <div className="print-sheet-hdr">
              <span>2026-2027学年第2学期</span>
              <strong className="print-sheet-title">{profile.name || '交大同学'}课表</strong>
              <span>学号：{profile.studentId || '526010910001'}</span>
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
                          const cell = startCellMap.get(key);
                          if (!cell) return <td key={d} />;
                          return (
                            <td key={d} rowSpan={cell.span} className="print-course-cell">
                              <div className="print-course-name">{cell.textLines[0]}</div>
                              <div className="print-course-detail">{cell.textLines[1]}</div>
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
              <span>打印时间：{printDate}</span>
            </div>
          </div>
        </div>

        <div className="result-section" style={{ borderBottom: 'none', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn-crimson" onClick={() => onRestart('story')}>
            再玩一局 · 完整 8 幕剧情
          </button>
          <button type="button" className="btn-primary" onClick={() => onRestart('speedrun')}>
            挑战 · 纯抢选极限模式
          </button>
          <button type="button" className="btn-ghost" onClick={handleCopy}>
            {copied ? '✅ 已复制战报文本！' : '📋 复制战报分享文案'}
          </button>
        </div>
      </div>
    </div>
  );
};
