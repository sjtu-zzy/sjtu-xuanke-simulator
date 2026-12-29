import React from 'react';

interface WindowsTaskbarProps {
  clockDate: string;
  clockTime: string;
  gunmuMode?: boolean;
  actionLabel?: string;
  actionDisabled?: boolean;
  onAction?: () => void;
  onOpenTutorial?: () => void;
  onBackToStart: () => void;
  speedrunSecondsLeft: number | null;
}

export const WindowsTaskbar: React.FC<WindowsTaskbarProps> = ({
  clockDate,
  clockTime,
  gunmuMode = false,
  actionLabel,
  actionDisabled,
  onAction,
  onOpenTutorial,
  onBackToStart,
  speedrunSecondsLeft,
}) => {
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
        <div className="taskbar-clock">
          <div>{gunmuMode ? '棍母棍母' : clockTime}</div>
          <div>{gunmuMode ? '棍母棍母' : clockDate}</div>
        </div>
      </div>
    </footer>
  );
};
