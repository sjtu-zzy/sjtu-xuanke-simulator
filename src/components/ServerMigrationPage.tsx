import React from 'react';

interface ServerMigrationPageProps {
  countdown: number;
  refreshing: boolean;
  onRefresh: () => void;
}

export const ServerMigrationPage: React.FC<ServerMigrationPageProps> = ({
  countdown,
  refreshing,
  onRefresh,
}) => {
  return (
    <div className="mig-shell">
      <div className="mig-card">
        <div className="mig-pill">
          <span className="mig-pill-dot" aria-hidden="true" />
          <span>迁移进行中</span>
        </div>

        <div className="mig-icon-wrap" aria-hidden="true">
          <svg width="96" height="58" viewBox="0 0 96 58" fill="none">
            <rect x="6" y="8" width="28" height="40" rx="4" fill="#f3f4f6" stroke="#cbd5e1" strokeWidth="1.8" />
            <rect x="11" y="14" width="18" height="7" rx="1.5" fill="#fff" stroke="#cbd5e1" strokeWidth="1.2" />
            <circle cx="14.5" cy="17.5" r="1.2" fill="#94a3b8" />
            <rect x="11" y="25" width="18" height="7" rx="1.5" fill="#fff" stroke="#cbd5e1" strokeWidth="1.2" />
            <circle cx="14.5" cy="28.5" r="1.2" fill="#94a3b8" />
            <rect x="11" y="36" width="18" height="7" rx="1.5" fill="#fff" stroke="#cbd5e1" strokeWidth="1.2" />
            <circle cx="14.5" cy="39.5" r="1.2" fill="#94a3b8" />

            <path
              d="M39 28H56M56 28L51.5 23.5M56 28L51.5 32.5"
              stroke="#3b82f6"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            <rect x="62" y="8" width="28" height="40" rx="4" fill="#eff6ff" stroke="#60a5fa" strokeWidth="1.8" />
            <rect x="67" y="14" width="18" height="7" rx="1.5" fill="#fff" stroke="#93c5fd" strokeWidth="1.2" />
            <circle cx="70.5" cy="17.5" r="1.2" fill="#2563eb" />
            <rect x="67" y="25" width="18" height="7" rx="1.5" fill="#fff" stroke="#93c5fd" strokeWidth="1.2" />
            <circle cx="70.5" cy="28.5" r="1.2" fill="#2563eb" />
            <rect x="67" y="36" width="18" height="7" rx="1.5" fill="#fff" stroke="#93c5fd" strokeWidth="1.2" />
            <circle cx="70.5" cy="39.5" r="1.2" fill="#2563eb" />

            <line x1="12" y1="54" x2="84" y2="54" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>

        <h1 className="mig-title">服务器正在迁移中</h1>
        <p className="mig-desc">
          我们正在搬迁系统与数据，以提供更稳定的服务。
          <br />
          迁移完成后页面将自动恢复，感谢您的耐心等待。
        </p>

        <div className="mig-progress-track" role="progressbar" aria-label="服务器迁移进度">
          <div className="mig-progress-bar" />
        </div>

        <button
          type="button"
          className="mig-refresh-btn"
          disabled={refreshing}
          onClick={onRefresh}
        >
          {refreshing ? '刷新中...' : '立即刷新'}
        </button>

        <div className="mig-countdown">{countdown} 秒后自动重新加载</div>
      </div>
    </div>
  );
};
