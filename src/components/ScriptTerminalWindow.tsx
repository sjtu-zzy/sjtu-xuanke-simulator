import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Course, CourseCategory, ScriptConfig, ScriptLogEntry, ScriptRunStats } from '../types';
import {
  computeScriptTickMetrics,
  generateGrabPy,
  parseGrabPy,
  SCRIPT_TEMPLATES,
  ScriptTemplateKey,
} from '../utils/scriptEngine';
import { useDraggableWindow } from '../utils/useDraggableWindow';

type LeftTab = 'config' | 'targets' | 'code';
type CategoryFilter = 'all' | CourseCategory;

interface ScriptTerminalWindowProps {
  courses: Course[];
  enrolledCourseIds: Set<string>;
  hiddenFullSections?: Set<string>;
  studentId?: string;
  isLoggedIn: boolean;
  config: ScriptConfig;
  onConfigChange: (next: ScriptConfig) => void;
  running: boolean;
  onToggleRunning: () => void;
  serverLoad: number;
  wafRisk: number;
  runStats?: ScriptRunStats;
  logs: ScriptLogEntry[];
  onClearLogs: () => void;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
}

const CAT_LABELS: { key: CategoryFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'major', label: '主修' },
  { key: 'pe', label: '体育' },
  { key: 'gened', label: '通识' },
];

