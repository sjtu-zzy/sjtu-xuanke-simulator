import React from 'react';

export type ChaosState =
  | { type: 'none' }
  | { type: 'ajax_loading'; message: string }
  | { type: 'browser_hang'; statusText: string }
  | {
      type: 'chrome_error';
      code: 'ERR_EMPTY_RESPONSE' | 'ERR_CONNECTION_RESET' | 'ERR_TIMED_OUT';
      isStoryCrash: boolean;
    }
  | {
      type: 'gateway_error';
      status: 502 | 503 | 504;
      title: string;
      isStoryCrash: boolean;
    }
  | { type: 'rate_limit'; secondsLeft: number };

interface ChaosOverlayProps {
  state: ChaosState;
  onRetryCrash: () => void;
  onDismissCrash: () => void;
}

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
        <div className="chrome-status-corner">{state.statusText}</div>
      </div>
    );
  }

  if (state.type === 'gateway_error') {
    return (
      <div className="nginx-err-page">
        <h1>
          {state.status} {state.title}
        </h1>
        <hr />
        <div className="nginx-err-sig">nginx/1.24.0</div>
      </div>
    );
  }

  if (state.type === 'chrome_error') {
    const desc =
      state.code === 'ERR_EMPTY_RESPONSE'
        ? '未发送任何数据。'
        : state.code === 'ERR_CONNECTION_RESET'
        ? '连接已重置。'
        : '响应时间过长。';
    return (
      <div className="chrome-err-full">
        <div className="chrome-error-real">
          <ChromeSadPageIcon />
          <h2>该网页无法正常运作</h2>
          <p className="chrome-err-body">
            <strong>i.sjtu.edu.cn</strong> {desc}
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
        </div>
      </div>
    );
  }

  return (
    <div className="zf-loading-mask" style={{ background: 'rgba(0,0,0,0.4)' }}>
      <div className="waf-box">
        <div className="waf-title">429 Too Many Requests</div>
        <div className="waf-body">
          请求过于频繁，已触发临时访问限制，请在冷却结束后再试。
        </div>
        <div className="waf-timer">{state.secondsLeft}s</div>
      </div>
    </div>
  );
};
