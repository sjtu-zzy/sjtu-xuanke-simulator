import React from 'react';

export type ChaosState =
  | { type: 'none' }
  | { type: 'ajax_loading'; message: string }
  | { type: 'browser_hang'; statusText: string }
  | { type: 'white_screen'; statusText?: string; isStoryCrash: boolean }
  | {
      type: 'chrome_error';
      code:
        | 'ERR_EMPTY_RESPONSE'
        | 'ERR_CONNECTION_RESET'
        | 'ERR_TIMED_OUT'
        | 'ERR_CONNECTION_REFUSED';
      isStoryCrash: boolean;
    }
  | {
      type: 'gateway_error';
      status: 500 | 502 | 503 | 504;
      title: string;
      variant?: 'nginx' | 'tomcat';
      isStoryCrash: boolean;
    }
  | { type: 'unresponsive_dialog'; isStoryCrash: boolean }
  | { type: 'wifi_drop' }
  | { type: 'js1_error' }
  | { type: 'rate_limit'; secondsLeft: number };

interface ChaosOverlayProps {
  state: ChaosState;
  onRetryCrash: () => void;
  onDismissCrash: () => void;
  onWaitUnresponsive?: () => void;
  onKillUnresponsive?: () => void;
  onRecoverWifi?: () => void;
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
  onWaitUnresponsive,
  onKillUnresponsive,
  onRecoverWifi,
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

  if (state.type === 'white_screen') {
    return (
      <div className="white-screen-mask">
        {state.statusText && <div className="chrome-status-corner">{state.statusText}</div>}
      </div>
    );
  }

  if (state.type === 'unresponsive_dialog') {
    return (
      <div className="chrome-unresp-backdrop">
        <div className="chrome-unresp-dialog" role="alertdialog" aria-labelledby="unresp-title">
          <div id="unresp-title" className="chrome-unresp-title">
            页面无响应
          </div>
          <p className="chrome-unresp-desc">您可以等待此页面恢复响应，或将其退出。</p>
          <div className="chrome-unresp-list">
            <span className="chrome-favicon sjtu">S</span>
            <span>自主选课 — i.sjtu.edu.cn</span>
          </div>
          <div className="chrome-unresp-actions">
            <button
              type="button"
              className="chrome-btn-back"
              onClick={onKillUnresponsive ?? onDismissCrash}
            >
              退出网页
            </button>
            <button
              type="button"
              className="chrome-btn-reload"
              onClick={onWaitUnresponsive ?? onDismissCrash}
            >
              等待
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state.type === 'gateway_error') {
    if (state.variant === 'tomcat') {
      return (
        <div className="tomcat-err-page">
          <h1>
            HTTP Status {state.status} – {state.title}
          </h1>
          <hr className="tomcat-hr" />
          <p>
            <b>Type</b> Exception Report
          </p>
          <p>
            <b>Message</b> java.sql.SQLTransientConnectionException: HikariPool-1 - Connection is
            not available, request timed out after 30000ms.
          </p>
          <p>
            <b>Description</b> The server encountered an unexpected condition that prevented it from
            fulfilling the request.
          </p>
          <p>
            <b>Exception</b>
          </p>
          <pre className="tomcat-pre">
{`org.springframework.jdbc.CannotGetJdbcConnectionException: Failed to obtain JDBC Connection; nested exception is java.sql.SQLTransientConnectionException: HikariPool-1 - Connection is not available
    at com.zfsoft.jwglxt.xsxk.service.ZzxkService.queryCourseList(ZzxkService.java:418)
    at com.zfsoft.jwglxt.xsxk.controller.ZzxkController.cxZzxkYzbDisplay(ZzxkController.java:162)
    at sun.reflect.NativeMethodAccessorImpl.invoke0(Native Method)
    at org.apache.catalina.core.StandardWrapperValve.invoke(StandardWrapperValve.java:197)`}
          </pre>
          <hr className="tomcat-hr" />
          <h3>Apache Tomcat/9.0</h3>
        </div>
      );
    }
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
        : state.code === 'ERR_CONNECTION_REFUSED'
        ? '拒绝了我们的连接请求。'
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

  if (state.type === 'wifi_drop') {
    return (
      <div className="zf-loading-mask" style={{ background: 'rgba(15, 23, 42, 0.55)' }}>
        <div className="wifi-drop-box" role="alertdialog" aria-labelledby="wifi-drop-title">
          <div className="wifi-drop-icon" aria-hidden="true">
            📡
          </div>
          <div id="wifi-drop-title" className="wifi-drop-title">
            SJTU-5G 校园网已断开
          </div>
          <div className="wifi-drop-code">ERR_INTERNET_DISCONNECTED</div>
          <div className="wifi-drop-desc">
            宿舍无线 AP 暂时无响应，当前无法提交选课请求。请立即切换手机热点续命！
          </div>
          <button
            type="button"
            className="btn-zf-query wifi-drop-btn"
            onClick={onRecoverWifi ?? onDismissCrash}
          >
            📱 切换手机 5G 热点续命
          </button>
        </div>
      </div>
    );
  }

  if (state.type === 'js1_error') {
    return (
      <div className="zf-loading-mask" style={{ background: 'rgba(0, 0, 0, 0.35)' }}>
        <div className="js1-box" role="alertdialog" aria-labelledby="js1-dialog-title">
          <div className="js1-hdr">
            <strong id="js1-dialog-title">提示</strong>
            <button
              type="button"
              className="js1-close"
              aria-label="关闭"
              onClick={onDismissCrash}
            >
              ×
            </button>
          </div>
          <div className="js1-body">
            选课请求校验失败：JS-1（前端安全校验令牌异常，请重试）
          </div>
          <div className="js1-ftr">
            <button type="button" className="btn-zf-query" onClick={onDismissCrash}>
              确定
            </button>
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
