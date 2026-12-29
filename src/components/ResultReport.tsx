import React, { useState } from 'react';
import { Enrollment, GameMode, GameStats } from '../types';
import { COURSES, findSection } from '../data/courses';

interface ResultReportProps {
  mode: GameMode;
  enrollments: Enrollment[];
  stats: GameStats;
  onRestart: (newMode: GameMode) => void;
}

const DAYS = ['一', '二', '三', '四', '五'];

export const ResultReport: React.FC<ResultReportProps> = ({
  mode,
  enrollments,
  stats,
  onRestart,
}) => {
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
  const early8Count = items.filter((x) =>
    x.section.timeSlots.some((slot) => slot.start <= 2)
  ).length;
  const lowRatingCount = items.filter((x) => x.section.review.rating < 2.5).length;

  const majorDone = COURSES.filter((c) => c.category === 'major').filter((c) =>
    items.some((x) => x.course.id === c.id)
  ).length;
  const peDone = items.some((x) => x.course.category === 'pe');
  const genEdDone = items.some((x) => x.course.category === 'gened');

  const elapsedSec = Math.max(1, Math.round((stats.endTime - stats.startTime) / 1000));

  let title = '选课幸存者';
  let subtitle = '不管怎么说，好歹是排出了能上学的课表！';
  if (majorDone === 5 && peDone && avgRating >= 4.4 && lowRatingCount === 0) {
    title = '交大天选欧皇 · 抢课真神';
    subtitle = '神仙班全拿、零雷课，你就是 20:45 土豆服务器也拦不住的人！';
  } else if (majorDone >= 4 && peDone && avgRating >= 3.8) {
    title = '海选博弈大师 · 稳健赢家';
    subtitle = '精准判断中签率与兜底班，学分与口碑双丰收。';
  } else if (lowRatingCount >= 2) {
    title = '地狱课程鉴赏家';
    subtitle = '华强、范志毅、宇将军齐聚一堂，祝你下学期心态稳健！';
  } else if (majorDone < 3) {
    title = '退改选捡漏候补生';
    subtitle = '没关系，开学第一周总有大善人退课放出名额的…大概吧。';
  }

  const achievements: string[] = [];
  if (stats.crashCount > 0) achievements.push(`🥔 土豆服务器幸存者（遭遇 ${stats.crashCount} 次炸服）`);
  if (stats.rateLimitCount > 0) achievements.push(`🚨 疑似脚本哥（触发 ${stats.rateLimitCount} 次风控）`);
  if (stats.kickoutCount > 0) achievements.push(`🔁 kickout=1 老熟人（被踢 ${stats.kickoutCount} 次）`);
  if (stats.f12Switched) achievements.push('🛠️ F12 二创大师');
  if (lowRatingCount === 0 && items.length >= 5) achievements.push('🛡️ 零雷避坑达人');
  if (items.some((x) => x.section.teacher === '马保国')) achievements.push('⚡ 讲武德：拿到混元太极');
  if (items.some((x) => x.section.teacher === '孙笑川')) achievements.push('🇯🇵 抽象日语带带大师兄');
  if (items.some((x) => x.section.teacher === '张雪峰')) achievements.push('🏃 边跑边报志愿');
  if (early8Count >= 3) achievements.push(`⏰ 早八特种兵（${early8Count} 门早八）`);
  if (achievements.length === 0) achievements.push('🎓 佛系选课体验官');

  const cellMap = new Map<string, string>();
  for (const item of items) {
    for (const slot of item.section.timeSlots) {
      for (let p = slot.start; p <= slot.end; p++) {
        cellMap.set(`${slot.day}-${p}`, `${item.course.name.slice(0, 4)}(${item.section.teacher})`);
      }
    }
  }

  const shareText = [
    `【SJTU 抢课模拟器战报】`,
    `模式：${mode === 'story' ? '完整剧情模式' : '纯抢选极限模式'}`,
    `称号：${title}`,
    `课表：${items.length} 门 / ${totalCredits.toFixed(1)} 学分 | 社区均分 ${avgRating.toFixed(2)}/5.0`,
    `必修 ${majorDone}/5 · 体育 ${peDone ? '已选' : '未选'} · 通识 ${genEdDone ? '已选' : '未选'} · 用时 ${elapsedSec}s`,
    `成就：${achievements.join('、')}`,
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

  return (
    <div className="result-shell">
      <div className="result-card">
        <div className="result-hero">
          <div style={{ fontSize: 12, opacity: 0.88, marginBottom: 6 }}>
            {mode === 'story' ? '完整剧情模式 · 跨年夜抢选结束' : '纯抢选极限模式 · 90秒挑战结束'}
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
            <div className="metric-val">{majorDone}/5</div>
            <div className="metric-lbl">主修完成进度</div>
          </div>
          <div className="metric-box">
            <div className="metric-val">{early8Count}</div>
            <div className="metric-lbl">早八课程数</div>
          </div>
          <div className="metric-box">
            <div className="metric-val">{stats.lotteryWon}/{stats.lotteryWon + stats.lotteryLost}</div>
            <div className="metric-lbl">海选中签次数</div>
          </div>
          <div className="metric-box">
            <div className="metric-val">{elapsedSec}s</div>
            <div className="metric-lbl">本局总用时</div>
          </div>
        </div>

        <div className="result-section">
          <h3 style={{ margin: '0 0 10px' }}>成就徽章</h3>
          <div className="ach-grid">
            {achievements.map((a) => (
              <span key={a} className="ach-badge">
                {a}
              </span>
            ))}
          </div>
        </div>

        <div className="result-section">
          <h3 style={{ margin: '0 0 10px' }}>最终课表（共 {items.length} 门）</h3>
          {items.length === 0 ? (
            <div style={{ color: '#6b7682' }}>一门课也没选上，教务处已为你预留“下学期重修席位”（误）。</div>
          ) : (
            <div className="table-scroll">
              <table className="tt-table" style={{ fontSize: 11.5 }}>
                <thead>
                  <tr>
                    <th style={{ width: 42 }}>节次</th>
                    {DAYS.map((d) => (
                      <th key={d}>星期{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 13 }, (_, i) => i + 1).map((period) => (
                    <tr key={period}>
                      <td style={{ background: '#f5f7fa', fontWeight: 600 }}>{period}</td>
                      {[1, 2, 3, 4, 5].map((day) => {
                        const text = cellMap.get(`${day}-${period}`);
                        return (
                          <td
                            key={day}
                            className={text ? 'tt-cell-filled' : ''}
                            style={{ height: 26, fontSize: 10.5 }}
                          >
                            {text ?? ''}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="result-section" style={{ borderBottom: 'none', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn-crimson" onClick={() => onRestart('story')}>
            再玩一局 · 完整剧情模式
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
