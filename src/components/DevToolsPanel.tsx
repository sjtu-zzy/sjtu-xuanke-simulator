import React from 'react';
import { JwcOverride } from '../types';
import { DEVTOOLS_PRESETS } from '../data/notices';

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
                  preset: 'none',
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
                  preset: 'none',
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
          <div className="dt-console-title">&gt; 快捷 DOM 替换脚本</div>
          <div className="dt-preset-btns">
            <button
              type="button"
              onClick={() =>
                onChange({
                  preset: 'potato',
                  customTitle: DEVTOOLS_PRESETS.potato.title,
                  customBody: DEVTOOLS_PRESETS.potato.body,
                })
              }
            >
              applyPotatoServer()
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  preset: 'runaway',
                  customTitle: DEVTOOLS_PRESETS.runaway.title,
                  customBody: DEVTOOLS_PRESETS.runaway.body,
                })
              }
            >
              apply2077Runaway()
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  preset: 'gunmu',
                  customTitle: '棍母棍母棍母棍母棍母棍',
                  customBody: '棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母',
                })
              }
            >
              applyGunmuMode()
            </button>
            <button
              type="button"
              className="dt-reset"
              onClick={() => onChange({ preset: 'none', customTitle: '', customBody: '' })}
            >
              location.reload() 还原
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
