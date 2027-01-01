import React, { useState } from 'react';
import { StudentProfile } from '../types';

interface DegradedPortalHomeProps {
  profile: StudentProfile;
  enrolledCount: number;
  onEnterXuanke: () => void;
  onOpenTimetable: () => void;
}

export const DegradedPortalHome: React.FC<DegradedPortalHomeProps> = ({
  profile,
  enrolledCount,
  onEnterXuanke,
  onOpenTimetable,
}) => {
  const [showStatus, setShowStatus] = useState(false);

  return (
    <div className="deg-shell">
      <div className="zf-red-hdr">
        <div className="zf-red-hdr-left">
          <span className="zf-sys-name">海上浇透大学教学信息服务网</span>
          <span className="zf-sys-sub">高并发降级入口</span>
        </div>
        <div className="zf-red-hdr-right">{profile.name}</div>
      </div>

      <main className="deg-main">
        <section className="deg-card" aria-label="核心选课入口">
          <p className="deg-notice">当前为高并发降级模式，仅保留核心选课入口</p>

          <div className="deg-btn-row">
            <button
              type="button"
              className="deg-circle-btn"
              onClick={onOpenTimetable}
            >
              <span className="deg-circle-icon" aria-hidden="true">📅</span>
              <span className="deg-circle-label">个人课表查询</span>
            </button>

            <button
              type="button"
              className="deg-circle-btn primary"
              onClick={onEnterXuanke}
            >
              <span className="deg-circle-icon" aria-hidden="true">🎯</span>
              <span className="deg-circle-label">自主选课</span>
            </button>

            <button
              type="button"
              className={`deg-circle-btn ${showStatus ? 'checked' : ''}`}
              onClick={() => setShowStatus((v) => !v)}
            >
              <span className="deg-circle-icon" aria-hidden="true">📋</span>
              <span className="deg-circle-label">选课情况查询</span>
            </button>
          </div>

          {showStatus && (
            <div className="deg-status-banner" role="status">
              当前已选 <strong>{enrolledCount}</strong> 门课程，请点击「自主选课」继续抢选
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
