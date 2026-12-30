import React, { useState } from 'react';
import { BrowserTabId, SystemNotificationItem } from '../types';

interface WindowsTaskbarProps {
  clockDate: string;
  clockTime: string;
  actionLabel?: string;
  actionDisabled?: boolean;
  notifications: SystemNotificationItem[];
  onNotificationClick: (targetTab?: BrowserTabId) => void;
  onMarkAllRead: () => void;
  onAction?: () => void;
  onOpenTutorial?: () => void;
  onBackToStart: () => void;
  speedrunSecondsLeft: number | null;
}

export const WindowsTaskbar: React.FC<WindowsTaskbarProps> = ({
  clockDate,
  clockTime,
  actionLabel,
  actionDisabled,
  notifications,
  onNotificationClick,
  onMarkAllRead,
  onAction,
  onOpenTutorial,
  onBackToStart,
  speedrunSecondsLeft,
}) => {
  const [imeMode, setImeMode] = useState<'中' | '英'>('中');
  const [panelOpen, setPanelOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <footer className="win-taskbar">
      <div className="taskbar-left">
        <span className="win-logo" aria-hidden="true">
          ⊞
        </span>
        <span className="taskbar-app-pill">Google Chrome</span>
        {actionLabel && onAction && (
          <button
            type="button"
            id="tour-advance"
            className="taskbar-advance-btn"
            disabled={actionDisabled}
            onClick={onAction}
          >
            {actionLabel}
          </button>
        )}
        {speedrunSecondsLeft !== null && (
          <span className={`taskbar-countdown ${speedrunSecondsLeft <= 15 ? 'urgent' : ''}`}>
            {speedrunSecondsLeft}s
          </span>
        )}
      </div>

      <div className="taskbar-right">
        {onOpenTutorial && (
          <button type="button" className="taskbar-link" onClick={onOpenTutorial}>
            教程
          </button>
        )}
        <button type="button" className="taskbar-link" onClick={onBackToStart}>
          返回开始页
        </button>

        <button
          type="button"
          className="taskbar-tray-btn"
          title="切换输入法"
          onClick={() => setImeMode((m) => (m === '中' ? '英' : '中'))}
        >
          {imeMode}
        </button>
        <span className="taskbar-tray-icon" aria-hidden="true" title="校园网已连接">
          📶
        </span>
        <span className="taskbar-tray-icon" aria-hidden="true" title="音量：100%">
          🔊
        </span>

        <div className="taskbar-clock">
          <div>{clockTime}</div>
          <div>{clockDate}</div>
        </div>

        <button
          type="button"
          className={`taskbar-bell-btn ${panelOpen ? 'active' : ''}`}
          title="通知中心"
          aria-label="通知中心"
          onClick={() => setPanelOpen((v) => !v)}
        >
          <span>🔔</span>
          {unreadCount > 0 && <span className="taskbar-bell-badge">{unreadCount}</span>}
        </button>
      </div>

      {panelOpen && (
        <div className="win-notif-center" role="region" aria-label="通知中心">
          <div className="win-notif-hdr">
            <strong>通知中心</strong>
            <div style={{ display: 'flex', gap: 10 }}>
              {unreadCount > 0 && (
                <button type="button" className="win-notif-act" onClick={onMarkAllRead}>
                  全部已读
                </button>
              )}
              <button
                type="button"
                className="win-notif-act"
                onClick={() => setPanelOpen(false)}
              >
                收起
              </button>
            </div>
          </div>
          <div className="win-notif-list">
            {notifications.length === 0 ? (
              <div className="win-notif-empty">暂无新通知</div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`win-notif-card ${item.read ? 'read' : ''}`}
                  onClick={() => {
                    onNotificationClick(item.targetTab);
                    setPanelOpen(false);
                  }}
                >
                  <div className="win-notif-card-top">
                    <strong>{item.title}</strong>
                    <span>{item.time}</span>
                  </div>
                  <div className="win-notif-card-body">{item.body}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </footer>
  );
};
