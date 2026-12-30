import React, { useMemo } from 'react';
import { ChallengeGoalId, Course, Enrollment } from '../types';
import { CHALLENGE_GOALS, evaluateChallengeGoal } from '../data/challenges';
import { useDraggableWindow } from '../utils/useDraggableWindow';

interface NotepadWindowProps {
  goalId: ChallengeGoalId;
  enrollments: Enrollment[];
  courses: Course[];
  notes: string;
  onNotesChange: (next: string) => void;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
}

export const NotepadWindow: React.FC<NotepadWindowProps> = ({
  goalId,
  enrollments,
  courses,
  notes,
  onNotesChange,
  onClose,
  zIndex,
  onFocus,
}) => {
  const goalDef = CHALLENGE_GOALS.find((g) => g.id === goalId) ?? CHALLENGE_GOALS[0];
  const evaluation = evaluateChallengeGoal(goalId, enrollments, courses);
  const initialPos = useMemo(
    () => ({
      x: Math.max(16, (typeof window !== 'undefined' ? window.innerWidth : 1280) - 376),
      y: 72,
    }),
    []
  );
  const { pos, isDragging, handleMouseDown } = useDraggableWindow(initialPos, {
    width: 360,
    height: 300,
  });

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

      <div className="notepad-menubar">
        <span>文件(F)</span>
        <span>编辑(E)</span>
        <span>格式(O)</span>
        <span>查看(V)</span>
        <span>帮助(H)</span>
      </div>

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
    </section>
  );
};
