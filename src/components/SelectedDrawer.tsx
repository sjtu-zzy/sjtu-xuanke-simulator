import React, { useState } from 'react';
import { Enrollment } from '../types';
import { findSection } from '../data/courses';

interface SelectedDrawerProps {
  enrollments: Enrollment[];
  canDropEnrolled: boolean;
  readOnly?: boolean;
  onRequestDrop: (sectionId: string) => void;
  onOpenTimetableModal: () => void;
}

export const SelectedDrawer: React.FC<SelectedDrawerProps> = ({
  enrollments,
  canDropEnrolled,
  readOnly,
  onRequestDrop,
  onOpenTimetableModal,
}) => {
  const [open, setOpen] = useState(false);

  const items = enrollments
    .map((e) => {
      const f = findSection(e.sectionId);
      return f ? { enrollment: e, course: f.course, section: f.section } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const totalCredits = items.reduce((sum, x) => sum + x.course.credits, 0);
  const pendingCount = items.filter((x) => x.enrollment.status === 'pending').length;

  return (
    <div className={`zf-float-drawer ${open ? 'open' : ''}`}>
      <button
        type="button"
        className="zf-drawer-tab"
        onClick={() => setOpen((v) => !v)}
      >
        <span>选课信息</span>
        <span className="zf-drawer-cnt">已选 {items.length}</span>
      </button>

      {open && (
        <div className="zf-drawer-panel">
          <div className="zf-drawer-hdr">
            <span>
              已选学分：<strong>{totalCredits.toFixed(1)}</strong>
              {pendingCount > 0 && (
                <span style={{ color: '#8a6d3b', marginLeft: 6, fontSize: 11.5 }}>
                  （含 {pendingCount} 门待筛选）
                </span>
              )}
            </span>
            <button type="button" className="zf-op-btn pick" onClick={onOpenTimetableModal}>
              查看课表
            </button>
          </div>
          <div className="zf-drawer-list">
            {items.length === 0 ? (
              <div className="zf-drawer-empty">暂未选择课程</div>
            ) : (
              items.map(({ enrollment, course, section }) => {
                const locked = readOnly || (enrollment.status === 'enrolled' && !canDropEnrolled);
                return (
                  <div key={section.id} className="zf-drawer-item">
                    <div className="zf-drawer-item-top">
                      <span>
                        ({course.code}) {course.name}
                      </span>
                      <span
                        className={`zf-status-tag ${enrollment.status}`}
                      >
                        {enrollment.status === 'enrolled' ? '已选上' : '待筛选'}
                      </span>
                    </div>
                    <div className="zf-drawer-item-meta">
                      {section.teacher} · {course.credits.toFixed(1)}学分 · {section.timeText}
                    </div>
                    {!locked && (
                      <div style={{ textAlign: 'right', marginTop: 4 }}>
                        <button
                          type="button"
                          className="zf-op-btn drop"
                          onClick={() => onRequestDrop(section.id)}
                        >
                          退选
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
