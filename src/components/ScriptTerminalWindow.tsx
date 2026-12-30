import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Course, ScriptConfig, ScriptLogEntry } from '../types';
import {
  computeScriptTickMetrics,
  generateGrabPy,
  parseGrabPy,
  SCRIPT_TEMPLATES,
  ScriptTemplateKey,
} from '../utils/scriptEngine';

interface ScriptTerminalWindowProps {
  courses: Course[];
  config: ScriptConfig;
  onConfigChange: (next: ScriptConfig) => void;
  running: boolean;
  onToggleRunning: () => void;
  serverLoad: number;
  wafRisk: number;
  logs: ScriptLogEntry[];
  onClearLogs: () => void;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
}

export const ScriptTerminalWindow: React.FC<ScriptTerminalWindowProps> = ({
  courses,
  config,
  onConfigChange,
  running,
  onToggleRunning,
  serverLoad,
  wafRisk,
  logs,
  onClearLogs,
  onClose,
  zIndex,
  onFocus,
}) => {
  const [leftView, setLeftView] = useState<'form' | 'code'>('form');
  const [codeDraft, setCodeDraft] = useState<string>(() => generateGrabPy(config));
  const [parseError, setParseError] = useState<string | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const validSectionIds = useMemo(() => {
    const s = new Set<string>();
    for (const c of courses) {
      for (const sec of c.sections) s.add(sec.id);
    }
    return s;
  }, [courses]);

  const metrics = useMemo(() => computeScriptTickMetrics(config), [config]);

  // Keep code editor synced when user tweaks form controls or switches into code view
  useEffect(() => {
    if (leftView === 'form') {
      setCodeDraft(generateGrabPy(config));
      setParseError(null);
    }
  }, [config, leftView]);

  // Scroll logs to bottom when new entries arrive
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ block: 'end' });
  }, [logs.length]);

  const handleApplyTemplate = (key: ScriptTemplateKey) => {
    const tpl = SCRIPT_TEMPLATES.find((t) => t.key === key);
    if (!tpl) return;
    const next: ScriptConfig = {
      ...tpl.config,
      targetSectionIds: config.targetSectionIds,
    };
    onConfigChange(next);
    setCodeDraft(generateGrabPy(next));
    setParseError(null);
  };

  const handleToggleSection = (secId: string) => {
    const exists = config.targetSectionIds.includes(secId);
    const nextIds = exists
      ? config.targetSectionIds.filter((id) => id !== secId)
      : [...config.targetSectionIds, secId];
    onConfigChange({ ...config, targetSectionIds: nextIds });
  };

  const handleCodeChange = (val: string) => {
    setCodeDraft(val);
    const parsed = parseGrabPy(val, validSectionIds);
    if (parsed.ok) {
      setParseError(null);
      onConfigChange(parsed.config);
    } else {
      setParseError(parsed.error);
    }
  };

  const handleStartClick = () => {
    if (!running && leftView === 'code') {
      const parsed = parseGrabPy(codeDraft, validSectionIds);
      if (!parsed.ok) {
        setParseError(parsed.error);
        return;
      }
      onConfigChange(parsed.config);
    }
    onToggleRunning();
  };

  const loadTone = serverLoad >= 85 ? 'danger' : serverLoad >= 55 ? 'warn' : 'ok';
  const riskTone = wafRisk >= 80 ? 'danger' : wafRisk >= 45 ? 'warn' : 'ok';

  return (
    <section
      className="win-float-window script-term-win"
      style={{ zIndex }}
      aria-label="Terminal - grab_course.py"
      onMouseDown={onFocus}
    >
      <div className="win-float-titlebar script-term-titlebar">
        <div className="win-float-title">
          <span className={`script-dot ${running ? 'live' : ''}`} />
          <span>Terminal - grab_course.py</span>
          <span className="script-sandbox-badge">本地前端沙盒模拟 · 无真实网络请求</span>
        </div>
        <div className="win-float-ctrls">
          <button type="button" title="最小化" aria-label="最小化终端" onClick={onClose}>
            —
          </button>
          <button type="button" className="close" title="关闭" aria-label="关闭终端" onClick={onClose}>
            ×
          </button>
        </div>
      </div>

      <div className="script-term-body">
        {/* Left Pane: Template Form <-> grab_course.py Code */}
        <div className="script-term-left">
          <div className="script-pane-tabs">
            <button
              type="button"
              className={leftView === 'form' ? 'active' : ''}
              onClick={() => {
                setLeftView('form');
                setCodeDraft(generateGrabPy(config));
                setParseError(null);
              }}
            >
              模板参数
            </button>
            <button
              type="button"
              className={leftView === 'code' ? 'active' : ''}
              onClick={() => {
                setLeftView('code');
                setCodeDraft(generateGrabPy(config));
                setParseError(null);
              }}
            >
              grab_course.py 代码
            </button>
          </div>

          {leftView === 'form' ? (
            <div className="script-form-scroll">
              <div className="script-sec-label">预设脚本模板</div>
              <div className="script-tpl-row">
                {SCRIPT_TEMPLATES.map((tpl) => {
                  const isActive =
                    config.threads === tpl.config.threads &&
                    config.intervalMs === tpl.config.intervalMs;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      className={`script-tpl-btn ${tpl.key} ${isActive ? 'active' : ''}`}
                      onClick={() => handleApplyTemplate(tpl.key)}
                    >
                      <div className="script-tpl-top">
                        <strong>{tpl.name}</strong>
                        <span>{tpl.badge}</span>
                      </div>
                      <div className="script-tpl-desc">{tpl.description}</div>
                    </button>
                  );
                })}
              </div>

              <div className="script-field">
                <div className="script-field-hdr">
                  <span>并发线程数 (THREADS)</span>
                  <strong>{config.threads}</strong>
                </div>
                <input
                  type="range"
                  min={1}
                  max={64}
                  value={config.threads}
                  onChange={(e) => onConfigChange({ ...config, threads: Number(e.target.value) })}
                />
              </div>

              <div className="script-field">
                <div className="script-field-hdr">
                  <span>轮询间隔 (INTERVAL_MS)</span>
                  <strong>{config.intervalMs} ms</strong>
                </div>
                <input
                  type="range"
                  min={20}
                  max={2000}
                  step={10}
                  value={config.intervalMs}
                  onChange={(e) =>
                    onConfigChange({ ...config, intervalMs: Number(e.target.value) })
                  }
                />
              </div>

              <div className="script-checks">
                <label>
                  <input
                    type="checkbox"
                    checked={config.autoRetry}
                    onChange={(e) => onConfigChange({ ...config, autoRetry: e.target.checked })}
                  />
                  <span>遇 429 自动重试 (AUTO_RETRY)</span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={config.bypassCaptcha}
                    onChange={(e) =>
                      onConfigChange({ ...config, bypassCaptcha: e.target.checked })
                    }
                  />
                  <span>尝试跳过验证码 (BYPASS_CAPTCHA)</span>
                </label>
              </div>

              <div className="script-sec-label">
                目标教学班（已勾选 {config.targetSectionIds.length}）
              </div>
              <div className="script-target-list">
                {courses.map((course) => (
                  <div key={course.id} className="script-target-group">
                    <div className="script-target-course">{course.name}</div>
                    {course.sections.slice(0, 3).map((sec) => {
                      const checked = config.targetSectionIds.includes(sec.id);
                      return (
                        <label key={sec.id} className="script-target-item">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleSection(sec.id)}
                          />
                          <span>
                            {sec.teacher} · {sec.review.rating.toFixed(1)}分
                          </span>
                          <span className="script-sec-id">{sec.id}</span>
                        </label>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="script-code-pane">
              <textarea
                className="script-code-editor"
                spellCheck={false}
                value={codeDraft}
                onChange={(e) => handleCodeChange(e.target.value)}
                aria-label="grab_course.py 代码编辑器"
              />
              {parseError ? (
                <div className="script-parse-err">{parseError}</div>
              ) : (
                <div className="script-parse-ok">
                  ✓ 语法正常，参数已同步（预估 QPS: {metrics.qps} req/s）
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Pane: Meters + Controls + Live Terminal */}
        <div className="script-term-right">
          <div className="script-meters">
            <div className="script-meter-row">
              <div className="script-meter-lbl">
                <span>土豆服务器负载 (serverLoad)</span>
                <strong className={`tone-${loadTone}`}>{Math.round(serverLoad)}%</strong>
              </div>
              <div className="script-meter-track">
                <div
                  className={`script-meter-fill ${loadTone}`}
                  style={{ width: `${Math.min(100, Math.round(serverLoad))}%` }}
                />
              </div>
            </div>
            <div className="script-meter-row">
              <div className="script-meter-lbl">
                <span>WAF 异常风险 (wafRisk)</span>
                <strong className={`tone-${riskTone}`}>{Math.round(wafRisk)}%</strong>
              </div>
              <div className="script-meter-track">
                <div
                  className={`script-meter-fill ${riskTone}`}
                  style={{ width: `${Math.min(100, Math.round(wafRisk))}%` }}
                />
              </div>
            </div>
          </div>

          <div className="script-ctrl-bar">
            <button
              type="button"
              className={`script-run-btn ${running ? 'stop' : 'start'}`}
              onClick={handleStartClick}
            >
              {running ? '停止脚本 ■' : '运行脚本 ▶'}
            </button>
            <span className="script-qps-pill">预估 {metrics.qps} req/s</span>
            <button type="button" className="script-mini-btn" onClick={onClearLogs}>
              清屏
            </button>
          </div>

          <div className="script-console">
            <div className="script-console-line info">
              <span className="sc-time">init</span>
              <span>PS C:\Users\114514&gt; python grab_course.py --sandbox</span>
            </div>
            {logs.length === 0 ? (
              <div className="script-console-empty">
                尚未启动脚本。可先在左侧选择预设模板或编辑 grab_course.py，再点击「运行脚本 ▶」。
              </div>
            ) : (
              logs.map((entry) => (
                <div key={entry.id} className={`script-console-line ${entry.level}`}>
                  <span className="sc-time">{entry.time}</span>
                  <span className="sc-text">{entry.text}</span>
                </div>
              ))
            )}
            <div ref={logEndRef} />
          </div>
        </div>
      </div>
    </section>
  );
};
