import React from 'react';

export type ChaosState =
  | { type: 'none' }
  | { type: 'loading'; message: string; queueAhead: number; scriptKids: number }
  | { type: 'empty_response'; attempts: number; maxAttempts: number; isStoryCrash: boolean }
  | { type: 'rate_limit'; secondsLeft: number };

interface ChaosOverlayProps {
  state: ChaosState;
  onRetryCrash: () => void;
  onDismissCrash: () => void;
}

export const ChaosOverlay: React.FC<ChaosOverlayProps> = ({
  state,
  onRetryCrash,
  onDismissCrash,
}) => {
  if (state.type === 'none') return null;

  if (state.type === 'loading') {
    return (
      <div className="chaos-backdrop translucent">
        <div className="spinner-box">
          <div className="spinner" />
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>{state.message}</div>
          <div style={{ fontSize: 12.5, color: '#5c6773', lineHeight: 1.5 }}>
            前方还有 <strong>{state.queueAhead}</strong> 名同学与{' '}
            <strong style={{ color: '#d93025' }}>{state.scriptKids}</strong> 个高频脚本哥正在堵门…
          </div>
        </div>
      </div>
    );
  }

  if (state.type === 'empty_response') {
    return (
      <div className="chaos-backdrop">
        <div className="chrome-error">
          <div style={{ fontSize: 44 }}>🥔💥</div>
          <h2>该网页无法正常运作</h2>
          <p style={{ lineHeight: 1.6 }}>
            <strong>i.sjtu.mock</strong> 未发送任何数据（服务器里的土豆被 20:45 抢课大军吃光了）。
          </p>
          <p>
            <code>ERR_EMPTY_RESPONSE</code>
          </p>
          {state.isStoryCrash && (
            <p style={{ fontSize: 12.5, color: '#a6192e', background: '#fdecea', padding: '8px 10px', borderRadius: 4 }}>
              剧情提示：已重试 {state.attempts}/{state.maxAttempts} 次。再刷新一次看看教务处有没有发紧急通知！
            </p>
          )}
          <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
            <button type="button" className="btn-primary" onClick={onRetryCrash}>
              重新加载 (F5)
            </button>
            {!state.isStoryCrash && (
              <button type="button" className="btn-ghost" onClick={onDismissCrash}>
                先歇一口气返回
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="chaos-backdrop translucent">
      <div className="spinner-box" style={{ borderTop: '4px solid #d93025' }}>
        <div style={{ fontSize: 32, marginBottom: 6 }}>🚨</div>
        <div style={{ fontWeight: 800, fontSize: 16, color: '#a6192e', marginBottom: 6 }}>
          疑似脚本哥高频请求 · 风控冷却中
        </div>
        <div style={{ fontSize: 13, color: '#444', lineHeight: 1.6, marginBottom: 12 }}>
          你在 3 秒内狂点超过 5 次！教务处 Potato WAF 已将你临时关进小黑屋，请深呼吸等待：
        </div>
        <div style={{ fontSize: 28, fontWeight: 800, color: '#d93025', fontFamily: 'monospace' }}>
          {state.secondsLeft}s
        </div>
      </div>
    </div>
  );
};
