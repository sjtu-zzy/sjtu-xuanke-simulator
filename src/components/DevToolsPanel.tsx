import React from 'react';
import { JwcOverride } from '../types';

interface DevToolsPanelProps {
  override: JwcOverride;
  onChange: (next: JwcOverride) => void;
  onClose: () => void;
}

export const DevToolsPanel: React.FC<DevToolsPanelProps> = ({
  override,
  onChange,
  onClose,
}) => {
  return (
    <div className="devtools-drawer">
      <div className="devtools-tabs">
        <span className="devtools-tab active">Elements</span>
        <span className="devtools-tab">Console</span>
        <span className="devtools-tab">Network</span>
        <button type="button" className="devtools-close" onClick={onClose}>
          ×
        </button>
      </div>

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
              placeholder="直接编辑当前教务处通知标题"
              onChange={(e) =>
                onChange({
                  ...override,
                  customTitle: e.target.value,
                })
              }
            />
            <span className="dt-tag">&lt;/h1&gt;</span>
          </div>
          <div style={{ paddingLeft: 18 }}>
            <span className="dt-tag">&lt;p&gt;</span>
            <input
              type="text"
              className="dt-inline-input"
              value={override.customBody ?? ''}
              placeholder="直接编辑正文第一段"
              onChange={(e) =>
                onChange({
                  ...override,
                  customBody: e.target.value,
                })
              }
            />
            <span className="dt-tag">&lt;/p&gt;</span>
          </div>
          <div>
            <span className="dt-tag">&lt;/div&gt;</span>
          </div>
        </div>

        <div className="devtools-console">
          <div className="dt-console-title">&gt; Console</div>
          <div className="dt-preset-btns">
            <button
              type="button"
              className="dt-reset"
              onClick={() => onChange({ customTitle: '', customBody: '' })}
            >
              location.reload() 还原
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
