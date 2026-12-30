import React, { useState } from 'react';
import { ConsoleLogEntry, JwcOverride, NetworkLogEntry } from '../types';

type DevTab = 'elements' | 'console' | 'network';

interface DevToolsPanelProps {
  override: JwcOverride;
  consoleLogs: ConsoleLogEntry[];
  networkLogs: NetworkLogEntry[];
  onChange: (next: JwcOverride) => void;
  onClearConsole: () => void;
  onClearNetwork: () => void;
  onClose: () => void;
}

export const DevToolsPanel: React.FC<DevToolsPanelProps> = ({
  override,
  consoleLogs,
  networkLogs,
  onChange,
  onClearConsole,
  onClearNetwork,
  onClose,
}) => {
  const [tab, setTab] = useState<DevTab>('elements');

  return (
    <div className="devtools-drawer">
      <div className="devtools-tabs">
        <button
          type="button"
          className={`devtools-tab ${tab === 'elements' ? 'active' : ''}`}
          onClick={() => setTab('elements')}
        >
          Elements
        </button>
        <button
          type="button"
          className={`devtools-tab ${tab === 'console' ? 'active' : ''}`}
          onClick={() => setTab('console')}
        >
          Console
          {consoleLogs.some((l) => l.level === 'error') && (
            <span className="dt-badge-err">
              {consoleLogs.filter((l) => l.level === 'error').length}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`devtools-tab ${tab === 'network' ? 'active' : ''}`}
          onClick={() => setTab('network')}
        >
          Network ({networkLogs.length})
        </button>
        <button type="button" className="devtools-close" onClick={onClose} title="关闭开发者工具">
          ×
        </button>
      </div>

      {tab === 'elements' && (
        <div className="devtools-body">
          <div className="devtools-dom">
            <div>
              <span className="dt-tag">&lt;div</span>{' '}
              <span className="dt-attr">class</span>=
              <span className="dt-val">"notice-content"</span>
              <span className="dt-tag">&gt;</span>
            </div>
            <div style={{ paddingLeft: 18 }}>
              <span className="dt-tag">&lt;h1&gt;</span>
              <input
                type="text"
                className="dt-inline-input"
                value={override.customTitle ?? ''}
                placeholder="自定义教务处通知标题"
                onChange={(e) => onChange({ ...override, customTitle: e.target.value })}
              />
              <span className="dt-tag">&lt;/h1&gt;</span>
            </div>
            <div style={{ paddingLeft: 18 }}>
              <span className="dt-tag">&lt;p&gt;</span>
              <input
                type="text"
                className="dt-inline-input"
                value={override.customBody ?? ''}
                placeholder="自定义正文第一段"
                onChange={(e) => onChange({ ...override, customBody: e.target.value })}
              />
              <span className="dt-tag">&lt;/p&gt;</span>
            </div>
            <div style={{ paddingLeft: 18 }}>
              <span className="dt-tag">&lt;span</span>{' '}
              <span className="dt-attr">class</span>=
              <span className="dt-val">"date"</span>
              <span className="dt-tag">&gt;</span>
              <input
                type="text"
                className="dt-inline-input"
                style={{ width: 170 }}
                value={override.customDate ?? ''}
                placeholder="自定义日期，如 2026-12-30"
                onChange={(e) => onChange({ ...override, customDate: e.target.value })}
              />
              <span className="dt-tag">&lt;/span&gt;</span>
            </div>
            <div style={{ paddingLeft: 18 }}>
              <span className="dt-tag">&lt;div</span>{' '}
              <span className="dt-attr">class</span>=
              <span className="dt-val">"signer"</span>
              <span className="dt-tag">&gt;</span>
              <input
                type="text"
                className="dt-inline-input"
                style={{ width: 170 }}
                value={override.customSigner ?? ''}
                placeholder="自定义落款，如 教务处"
                onChange={(e) => onChange({ ...override, customSigner: e.target.value })}
              />
              <span className="dt-tag">&lt;/div&gt;</span>
            </div>
            <div>
              <span className="dt-tag">&lt;/div&gt;</span>
            </div>
          </div>

          <div className="devtools-console">
            <div className="dt-console-title">&gt; Elements 提示</div>
            <div style={{ fontSize: 11.5, color: '#5f6368', marginBottom: 10, lineHeight: 1.5 }}>
              修改左侧任意字段会实时覆盖「海上浇透大学教务处」当前展示的通知内容，刷新该标签页或点击下方按钮即可还原。
            </div>
            <div className="dt-preset-btns">
              <button
                type="button"
                className="dt-reset"
                onClick={() =>
                  onChange({
                    customTitle: '',
                    customBody: '',
                    customDate: '',
                    customSigner: '',
                  })
                }
              >
                location.reload() 还原
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'console' && (
        <div className="dt-pane">
          <div className="dt-pane-bar">
            <span>共 {consoleLogs.length} 条日志</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="dt-mini-btn" onClick={onClearConsole}>
                Clear
              </button>
              <button
                type="button"
                className="dt-mini-btn"
                onClick={() =>
                  onChange({
                    customTitle: '',
                    customBody: '',
                    customDate: '',
                    customSigner: '',
                  })
                }
              >
                location.reload() 还原
              </button>
            </div>
          </div>
          <div className="dt-scroll">
            {consoleLogs.length === 0 ? (
              <div className="dt-empty">暂无控制台日志</div>
            ) : (
              consoleLogs.map((entry) => (
                <div key={entry.id} className={`dt-log-row ${entry.level}`}>
                  <span className="dt-log-time">{entry.time}</span>
                  <span className="dt-log-level">[{entry.level.toUpperCase()}]</span>
                  <span className="dt-log-msg">{entry.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'network' && (
        <div className="dt-pane">
          <div className="dt-pane-bar">
            <span>
              {networkLogs.length} requests ·{' '}
              {networkLogs.filter((n) => n.status === 'failed' || n.status >= 400).length} failed
            </span>
            <button type="button" className="dt-mini-btn" onClick={onClearNetwork}>
              Clear
            </button>
          </div>
          <div className="dt-scroll">
            {networkLogs.length === 0 ? (
              <div className="dt-empty">暂无网络请求记录，执行选课或刷新即可抓包</div>
            ) : (
              <table className="dt-net-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th style={{ width: 62 }}>Method</th>
                    <th style={{ width: 120 }}>Status</th>
                    <th style={{ width: 72 }}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {networkLogs.map((req) => {
                    const isErr = req.status === 'failed' || req.status >= 400;
                    return (
                      <tr key={req.id} className={isErr ? 'net-err' : 'net-ok'}>
                        <td className="dt-net-url" title={req.url}>
                          {req.url}
                        </td>
                        <td>{req.method}</td>
                        <td>
                          {req.status === 'failed'
                            ? `(failed) ${req.statusText}`
                            : `${req.status} ${req.statusText}`}
                        </td>
                        <td>{req.durationMs} ms</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