export const ScriptTerminalWindow: React.FC<ScriptTerminalWindowProps> = ({
  courses,
  enrolledCourseIds,
  hiddenFullSections,
  studentId,
  isLoggedIn,
  config,
  onConfigChange,
  running,
  onToggleRunning,
  serverLoad,
  wafRisk,
  runStats = { ok: 0, rateLimited: 0, timeout: 0, total: 0 },
  logs,
  onClearLogs,
  onClose,
  zIndex,
  onFocus,
}) => {
  const [leftView, setLeftView] = useState<LeftTab>('config');
  const [codeDraft, setCodeDraft] = useState<string>(() => generateGrabPy(config));
  const [parseError, setParseError] = useState<string | null>(null);
  const [targetSearch, setTargetSearch] = useState('');
  const [catFilter, setCatFilter] = useState<CategoryFilter>('all');
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const initialPos = useMemo(
    () => ({
      x: 16,
      y: Math.max(48, (typeof window !== 'undefined' ? window.innerHeight : 800) - 564),
    }),
    []
  );
  const { pos, isDragging, handleMouseDown } = useDraggableWindow(initialPos, {
    width: 860,
    height: 520,
  });

  const validSectionIds = useMemo(() => {
    const s = new Set<string>();
    for (const c of courses) {
      for (const sec of c.sections) s.add(sec.id);
    }
    return s;
  }, [courses]);

  const filteredCourses = useMemo(() => {
    const q = targetSearch.trim().toLowerCase();
    return courses
      .filter((c) => catFilter === 'all' || c.category === catFilter)
      .map((c) => {
        if (!q) return c;
        const matchCourse = `${c.name} ${c.code}`.toLowerCase().includes(q);
        const secs = matchCourse
          ? c.sections
          : c.sections.filter((s) =>
              `${s.teacher} ${s.timeText} ${s.location} ${s.id} ${s.sectionCode}`
                .toLowerCase()
                .includes(q)
            );
        return { ...c, sections: secs };
      })
      .filter((c) => c.sections.length > 0);
  }, [courses, targetSearch, catFilter]);

  const metrics = useMemo(() => computeScriptTickMetrics(config), [config]);

  useEffect(() => {
    if (leftView !== 'code') {
      setCodeDraft(generateGrabPy(config));
      setParseError(null);
    }
  }, [config, leftView]);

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

  const handlePickHotTargets = () => {
    const picked: string[] = [];
    for (const c of courses) {
      if (enrolledCourseIds.has(c.id)) continue;
      const best = [...c.sections]
        .filter((s) => !hiddenFullSections?.has(s.id) && s.review.rating >= 4.5)
        .sort((a, b) => b.review.rating - a.review.rating)[0];
      if (best) picked.push(best.id);
    }
    onConfigChange({ ...config, targetSectionIds: Array.from(new Set(picked)) });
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

  const switchLeftTab = (tab: LeftTab) => {
    setLeftView(tab);
    if (tab === 'code') {
      setCodeDraft(generateGrabPy(config));
      setParseError(null);
    }
  };

  const loadTone = serverLoad >= 85 ? 'danger' : serverLoad >= 55 ? 'warn' : 'ok';
  const riskTone = wafRisk >= 80 ? 'danger' : wafRisk >= 45 ? 'warn' : 'ok';

  return (
    <section
      className={`win-float-window script-term-win ${isDragging ? 'dragging' : ''}`}
      style={{ left: pos.x, top: pos.y, zIndex }}
      aria-label="Terminal - grab_course.py"
      onMouseDown={onFocus}
    >
      <div className="win-float-titlebar script-term-titlebar" onMouseDown={handleMouseDown}>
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
        <div className="script-term-left">
          <div className="script-pane-tabs">
            <button
              type="button"
              className={leftView === 'config' ? 'active' : ''}
              onClick={() => switchLeftTab('config')}
            >
              参数模板
            </button>
            <button
              type="button"
              className={leftView === 'targets' ? 'active' : ''}
              onClick={() => switchLeftTab('targets')}
            >
              目标教学班 ({config.targetSectionIds.length})
            </button>
            <button
              type="button"
              className={leftView === 'code' ? 'active' : ''}
              onClick={() => switchLeftTab('code')}
            >
              grab_course.py 代码
            </button>
          </div>

          {leftView === 'config' && (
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
                  step={5}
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
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(config.scheduledStart)}
                    onChange={(e) =>
                      onConfigChange({ ...config, scheduledStart: e.target.checked })
                    }
                  />
                  <span>定时 20:45:00 精准开跑 (SCHEDULED_START)</span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(config.useProxyPool)}
                    onChange={(e) =>
                      onConfigChange({ ...config, useProxyPool: e.target.checked })
                    }
                  />
                  <span>启用模拟代理池降风控 (USE_PROXY_POOL)</span>
                </label>
              </div>

              {config.bypassCaptcha && (
                <div className="script-field script-ocr-row">
                  <div className="script-field-hdr">
                    <span>验证码 OCR 识别率 (OCR_ACCURACY)</span>
                    <strong>{Math.round(config.ocrAccuracy ?? 85)}%</strong>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={98}
                    step={1}
                    value={Math.round(config.ocrAccuracy ?? 85)}
                    onChange={(e) =>
                      onConfigChange({ ...config, ocrAccuracy: Number(e.target.value) })
                    }
                  />
                </div>
              )}

              <div className="script-config-target-bar">
                <div>
                  已选目标教学班：<strong>{config.targetSectionIds.length}</strong> 个
                </div>
                <button
                  type="button"
                  className="script-goto-targets-btn"
                  onClick={() => switchLeftTab('targets')}
                >
                  选择目标教学班 →
                </button>
              </div>
            </div>
          )}

          {leftView === 'targets' && (
            <div className="script-targets-pane">
              <div className="script-targets-toolbar">
                <input
                  type="text"
                  className="script-target-search"
                  value={targetSearch}
                  onChange={(e) => setTargetSearch(e.target.value)}
                  placeholder="搜索课程 / 老师 / 时间 / ID"
                  aria-label="搜索目标教学班"
                />
                <div className="script-targets-row2">
                  <div className="script-cat-pills">
                    {CAT_LABELS.map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        className={`script-cat-pill ${catFilter === cat.key ? 'active' : ''}`}
                        onClick={() => setCatFilter(cat.key)}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div className="script-target-actions">
                    <button
                      type="button"
                      className="script-mini-btn"
                      onClick={handlePickHotTargets}
                    >
                      一键勾选 4.5+ 热门
                    </button>
                    <button
                      type="button"
                      className="script-mini-btn"
                      onClick={() => onConfigChange({ ...config, targetSectionIds: [] })}
                    >
                      清空
                    </button>
                  </div>
                </div>
              </div>

              <div className="script-target-list full">
                {filteredCourses.length === 0 ? (
                  <div className="script-console-empty" style={{ marginTop: 8, padding: '0 6px' }}>
                    没有匹配的教学班
                  </div>
                ) : (
                  filteredCourses.map((course) => {
                    const isCourseEnrolled = enrolledCourseIds.has(course.id);
                    return (
                      <div key={course.id} className="script-target-group">
                        <div className="script-target-course">
                          <span>
                            ({course.code}) {course.name}
                          </span>
                          <span className="script-course-credits">
                            {course.credits.toFixed(1)} 学分
                          </span>
                          {isCourseEnrolled && <span className="script-enrolled-tag">已选</span>}
                        </div>
                        {course.sections.map((sec) => {
                          const checked = config.targetSectionIds.includes(sec.id);
                          const isHiddenFull = Boolean(hiddenFullSections?.has(sec.id));
                          return (
                            <label
                              key={sec.id}
                              className={`script-target-item ${checked ? 'checked' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleSection(sec.id)}
                              />
                              <div className="script-target-main">
                                <div className="script-target-line1">
                                  <strong>{sec.teacher}</strong>
                                  <span className="script-target-rating">
                                    {sec.review.rating.toFixed(1)}分
                                  </span>
                                  {isHiddenFull && (
                                    <span className="script-hidden-tag">本轮已满</span>
                                  )}
                                  <span className="script-sec-id">{sec.id}</span>
                                </div>
                                <div className="script-target-line2">
                                  {sec.timeText} · {sec.location}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {leftView === 'code' && (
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

          {!isLoggedIn && (
            <div className="script-auth-warn">请先在 Chrome 登录 jAccount 获取 Cookie</div>
          )}

          {(() => {
            const denom = Math.max(1, runStats.ok + runStats.rateLimited + runStats.timeout);
            const okPct = Math.round((runStats.ok / denom) * 100);
            const rlPct = Math.round((runStats.rateLimited / denom) * 100);
            const toPct = Math.max(0, 100 - okPct - rlPct);
            const hasData = runStats.ok + runStats.rateLimited + runStats.timeout > 0;
            return (
              <div className="script-stats-bar">
                <div className="script-stats-labels">
                  <span className="tone-ok">200 成功 {runStats.ok}</span>
                  <span className="tone-warn">429 限流 {runStats.rateLimited}</span>
                  <span className="tone-danger">502/504 超时 {runStats.timeout}</span>
                </div>
                <div className="script-stats-track">
                  {hasData && (
                    <>
                      <div className="sst-ok" style={{ width: `${okPct}%` }} />
                      <div className="sst-rl" style={{ width: `${rlPct}%` }} />
                      <div className="sst-to" style={{ width: `${toPct}%` }} />
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="script-console">
            <div className="script-console-line info">
              <span className="sc-time">init</span>
              <span>PS C:\Users\{studentId || '114514'}&gt; python grab_course.py --sandbox</span>
            </div>
            {logs.length === 0 ? (
              <div className="script-console-empty">
                尚未启动脚本。可先选择预设模板或前往「目标教学班」勾选课程，再点击「运行脚本 ▶」。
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
