import React, { useState } from 'react';
import { BrowserTabId, DesktopWindowId, PlayerRole, SystemNotificationItem } from '../types';

export type { DesktopWindowId };

interface WindowsTaskbarProps {
  clockDate: string;
  clockTime: string;
  role: PlayerRole;
  openWindows: Record<DesktopWindowId, boolean>;
  onToggleWindow: (win: DesktopWindowId) => void;
  chatUnread: number;
  mailUnread?: number;
  scriptRunning: boolean;
  goalPassed?: boolean;
  actionLabel?: string;
  actionDisabled?: boolean;
  notifications: SystemNotificationItem[];
  onNotificationClick: (targetTab?: BrowserTabId) => void;
  onMarkAllRead: () => void;
  onAction?: () => void;
  onOpenTutorial?: () => void;
  onBackToStart: () => void;
  speedrunSecondsLeft: number | null;
  muted?: boolean;
  onToggleMute?: () => void;
  usingHotspot?: boolean;
}

export const WindowsTaskbar: React.FC<WindowsTaskbarProps> = ({
  clockDate,
  clockTime,
  role,
  openWindows,
  onToggleWindow,
  chatUnread,
  mailUnread = 0,
  scriptRunning,
  goalPassed = false,
  actionLabel,
  actionDisabled,
  notifications,
  onNotificationClick,
  onMarkAllRead,
  onAction,
  onOpenTutorial,
  onBackToStart,
  speedrunSecondsLeft,
  muted = false,
  onToggleMute,
  usingHotspot = false,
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
        <button
          type="button"
          className={`taskbar-app-btn ${openWindows.chat ? 'active' : ''}`}
          onClick={() => onToggleWindow('chat')}
        >
          <span>💬</span>
          <span>选课交流群</span>
          {chatUnread > 0 && <span className="taskbar-pill-badge">{chatUnread > 99 ? '99+' : chatUnread}</span>}
        </button>
        <button
          type="button"
          className={`taskbar-app-btn ${openWindows.notepad ? 'active' : ''}`}
          onClick={() => onToggleWindow('notepad')}
        >
          <span>📝</span>
          <span>记事本</span>
          {goalPassed && <span className="taskbar-pill-dot ok" title="挑战目标已达成" />}
        </button>
        <button
          type="button"
          className={`taskbar-app-btn ${openWindows.mail ? 'active' : ''}`}
          onClick={() => onToggleWindow('mail')}
        >
          <span>📧</span>
          <span>交大邮箱</span>
          {mailUnread > 0 && <span className="taskbar-pill-badge">{mailUnread > 99 ? '99+' : mailUnread}</span>}
        </button>
        {role === 'scripter' && (
          <button
            type="button"
            className={`taskbar-app-btn script ${openWindows.script ? 'active' : ''}`}
            onClick={() => onToggleWindow('script')}
          >
            <span className={`taskbar-pill-dot ${scriptRunning ? 'running' : 'idle'}`} />
            <span>grab_course.py</span>
          </button>
        )}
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
          <button
            type="button"
            className="taskbar-link"
            title="打开新手引导与当前阶段提示"
            onClick={onOpenTutorial}
          >
            指南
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
        <span
          className="taskbar-tray-icon"
          aria-hidden="true"
          title={usingHotspot ? '5G 手机热点（已连接）' : 'SJTU-5G 校园网已连接'}
        >
          {usingHotspot ? '📱' : '📶'}
        </span>
        <button
          type="button"
          className="taskbar-tray-btn taskbar-mute-btn"
          title={muted ? '音效已静音，点击开启' : '音效已开启，点击静音'}
          aria-label={muted ? '开启音效' : '静音'}
          onClick={onToggleMute}
        >
          {muted ? '🔇' : '🔊'}
        </button>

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
