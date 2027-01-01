import React, { useEffect, useRef, useState } from 'react';
import { BrowserTabId } from '../types';

interface BrowserChromeProps {
  activeTab: BrowserTabId;
  hasSecondXuankeTab: boolean;
  xuankeTabTitle: string;
  xuanke2TabTitle?: string;
  jwcUnread: boolean;
  shuiyuanUnread?: boolean;
  shuiyuanTabTitle?: string;
  shuiyuanUnreadCount?: number;
  url: string;
  isLoading: boolean;
  devToolsOpen: boolean;
  highlightReload?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  onBack?: () => void;
  onForward?: () => void;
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
  shuiyuanUnread = false,
  shuiyuanTabTitle = '水源社区 · 抢课依旧卡住',
  shuiyuanUnreadCount = 0,
  url,
  isLoading,
  devToolsOpen,
  highlightReload = false,
  canGoBack = false,
  canGoForward = false,
  onBack,
  onForward,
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
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const scrollMapRef = useRef<Record<string, number>>({});
  const [siteInfoOpen, setSiteInfoOpen] = useState(false);
  const [urlCopied, setUrlCopied] = useState(false);

  // Restore saved scroll position when switching tabs
  useEffect(() => {
    setSiteInfoOpen(false);
    const el = viewportRef.current;
    if (!el) return;
    el.scrollTop = scrollMapRef.current[activeTab] ?? 0;
  }, [activeTab]);

  let domain = url;
  try {
    domain = new URL(url).hostname;
  } catch {
    // keep raw
  }

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setUrlCopied(true);
      window.setTimeout(() => setUrlCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="browser-window">
      <div className="chrome-tabstrip">
        <button
          type="button"
          className={`chrome-tab ${activeTab === 'xuanke' ? 'active' : ''}`}
          onClick={() => onSelectTab('xuanke')}
        >
          <span className="chrome-favicon sjtu">S</span>
          <span className="chrome-tab-text">{xuankeTabTitle}</span>
        </button>

        <button
          type="button"
          className={`chrome-tab ${activeTab === 'community' ? 'active' : ''}`}
          onClick={() => onSelectTab('community')}
        >
          <span className="chrome-favicon plus">C</span>
          <span className="chrome-tab-text">SJTU选课社区</span>
        </button>

        <button
          type="button"
          className={`chrome-tab ${activeTab === 'jwc' ? 'active' : ''}`}
          onClick={() => onSelectTab('jwc')}
        >
          <span className="chrome-favicon jwc">教</span>
          <span className="chrome-tab-text">海上浇透大学教务处</span>
          {jwcUnread && <span className="chrome-tab-dot" />}
        </button>

        <button
          type="button"
          className={`chrome-tab ${activeTab === 'shuiyuan' ? 'active' : ''}`}
          onClick={() => onSelectTab('shuiyuan')}
        >
          <span className="chrome-favicon sy">水</span>
          <span className="chrome-tab-text">{shuiyuanTabTitle}</span>
          {(shuiyuanUnread || shuiyuanUnreadCount > 0) && (
            <span
              className="chrome-tab-dot"
              title={shuiyuanUnreadCount > 0 ? `${shuiyuanUnreadCount} 条未读楼层` : '有新楼层'}
            />
          )}
        </button>

        {hasSecondXuankeTab && (
          <button
            type="button"
            className={`chrome-tab ${activeTab === 'xuanke2' ? 'active' : ''}`}
            onClick={() => onSelectTab('xuanke2')}
          >
            <span className="chrome-favicon sjtu">S</span>
            <span className="chrome-tab-text">{xuanke2TabTitle}</span>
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
          <button
            type="button"
            className="chrome-icon-btn"
            disabled={!canGoBack}
            onClick={onBack}
            title="后退"
            aria-label="后退"
          >
            ←
          </button>
          <button
            type="button"
            className="chrome-icon-btn"
            disabled={!canGoForward}
            onClick={onForward}
            title="前进"
            aria-label="前进"
          >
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
          <button
            type="button"
            className="chrome-lock-btn"
            title="查看网站信息"
            aria-label="查看网站信息"
            onClick={() => setSiteInfoOpen((v) => !v)}
          >
            🔒
          </button>
          <span className="chrome-url">{url}</span>

          {siteInfoOpen && (
            <div className="chrome-site-popover">
              <div className="chrome-site-host">{domain}</div>
              <div className="chrome-site-row ok">🔒 连接安全</div>
              <div className="chrome-site-row">证书有效 · TLS 1.3</div>
              <div className="chrome-site-row">Cookie：已使用 4 个</div>
              <div className="chrome-site-actions">
                <button type="button" className="btn-zf-query" onClick={handleCopyUrl}>
                  {urlCopied ? '已复制' : '复制当前网址'}
                </button>
                <button
                  type="button"
                  className="btn-zf-reset"
                  onClick={() => setSiteInfoOpen(false)}
                >
                  关闭
                </button>
              </div>
            </div>
          )}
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
          <div
            ref={viewportRef}
            className={`browser-viewport ${overlay ? 'is-obscured' : ''}`}
            aria-hidden={overlay ? true : undefined}
            onScroll={(e) => {
              scrollMapRef.current[activeTab] = e.currentTarget.scrollTop;
            }}
          >
            {children}
          </div>
          {overlay}
        </div>
        {devToolsOpen && devTools}
      </div>
    </div>
  );
};
