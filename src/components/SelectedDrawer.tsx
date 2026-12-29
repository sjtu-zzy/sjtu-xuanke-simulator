import React, { useState } from 'react';
import { Enrollment } from '../types';
import { findSection } from '../data/courses';

interface SelectedDrawerProps {
  enrollments: Enrollment[];
  canDropEnrolled: boolean;
  readOnly?: boolean;
  onRequestDrop: (sectionId: string) => void;
}

const DAYS = ['一', '二', '三', '四', '五'];

export const SelectedDrawer: React.FC<SelectedDrawerProps> = ({
  enrollments,
  canDropEnrolled,
  readOnly,
  onRequestDrop,
}) => {
  const [open, setOpen] = useState(true);
  const [showGrid, setShowGrid] = useState(false);

  const items = enrollments
    .map((e) => {
      const found = findSection(e.sectionId);
      if (!found) return null;
      return { enrollment: e, course: found.course, section: found.section };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const totalCredits = items.reduce((sum, x) => sum + x.course.credits, 0);
  const enrolledCount = items.filter((x) => x.enrollment.status === 'enrolled').length;
  const pendingCount = items.length - enrolledCount;

  const cellMap = new Map<string, { label: string; pending: boolean }>();
  for (const item of items) {
    for (const slot of item.section.timeSlots) {
      for (let p = slot.start; p <= slot.end; p++) {
        cellMap.set(`${slot.day}-${p}`, {
          label: item.section.teacher,
          pending: item.enrollment.status === 'pending',
        });
      }
    }
  }

  if (!open) {
    return (
      <div id="tour-drawer" className="drawer-collapsed-handle" onClick={() => setOpen(true)}>
        <span>选课信息</span>
        <span className="handle-count">已选 {items.length}</span>
      </div>
    );
  }

  return (
    <aside id="tour-drawer" className="drawer">
      <div className="drawer-hdr">
        <span>选课信息（已选 {items.length}）</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="hdr-btn"
            style={{ padding: '1px 6px', fontSize: 11 }}
            onClick={() => setShowGrid((v) => !v)}
          >
            {showGrid ? '收起课表' : '展开课表'}
          </button>
          <button
            type="button"
            className="hdr-btn"
            style={{ padding: '1px 6px', fontSize: 11 }}
            onClick={() => setOpen(false)}
            title="折叠抽屉"
          >
            »
          </button>
        </div>
      </div>

      <div className="drawer-body">
        <div className="drawer-stat">
          <span>
            已选学分：<strong>{totalCredits.toFixed(1)}</strong> / 50
          </span>
          <span>
            已选上 {enrolledCount} · 待筛选 {pendingCount}
          </span>
        </div>

        {showGrid && (
          <table className="tt-table">
            <thead>
              <tr>
                <th style={{ width: 26 }}>节</th>
                {DAYS.map((d) => (
                  <th key={d}>{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 13 }, (_, i) => i + 1).map((period) => (
                <tr key={period}>
                  <td style={{ background: '#f5f7fa', fontWeight: 600 }}>{period}</td>
                  {[1, 2, 3, 4, 5].map((day) => {
                    const hit = cellMap.get(`${day}-${period}`);
                    if (!hit) return <td key={day} />;
                    return (
                      <td
                        key={day}
                        className={`tt-cell-filled ${hit.pending ? 'pending' : ''}`}
                        title={hit.label}
                      >
                        {hit.label.slice(0, 3)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {items.length === 0 ? (
          <div style={{ color: '#6b7682', textAlign: 'center', padding: '18px 8px', fontSize: 12 }}>
            当前尚未选择任何课程，快去左侧点击「选课」吧！
          </div>
        ) : (
          items.map(({ enrollment, course, section }) => {
            const locked = readOnly || (enrollment.status === 'enrolled' && !canDropEnrolled);
            return (
              <div key={section.id} className={`selected-item ${enrollment.status}`}>
                <div className="selected-item-top">
                  <span>
                    ({course.code}) {course.name}
                  </span>
                  <span className={`mini-status ${enrollment.status}`}>
                    {enrollment.status === 'enrolled' ? '已选上' : '待筛选'}
                  </span>
                </div>
                <div className="selected-item-meta">
                  <div>
                    教师：{section.teacher} · {section.review.rating.toFixed(1)}分 · {course.credits.toFixed(1)}学分
                  </div>
                  <div>时间：{section.timeText}</div>
                </div>
                <div style={{ marginTop: 4, textAlign: 'right' }}>
                  {locked ? (
                    <span style={{ fontSize: 11, color: '#1e7e34', fontWeight: 600 }}>
                      {readOnly ? '修复期只读' : '已锁定'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn-drop"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => onRequestDrop(section.id)}
                    >
                      退选
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
