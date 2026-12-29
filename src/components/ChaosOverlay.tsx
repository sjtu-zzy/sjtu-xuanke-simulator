import React from 'react';

export type ChaosState =
  | { type: 'none' }
  | { type: 'ajax_loading'; message: string }
  | { type: 'browser_hang'; statusText: string }
  | {
      type: 'chrome_error';
      code: 'ERR_EMPTY_RESPONSE' | 'ERR_CONNECTION_RESET';
      attempts: number;
      maxAttempts: number;
      isStoryCrash: boolean;
    }
  | { type: 'rate_limit'; secondsLeft: number };

interface ChaosOverlayProps {
  state: ChaosState;
  onRetryCrash: () => void;
  onDismissCrash: () => void;
}

/** 极简 Chrome 单色“无响应文档”SVG 图标（非花哨 emoji，高拟真） */
const ChromeSadPageIcon: React.FC = () => (
  <svg width="46" height="54" viewBox="0 0 46 54" fill="none" aria-hidden="true">
    <path
      d="M4 2H30L42 14V50C42 51.1 41.1 52 40 52H4C2.9 52 2 51.1 2 50V4C2 2.9 2.9 2 4 2Z"
      fill="#F1F3F4"
      stroke="#5F6368"
      strokeWidth="2"
    />
    <path d="M30 2V14H42" stroke="#5F6368" strokeWidth="2" />
    <circle cx="15" cy="27" r="2.2" fill="#5F6368" />
    <circle cx="29" cy="27" r="2.2" fill="#5F6368" />
    <path
      d="M14 40C16.5 36.2 27.5 36.2 30 40"
      stroke="#5F6368"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const ChaosOverlay: React.FC<ChaosOverlayProps> = ({
  state,
  onRetryCrash,
  onDismissCrash,
}) => {
  if (state.type === 'none') return null;

  if (state.type === 'ajax_loading') {
    return (
      <div className="zf-loading-mask">
        <div className="zf-loading-pill">
          <span className="zf-spinner" />
          <span>{state.message}</span>
        </div>
      </div>
    );
  }

  if (state.type === 'browser_hang') {
    return (
      <div className="chrome-hang-mask">
        <div className="chrome-top-bar" />
        <div className="chrome-status-corner">{state.statusText}</div>
      </div>
    );
  }

  if (state.type === 'chrome_error') {
    const desc =
      state.code === 'ERR_EMPTY_RESPONSE'
        ? '未发送任何数据。'
        : '连接已重置。';
    return (
      <div className="chaos-backdrop">
        <div className="chrome-error-real">
          <ChromeSadPageIcon />
          <h2>该网页无法正常运作</h2>
          <p className="chrome-err-body">
            <strong>i.sjtu.mock</strong> {desc}
          </p>
          <p className="chrome-err-code">{state.code}</p>
          <div className="chrome-err-actions">
            <button type="button" className="chrome-btn-reload" onClick={onRetryCrash}>
              重新加载
            </button>
            {!state.isStoryCrash && (
              <button type="button" className="chrome-btn-back" onClick={onDismissCrash}>
                返回
              </button>
            )}
          </div>
          {state.isStoryCrash && (
            <div className="chrome-story-hint">
              已尝试重新加载 {state.attempts}/{state.maxAttempts} 次（模拟真实 20:45 连续无响应）
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="chaos-backdrop translucent">
      <div className="waf-box">
        <div className="waf-title">429 Too Many Requests · 高频请求拦截</div>
        <div className="waf-body">
          检测到你在 3 秒内连续发送超过 5 次请求，系统已触发临时限流保护（疑似高频脚本）。请等待冷却结束后再试：
        </div>
        <div className="waf-timer">{state.secondsLeft}s</div>
      </div>
    </div>
  );
};
