import React, { useMemo, useState } from 'react';
import { ChallengeGoalId, Course, Enrollment, PlayerRole, Section } from '../types';
import { CHALLENGE_GOALS, evaluateChallengeGoal } from '../data/challenges';
import { countEarlyEightSlots, hasTimeOverlap } from '../utils/schedule';
import { useDraggableWindow } from '../utils/useDraggableWindow';

type NotepadTab = 'memo' | 'wishlist' | 'preview';

interface NotepadWindowProps {
  goalId: ChallengeGoalId;
  enrollments: Enrollment[];
  courses: Course[];
  notes: string;
  onNotesChange: (next: string) => void;
  wishlistSectionIds?: string[];
  onRemoveWishlist?: (sectionId: string) => void;
  onClearWishlist?: () => void;
  onJumpToPortal?: (sectionId: string) => void;
  role?: PlayerRole;
  onSyncWishlistToScript?: (sectionIds: string[]) => void;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
}

const DAYS = ['一', '二', '三', '四', '五'];

export const NotepadWindow: React.FC<NotepadWindowProps> = ({
  goalId,
  enrollments,
  courses,
  notes,
  onNotesChange,
  wishlistSectionIds = [],
  onRemoveWishlist,
  onClearWishlist,
  onJumpToPortal,
  role = 'manual',
  onSyncWishlistToScript,
  onClose,
  zIndex,
  onFocus,
}) => {
  const [tab, setTab] = useState<NotepadTab>('memo');
  const goalDef = CHALLENGE_GOALS.find((g) => g.id === goalId) ?? CHALLENGE_GOALS[0];
  const evaluation = evaluateChallengeGoal(goalId, enrollments, courses);
  const initialPos = useMemo(
    () => ({
      x: Math.max(16, (typeof window !== 'undefined' ? window.innerWidth : 1280) - 416),
      y: 72,
    }),
    []
  );
  const { pos, isDragging, handleMouseDown } = useDraggableWindow(initialPos, {
    width: 400,
    height: 380,
  });

  const sectionLookup = useMemo(() => {
    const map = new Map<string, { course: Course; section: Section }>();
    for (const c of courses) {
      for (const s of c.sections) {
        map.set(s.id, { course: c, section: s });
      }
    }
    return map;
  }, [courses]);

  const enrolledItems = useMemo(
    () =>
      enrollments
        .map((e) => sectionLookup.get(e.sectionId))
        .filter((x): x is { course: Course; section: Section } => Boolean(x)),
    [enrollments, sectionLookup]
  );

  const wishlistItems = useMemo(
    () =>
      wishlistSectionIds
        .map((id) => sectionLookup.get(id))
        .filter((x): x is { course: Course; section: Section } => Boolean(x)),
    [wishlistSectionIds, sectionLookup]
  );

  const combinedEnrollments: Enrollment[] = useMemo(() => {
    const out = [...enrollments];
    const usedCourses = new Set(enrollments.map((e) => e.courseId));
    for (const w of wishlistItems) {
      if (usedCourses.has(w.course.id)) continue;
      usedCourses.add(w.course.id);
      out.push({
        sectionId: w.section.id,
        courseId: w.course.id,
        status: 'pending',
        round: 'wishlist',
      });
    }
    return out;
  }, [enrollments, wishlistItems]);

  const combinedEval = useMemo(
    () => evaluateChallengeGoal(goalId, combinedEnrollments, courses),
    [goalId, combinedEnrollments, courses]
  );

  const combinedItems = useMemo(
    () =>
      combinedEnrollments
        .map((e) => sectionLookup.get(e.sectionId))
        .filter((x): x is { course: Course; section: Section } => Boolean(x)),
    [combinedEnrollments, sectionLookup]
  );
  const combinedCredits = combinedItems.reduce((s, x) => s + x.course.credits, 0);
  const combinedAvg =
    combinedItems.length > 0
      ? combinedItems.reduce((s, x) => s + x.section.review.rating, 0) / combinedItems.length
      : 0;
  const combinedEarly8 = countEarlyEightSlots(combinedItems);

  const previewGrid = useMemo(() => {
    const map = new Map<string, { labels: string[]; hasEnrolled: boolean; hasWish: boolean; conflict: boolean }>();
    const add = (item: { course: Course; section: Section }, kind: 'enrolled' | 'wish') => {
      const label = item.section.teacher.slice(0, 3);
      for (const slot of item.section.timeSlots) {
        if (slot.day < 1 || slot.day > 5) continue;
        for (let p = slot.start; p <= Math.min(13, slot.end); p += 1) {
          const key = `${slot.day}-${p}`;
          const cur = map.get(key) ?? { labels: [], hasEnrolled: false, hasWish: false, conflict: false };
          if (!cur.labels.includes(label)) cur.labels.push(label);
          if (kind === 'enrolled') cur.hasEnrolled = true;
          else cur.hasWish = true;
          if (cur.labels.length > 1) cur.conflict = true;
          map.set(key, cur);
        }
      }
    };
    for (const item of enrolledItems) add(item, 'enrolled');
    for (const item of wishlistItems) {
      if (enrollments.some((e) => e.sectionId === item.section.id)) continue;
      add(item, 'wish');
    }
    return map;
  }, [enrolledItems, wishlistItems, enrollments]);

  return (
    <section
      className={`win-float-window notepad-win ${isDragging ? 'dragging' : ''}`}
      style={{ left: pos.x, top: pos.y, zIndex }}
      aria-label="记事本 - 选课计划.txt"
      onMouseDown={onFocus}
    >
      <div className="win-float-titlebar notepad-titlebar" onMouseDown={handleMouseDown}>
        <div className="win-float-title">
          <span>📝</span>
          <span>选课计划.txt - 记事本</span>
        </div>
        <div className="win-float-ctrls light">
          <button type="button" title="最小化" aria-label="最小化记事本" onClick={onClose}>
            —
          </button>
          <button type="button" className="close" title="关闭" aria-label="关闭记事本" onClick={onClose}>
            ×
          </button>
        </div>
      </div>

      <div className="notepad-tabs">
        <button
          type="button"
          className={tab === 'memo' ? 'active' : ''}
          onClick={() => setTab('memo')}
        >
          目标与备忘
        </button>
        <button
          type="button"
          className={tab === 'wishlist' ? 'active' : ''}
          onClick={() => setTab('wishlist')}
        >
          备选清单 ({wishlistItems.length})
        </button>
        <button
          type="button"
          className={tab === 'preview' ? 'active' : ''}
          onClick={() => setTab('preview')}
        >
          预排周课表
        </button>
      </div>

      {tab === 'memo' && (
        <>
          <div className="notepad-checklist-box">
            <div className="notepad-goal-hdr">
              <strong>当前目标：{goalDef.name}</strong>
              <span className={`notepad-goal-status ${evaluation.passed ? 'done' : ''}`}>
                {evaluation.passed ? '已达成 ✓' : '进行中'}
              </span>
            </div>
            <div className="notepad-goal-desc">{goalDef.description}</div>
            <ul className="notepad-check-list">
              {evaluation.checklist.map((item) => (
                <li key={item.label} className={item.done ? 'done' : ''}>
                  <span className="notepad-mark">{item.done ? '[✓]' : '[ ]'}</span>
                  <span className="notepad-item-lbl">{item.label}</span>
                  <span className="notepad-item-det">{item.detail}</span>
                </li>
              ))}
            </ul>
          </div>

          <textarea
            className="notepad-textarea"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="在这里记下你的选课顺位、备用老师、早八避雷备忘..."
          />

          <div className="notepad-statusbar">
            <span>第 {notes.split('\n').length} 行，{notes.length} 字符</span>
            <span>UTF-8 · 实时保存</span>
          </div>
        </>
      )}

      {tab === 'wishlist' && (
        <div className="notepad-wishlist-pane">
          <div className="notepad-preview-bar">
            <span>
              合并预计：<strong>{combinedCredits.toFixed(1)}</strong> 学分 · 均分{' '}
              <strong>{combinedAvg.toFixed(2)}</strong> · 早八 <strong>{combinedEarly8}</strong> 节
            </span>
            {goalId !== 'free' && (
              <span className={`notepad-goal-status ${combinedEval.passed ? 'done' : ''}`}>
                {combinedEval.passed ? '可达成目标 ✓' : '未满目标'}
              </span>
            )}
          </div>

          <div className="notepad-wishlist-scroll">
            {wishlistItems.length === 0 ? (
              <div className="notepad-empty">
                暂无备选课程。前往「SJTU选课社区」课程详情点击「★ 加入备选清单」即可同步到这里！
              </div>
            ) : (
              wishlistItems.map(({ course, section }) => {
                const isEnrolledSameSec = enrollments.some((e) => e.sectionId === section.id);
                const isEnrolledSameCourse =
                  !isEnrolledSameSec && enrollments.some((e) => e.courseId === course.id);
                const conflictEnrolled =
                  !isEnrolledSameSec &&
                  enrolledItems.some(
                    (it) => it.course.id !== course.id && hasTimeOverlap(it.section, section)
                  );
                const conflictWish =
                  !isEnrolledSameSec &&
                  wishlistItems.some(
                    (it) => it.section.id !== section.id && hasTimeOverlap(it.section, section)
                  );

                const statusLabel = isEnrolledSameSec
                  ? { text: '已选', cls: 'ok' }
                  : isEnrolledSameCourse
                  ? { text: '已选同课', cls: 'ok' }
                  : conflictEnrolled
                  ? { text: '与已选冲突', cls: 'err' }
                  : conflictWish
                  ? { text: '备选间冲突', cls: 'warn' }
                  : { text: '无冲突', cls: 'clean' };

                return (
                  <div key={section.id} className="notepad-wish-card">
                    <div className="notepad-wish-top">
                      <strong>
                        {course.name}（{section.teacher}）
                      </strong>
                      <span className={`notepad-wish-tag ${statusLabel.cls}`}>
                        {statusLabel.text}
                      </span>
                    </div>
                    <div className="notepad-wish-meta">
                      {course.credits.toFixed(1)} 学分 · {section.review.rating.toFixed(1)}分 ·{' '}
                      {section.timeText}
                    </div>
                    <div className="notepad-wish-actions">
                      {onJumpToPortal && (
                        <button
                          type="button"
                          className="notepad-mini-btn primary"
                          onClick={() => onJumpToPortal(section.id)}
                        >
                          去抢课
                        </button>
                      )}
                      {onRemoveWishlist && (
                        <button
                          type="button"
                          className="notepad-mini-btn"
                          onClick={() => onRemoveWishlist(section.id)}
                        >
                          移除
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="notepad-wishlist-ftr">
            {role === 'scripter' && onSyncWishlistToScript && wishlistItems.length > 0 && (
              <button
                type="button"
                className="notepad-mini-btn primary"
                onClick={() => onSyncWishlistToScript(wishlistItems.map((w) => w.section.id))}
              >
                一键导入脚本
              </button>
            )}
            {onClearWishlist && wishlistItems.length > 0 && (
              <button type="button" className="notepad-mini-btn" onClick={onClearWishlist}>
                清空备选
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'preview' && (
        <div className="notepad-preview-pane">
          <div className="notepad-legend">
            <span className="nl-chip enrolled">已选</span>
            <span className="nl-chip wish">备选</span>
            <span className="nl-chip conflict">冲突</span>
          </div>
          <div className="notepad-mini-scroll">
            <table className="notepad-mini-grid">
              <thead>
                <tr>
                  <th style={{ width: 24 }}>节</th>
                  {DAYS.map((d) => (
                    <th key={d}>{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 13 }, (_, i) => i + 1).map((p) => (
                  <tr key={p}>
                    <td className="nmg-period">{p}</td>
                    {[1, 2, 3, 4, 5].map((d) => {
                      const cell = previewGrid.get(`${d}-${p}`);
                      if (!cell) return <td key={d} />;
                      const cls = cell.conflict
                        ? 'nmg-conflict'
                        : cell.hasEnrolled
                        ? 'nmg-enrolled'
                        : 'nmg-wish';
                      return (
                        <td key={d} className={cls} title={cell.labels.join(' / ')}>
                          {cell.conflict ? '冲突' : cell.labels.join('/')}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
