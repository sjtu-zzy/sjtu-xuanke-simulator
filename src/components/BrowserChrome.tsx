import React from 'react';
import { BrowserTabId } from '../types';

interface BrowserChromeProps {
  activeTab: BrowserTabId;
  hasSecondXuankeTab: boolean;
  xuankeTabTitle: string;
  xuanke2TabTitle?: string;
  jwcUnread: boolean;
  url: string;
  isLoading: boolean;
  devToolsOpen: boolean;
  gunmuMode?: boolean;
  highlightReload?: boolean;
  onSelectTab: (tab: BrowserTabId) => void;
  onOpenSecondXuankeTab: () => void;
  onCloseSecondXuankeTab: () => void;
  onReload: () => void;
  onStopLoad?: () => void;
  onToggleDevTools: () => void;
  children: React.ReactNode;
  overlay?: React.ReactNode;
  devTools?: React.ReactNode;
}

export const BrowserChrome: React.FC<BrowserChromeProps> = ({
  activeTab,
  hasSecondXuankeTab,
  xuankeTabTitle,
  xuanke2TabTitle = '自主选课',
  jwcUnread,
  url,
  isLoading,
  devToolsOpen,
  gunmuMode = false,
  highlightReload = false,
  onSelectTab,
  onOpenSecondXuankeTab,
  onCloseSecondXuankeTab,
  onReload,
  onStopLoad,
  onToggleDevTools,
  children,
  overlay,
  devTools,
}) => {
  return (
    <div className="browser-window">
      <div className="chrome-tabstrip">
        <button
          type="button"
          className={`chrome-tab ${activeTab === 'xuanke' ? 'active' : ''}`}
          onClick={() => onSelectTab('xuanke')}
        >
          <span className="chrome-favicon sjtu">{gunmuMode ? '棍' : 'S'}</span>
          <span className="chrome-tab-text">{gunmuMode ? '棍母棍母' : xuankeTabTitle}</span>
        </button>

        <button
          type="button"
          className={`chrome-tab ${activeTab === 'community' ? 'active' : ''}`}
          onClick={() => onSelectTab('community')}
        >
          <span className="chrome-favicon plus">{gunmuMode ? '棍' : 'C'}</span>
          <span className="chrome-tab-text">{gunmuMode ? '棍母棍母' : 'SJTU选课社区'}</span>
        </button>

        <button
          type="button"
          className={`chrome-tab ${activeTab === 'jwc' ? 'active' : ''}`}
          onClick={() => onSelectTab('jwc')}
        >
          <span className="chrome-favicon jwc">{gunmuMode ? '棍' : '教'}</span>
          <span className="chrome-tab-text">{gunmuMode ? '棍母棍母' : '海上浇透大学教务处'}</span>
          {jwcUnread && <span className="chrome-tab-dot" />}
        </button>

        {hasSecondXuankeTab && (
          <button
            type="button"
            className={`chrome-tab ${activeTab === 'xuanke2' ? 'active' : ''}`}
            onClick={() => onSelectTab('xuanke2')}
          >
            <span className="chrome-favicon sjtu">{gunmuMode ? '棍' : 'S'}</span>
            <span className="chrome-tab-text">{gunmuMode ? '棍母棍母' : xuanke2TabTitle}</span>
            <span
              className="chrome-tab-close"
              onClick={(e) => {
                e.stopPropagation();
                onCloseSecondXuankeTab();
              }}
              title="关闭标签页"
            >
              ×
            </span>
          </button>
        )}

        <button
          type="button"
          className="chrome-newtab-btn"
          onClick={onOpenSecondXuankeTab}
          title="新建标签页（打开第二个选课页面）"
        >
          +
        </button>

        <div className="chrome-win-controls" aria-hidden="true">
          <span>—</span>
          <span>□</span>
          <span>×</span>
        </div>
      </div>

      <div className="chrome-toolbar">
        <div className="chrome-nav-btns">
          <button type="button" className="chrome-icon-btn" disabled aria-label="后退">
            ←
          </button>
          <button type="button" className="chrome-icon-btn" disabled aria-label="前进">
            →
          </button>
          <button
            type="button"
            className={`chrome-icon-btn ${highlightReload && !isLoading ? 'pulse-reload' : ''}`}
            onClick={isLoading ? onStopLoad ?? onReload : onReload}
            title={isLoading ? '停止加载' : '重新加载'}
            aria-label={isLoading ? '停止加载' : '重新加载'}
          >
            {isLoading ? '×' : '↻'}
          </button>
        </div>

        <div className="chrome-omnibox">
          <span className="chrome-lock">🔒</span>
          <span className="chrome-url">
            {gunmuMode ? '棍母棍母棍母棍母棍母棍母棍母棍母棍母棍母' : url}
          </span>
        </div>

        <button
          type="button"
          className={`chrome-devtools-btn ${devToolsOpen ? 'active' : ''}`}
          onClick={onToggleDevTools}
          title="开发者工具 (F12)"
        >
          {'</>'}
        </button>
      </div>

      {isLoading && <div className="chrome-load-line" />}

      <div className="browser-content-wrap">
        <div className="browser-viewport-host">
          <div className="browser-viewport">{children}</div>
          {overlay}
        </div>
        {devToolsOpen && devTools}
      </div>
    </div>
  );
};
