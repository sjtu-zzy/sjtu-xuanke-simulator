import React, { useEffect, useMemo, useState } from 'react';
import {
  Course,
  CourseCategory,
  Enrollment,
  GenEdModule,
  RoundPhase,
  Section,
  StudentProfile,
} from '../types';
import { SelectedDrawer } from './SelectedDrawer';
import { TimelineStepper } from './TimelineStepper';
import { DanmakuTicker } from './DanmakuTicker';
import { ActBriefBanner } from './TutorialOverlay';

interface CoursePortalProps {
  courses: Course[];
  profile: StudentProfile;
  phase: RoundPhase;
  enrolledCounts: Record<string, number>;
  hiddenFullSections: Set<string>;
  enrollments: Enrollment[];
  timeLeft: number | null;
  toast: { type: 'info' | 'success' | 'error'; text: string } | null;
  soundEnabled: boolean;
  tickerEnabled: boolean;
  showActBrief: boolean;
  crashClockText?: string;
  crashPhaseOpened: boolean;
  onDismissActBrief: () => void;
  onToggleSound: () => void;
  onToggleTicker: () => void;
  onSelect: (course: Course, section: Section) => void;
  onRequestDrop: (sectionId: string) => void;
  onOpenReview: (course: Course, section: Section) => void;
  onOpenNotice: () => void;
  onOpenSettings: () => void;
  onOpenTutorial: () => void;
  onOpenAchievements: () => void;
  onTriggerKickout: () => void;
  onRefresh: () => void;
  onAdvanceRound: () => void;
  onSwitchToLogin: () => void;
  onLazyExpand: (cb: () => void) => void;
}

const PHASE_META: Record<
  string,
  { badge: string; badgeClass: string; desc: string; cta?: string }
> = {
  story_haixuan: {
    badge: '2026-2027-2 海选（随机抽签）',
    badgeClass: '',
    desc: '2026-12-16 13:00 — 12-21 09:00 | 选课人数不设上限，随机确定名单，与先后无关。',
    cta: '结束海选并放榜 →',
  },
  story_2045_crash: {
    badge: '2026-12-28 20:45 抢选生死时速',
    badgeClass: 'danger',
    desc: '服务器负载急剧飙升！等待到 20:45:00 后点击「刷新」或任意「选课」感受真实崩盘。',
    cta: '刷新页面 (F5)',
  },
  story_repair_window: {
    badge: '2026-12-29 15:50 系统修复中（只读侦察）',
    badgeClass: 'danger',
    desc: '「主修课程」标签页暂时消失，所有选课/退选已禁用；仅可只读查看体育与通识真实余量。',
    cta: '查看 16:10 选课调整通知 →',
  },
  story_re_haixuan_1: {
    badge: '第一次海选（2026-12-29 18:00 — 12-30 15:00）',
    badgeClass: '',
    desc: '已满额教学班不开放；随机抽签，已确认课程不可退选。',
    cta: '结束第一次海选并放榜 →',
  },
  story_re_haixuan_2: {
    badge: '第二次海选（2026-12-30 18:00 — 12-31 15:00）',
    badgeClass: '',
    desc: '最后一轮海选兜底机会！挑还有余量的正常班锁死。',
    cta: '结束第二次海选并放榜 →',
  },
  story_final_grab: {
    badge: '跨年夜抢选后半阶段（2026-12-31 20:45）',
    badgeClass: 'success',
    desc: '已取消限制并解锁退改选，先到先得！AI 同学实时抢课与偶尔退课放出捡漏名额。',
    cta: '结算最终战报 🏆',
  },
  speedrun_countdown: {
    badge: '即将开闸：20:44:55',
    badgeClass: 'danger',
    desc: '倒计时结束后 90 秒极限开抢，请做好手速准备！',
  },
  speedrun_live: {
    badge: '纯抢选极限模式（先到先得）',
    badgeClass: 'success',
    desc: '目标：抢齐 6 门主修 + 1 门体育 + 1 门高分通识！注意防 WAF 限流。',
    cta: '提前交卷结算 🏆',
  },
};

export function hasTimeOverlap(a: Section, b: Section): boolean {
  for (const sa of a.timeSlots) {
    for (const sb of b.timeSlots) {
      if (sa.day === sb.day && sa.start <= sb.end && sb.start <= sa.end) {
        return true;
      }
    }
  }
  return false;
}

export const CoursePortal: React.FC<CoursePortalProps> = ({
  courses,
  profile,
  phase,
  enrolledCounts,
  hiddenFullSections,
  enrollments,
  timeLeft,
  toast,
  soundEnabled,
  tickerEnabled,
  showActBrief,
  crashClockText,
  crashPhaseOpened,
  onDismissActBrief,
  onToggleSound,
  onToggleTicker,
  onSelect,
  onRequestDrop,
  onOpenReview,
  onOpenNotice,
  onOpenSettings,
  onOpenTutorial,
  onOpenAchievements,
  onTriggerKickout,
  onRefresh,
  onAdvanceRound,
  onSwitchToLogin,
  onLazyExpand,
}) => {
  const isRepair = phase === 'story_repair_window';
  const isStory = phase.startsWith('story_');
  const [activeTab, setActiveTab] = useState<CourseCategory>('major');

  // When entering repair window, 主修课程 tab vanishes -> switch to pe
  useEffect(() => {
    if (isRepair && activeTab === 'major') {
      setActiveTab('pe');
    }
  }, [isRepair, activeTab]);

  // 正方多行筛选条件（draft vs applied）
  const [draftQuery, setDraftQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [genEdFilter, setGenEdFilter] = useState<'all' | GenEdModule>('all');
  const [dayFilter, setDayFilter] = useState<'all' | number>('all');
  const [availFilter, setAvailFilter] = useState<'all' | 'has' | 'none'>('all');
  const [conflictFilter, setConflictFilter] = useState<'all' | 'no'>('all');
  const [langFilter, setLangFilter] = useState<'all' | 'zh' | 'other'>('all');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const isLotteryRound =
    phase === 'story_haixuan' || phase === 'story_re_haixuan_1' || phase === 'story_re_haixuan_2';
  const canDropEnrolled = phase === 'story_final_grab' || phase === 'speedrun_live';
  const meta = PHASE_META[phase] ?? PHASE_META.story_haixuan;

  const selectedSectionIds = useMemo(
    () => new Set(enrollments.map((e) => e.sectionId)),
    [enrollments]
  );

  const selectedSections = useMemo(() => {
    const out: { courseId: string; section: Section }[] = [];
    for (const e of enrollments) {
      const c = courses.find((item) => item.id === e.courseId);
      const s = c?.sections.find((sec) => sec.id === e.sectionId);
      if (c && s) out.push({ courseId: c.id, section: s });
    }
    return out;
  }, [enrollments, courses]);

  const checkConflict = (courseId: string, section: Section) => {
    return selectedSections.some(
      (sel) => sel.courseId !== courseId && hasTimeOverlap(sel.section, section)
    );
  };

  const visibleCourses = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();
    return courses
      .filter((c) => c.category === activeTab)
      .filter((c) => activeTab !== 'gened' || genEdFilter === 'all' || c.genEdModule === genEdFilter)
      .map((c) => {
        const secs = c.sections.filter((s) => {
          if (hiddenFullSections.has(s.id) && !selectedSectionIds.has(s.id)) return false;
          if (q) {
            const hay = `${c.code} ${c.name} ${s.teacher} ${s.sectionCode} ${c.college}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          if (dayFilter !== 'all' && !s.timeSlots.some((ts) => ts.day === dayFilter)) return false;
          const cnt = enrolledCounts[s.id] ?? s.initialEnrolled;
          if (availFilter === 'has' && cnt >= s.capacity && !selectedSectionIds.has(s.id))
            return false;
          if (availFilter === 'none' && cnt < s.capacity) return false;
          if (conflictFilter === 'no' && checkConflict(c.id, s) && !selectedSectionIds.has(s.id))
            return false;
          if (langFilter === 'zh' && s.language !== '中文') return false;
          if (langFilter === 'other' && s.language === '中文') return false;
          return true;
        });
        return { ...c, sections: secs };
      })
      .filter((c) => c.sections.length > 0);
  }, [
    courses,
    activeTab,
    genEdFilter,
    appliedQuery,
    dayFilter,
    availFilter,
    conflictFilter,
    langFilter,
    hiddenFullSections,
    enrolledCounts,
    selectedSectionIds,
    selectedSections,
  ]);

  const handleToggleCourse = (id: string) => {
    const currentlyCollapsed = !!collapsed[id];
    if (currentlyCollapsed) {
      onLazyExpand(() => {
        setCollapsed((prev) => ({ ...prev, [id]: false }));
      });
    } else {
      setCollapsed((prev) => ({ ...prev, [id]: true }));
    }
  };

  const handleResetFilters = () => {
    setDraftQuery('');
    setAppliedQuery('');
    setGenEdFilter('all');
    setDayFilter('all');
    setAvailFilter('all');
    setConflictFilter('all');
    setLangFilter('all');
  };

  const totalCredits = enrollments.reduce((sum, e) => {
    const c = courses.find((x) => x.id === e.courseId);
    return sum + (c?.credits ?? 0);
  }, 0);

  return (
    <div className="portal-shell">
      {/* 保留交大红顶栏 */}
      <header className="portal-header">
        <div className="portal-header-left">
          <span className="portal-logo">上海交通大学教学信息服务网 · 自主选课</span>
          <span className="brand-badge">模拟版</span>
          <span style={{ fontSize: 12, opacity: 0.9 }}>
            {profile.name}（{profile.studentId}）
          </span>
        </div>
        <div className="portal-header-right">
          <button type="button" className="hdr-btn warn" onClick={onOpenNotice}>
            📢 教务处通知
          </button>
          <button type="button" className="hdr-btn" onClick={onOpenTutorial}>
            ❓ 新手教程
          </button>
          <button type="button" className="hdr-btn" onClick={onOpenAchievements}>
            🏅 成就图鉴
          </button>
          <button type="button" className="hdr-btn" onClick={onToggleSound} title="开关提示音">
            {soundEnabled ? '🔊 音效' : '🔇 静音'}
          </button>
          {!tickerEnabled && (
            <button type="button" className="hdr-btn" onClick={onToggleTicker}>
              💬 弹幕
            </button>
          )}
          <button type="button" className="hdr-btn" onClick={onRefresh}>
            ↻ 刷新
          </button>
          <button type="button" className="hdr-btn" onClick={onOpenSettings}>
            ⚙ 设置
          </button>
          <button type="button" className="hdr-btn" onClick={onTriggerKickout} title="模拟多标签页被踢下线">
            多端踢下线
          </button>
          <button type="button" className="hdr-btn" onClick={onSwitchToLogin}>
            退出重开
          </button>
        </div>
      </header>

      {/* 8 幕剧情时间轴 */}
      {isStory && <TimelineStepper current={phase} />}

      {/* 实时水群吐槽滚动条 */}
      <DanmakuTicker phase={phase} enabled={tickerEnabled} onToggle={onToggleTicker} />

      {/* 轮次状态栏 */}
      <div className="round-banner">
        <div className="round-info">
          <span className={`round-pill ${meta.badgeClass}`}>{meta.badge}</span>
          {phase === 'story_2045_crash' && crashClockText && (
            <span className={`timer-badge ${crashPhaseOpened ? 'urgent' : ''}`}>
              {crashClockText}
            </span>
          )}
          {timeLeft !== null && (
            <span className={`timer-badge ${timeLeft <= 15 ? 'urgent' : ''}`}>
              {phase === 'speedrun_countdown' ? `开闸倒计时 ${timeLeft}s` : `剩余 ${timeLeft}s`}
            </span>
          )}
          <span style={{ color: '#4c5661', fontSize: 12 }}>
            本学期选课要求：最低 0 / 最高 50 | 已选学分：<strong>{totalCredits.toFixed(1)}</strong>
          </span>
        </div>
        {meta.cta && (
          <button
            id="tour-cta"
            type="button"
            className={phase === 'story_2045_crash' ? 'btn-crimson' : 'btn-primary'}
            onClick={onAdvanceRound}
          >
            {meta.cta}
          </button>
        )}
      </div>

      {/* 本幕规则简短提示条 */}
      {showActBrief && <ActBriefBanner phase={phase} onDismiss={onDismissActBrief} />}

      {/* 第3幕开闸前的真实正方警告框 */}
      {phase === 'story_2045_crash' && !crashPhaseOpened && (
        <div className="zf-not-open-box">
          <div className="zf-not-open-inner">
            <span style={{ fontSize: 18 }}>ⓘ</span>
            <span>对不起，当前不属于选课阶段，如有需要，请与管理员联系！</span>
          </div>
          <div style={{ marginTop: 6, fontSize: 12, color: '#6b7682' }}>
            （系统时间即将抵达 20:45:00，请做好准备…）
          </div>
        </div>
      )}

      <div className="portal-body">
        <main>
          {/* 正方分类标签页 */}
          <div id="tour-tabs" className="tabs-bar">
            {!isRepair && (
              <button
                type="button"
                className={`tab-btn ${activeTab === 'major' ? 'active' : ''}`}
                onClick={() => setActiveTab('major')}
              >
                主修课程
              </button>
            )}
            <button
              type="button"
              className={`tab-btn ${activeTab === 'pe' ? 'active' : ''}`}
              onClick={() => setActiveTab('pe')}
            >
              板块课(体育（4）)
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'gened' ? 'active' : ''}`}
              onClick={() => setActiveTab('gened')}
            >
              通识课
            </button>
          </div>

          {/* 正方多行筛选区 */}
          <div className="zf-filter-box">
            <div className="zf-filter-row">
              <input
                type="text"
                className="zf-search-input"
                placeholder="请输入课程号、课程名称、教师姓名或开课学院"
                value={draftQuery}
                onChange={(e) => setDraftQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setAppliedQuery(draftQuery);
                }}
              />
              <button
                type="button"
                className="btn-zf-query"
                onClick={() => setAppliedQuery(draftQuery)}
              >
                查询
              </button>
              <button type="button" className="btn-zf-reset" onClick={handleResetFilters}>
                重置条件
              </button>
              <span style={{ marginLeft: 'auto', fontSize: 11.5, color: '#6b7682' }}>
                点击教师姓名或评分查看「SJTU 选课社区」点评
              </span>
            </div>

            <div className="zf-filter-grid">
              {activeTab === 'gened' && (
                <label className="zf-filter-item">
                  <span className="zf-flbl">课程归属：</span>
                  <select
                    value={genEdFilter}
                    onChange={(e) => setGenEdFilter(e.target.value as 'all' | GenEdModule)}
                  >
                    <option value="all">全部</option>
                    <option value="人文学科">人文学科</option>
                    <option value="自然科学">自然科学</option>
                    <option value="艺术修养">艺术修养</option>
                  </select>
                </label>
              )}
              <label className="zf-filter-item">
                <span className="zf-flbl">上课星期：</span>
                <select
                  value={dayFilter}
                  onChange={(e) =>
                    setDayFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                  }
                >
                  <option value="all">全部</option>
                  <option value="1">星期一</option>
                  <option value="2">星期二</option>
                  <option value="3">星期三</option>
                  <option value="4">星期四</option>
                  <option value="5">星期五</option>
                </select>
              </label>
              <label className="zf-filter-item">
                <span className="zf-flbl">有无余量：</span>
                <select
                  value={availFilter}
                  onChange={(e) => setAvailFilter(e.target.value as 'all' | 'has' | 'none')}
                >
                  <option value="all">全部</option>
                  <option value="has">有</option>
                  <option value="none">无</option>
                </select>
              </label>
              <label className="zf-filter-item">
                <span className="zf-flbl">是否冲突：</span>
                <select
                  value={conflictFilter}
                  onChange={(e) => setConflictFilter(e.target.value as 'all' | 'no')}
                >
                  <option value="all">全部</option>
                  <option value="no">不冲突</option>
                </select>
              </label>
              <label className="zf-filter-item">
                <span className="zf-flbl">授课语言：</span>
                <select
                  value={langFilter}
                  onChange={(e) => setLangFilter(e.target.value as 'all' | 'zh' | 'other')}
                >
                  <option value="all">全部</option>
                  <option value="zh">中文</option>
                  <option value="other">其他</option>
                </select>
              </label>
            </div>
          </div>

          {toast && <div className={`toast-bar ${toast.type}`}>{toast.text}</div>}

          <div id="tour-courses">
            {visibleCourses.length === 0 ? (
              <div className="zf-empty-box">
                当前筛选条件下无可选教学班（已满额班在补海选期间不开放）。
              </div>
            ) : (
              visibleCourses.map((course) => {
                const isCollapsed = !!collapsed[course.id];
                const courseEnrollment = enrollments.find((e) => e.courseId === course.id);
                return (
                  <div key={course.id} className="course-panel">
                    <div className="course-panel-hdr" onClick={() => handleToggleCourse(course.id)}>
                      <div className="course-title">
                        <span>
                          ({course.code}) {course.name} — {course.credits.toFixed(1)} 学分
                        </span>
                        {course.genEdModule && (
                          <span className="course-tag">{course.genEdModule}</span>
                        )}
                        <span className="course-tag">教学班个数：{course.sections.length}</span>
                        <span
                          className={`course-tag ${
                            courseEnrollment ? courseEnrollment.status : ''
                          }`}
                        >
                          状态：{courseEnrollment ? (courseEnrollment.status === 'enrolled' ? '已选' : '待筛选') : '未选'}
                        </span>
                      </div>
                      <div style={{ fontSize: 12 }}>{isCollapsed ? '▼ 展开' : '▲ 收起'}</div>
                    </div>

                    {!isCollapsed && (
                      <div className="table-scroll">
                        <table className="section-table zf-table">
                          <thead>
                            <tr>
                              <th>教学班</th>
                              <th>上课教师</th>
                              <th>上课时间</th>
                              <th>教学地点</th>
                              <th>开课学院</th>
                              <th>校区</th>
                              <th>选课备注</th>
                              <th>课程性质</th>
                              <th>授课语言</th>
                              <th>已选/容量</th>
                              <th style={{ width: 84, textAlign: 'center' }}>操作</th>
                            </tr>
                          </thead>
                          <tbody>
                            {course.sections.map((section) => {
                              const enrolledNum =
                                enrolledCounts[section.id] ?? section.initialEnrolled;
                              const isOver = enrolledNum > section.capacity;
                              const isFull = enrolledNum >= section.capacity;
                              const enrollment = enrollments.find((e) => e.sectionId === section.id);
                              const conflict = !enrollment && checkConflict(course.id, section);
                              const sameCoursePicked =
                                !enrollment && enrollments.some((e) => e.courseId === course.id);
                              const ratingClass =
                                section.review.rating >= 4.3
                                  ? 'high'
                                  : section.review.rating >= 3.0
                                  ? 'mid'
                                  : 'low';
                              const probPct = isLotteryRound
                                ? enrolledNum <= section.capacity
                                  ? 100
                                  : Math.round((section.capacity / enrolledNum) * 100)
                                : null;

                              return (
                                <tr
                                  key={section.id}
                                  className={
                                    enrollment ? 'row-selected' : conflict ? 'row-conflict' : ''
                                  }
                                >
                                  <td className="zf-sec-code">{section.sectionCode}</td>
                                  <td>
                                    <button
                                      type="button"
                                      className="teacher-link"
                                      onClick={() => onOpenReview(course, section)}
                                    >
                                      【{section.teacher}】
                                    </button>
                                    <div style={{ fontSize: 10.5, color: '#6b7682' }}>
                                      {section.title}
                                    </div>
                                    <button
                                      type="button"
                                      className={`rating-chip ${ratingClass}`}
                                      style={{ marginTop: 2 }}
                                      onClick={() => onOpenReview(course, section)}
                                    >
                                      ★ {section.review.rating.toFixed(1)}（{section.review.reviewCount}）
                                    </button>
                                  </td>
                                  <td style={{ minWidth: 140 }}>
                                    {section.timeText}
                                    {conflict && (
                                      <div
                                        style={{ color: '#d93025', fontWeight: 700, fontSize: 11 }}
                                      >
                                        ⚠ 时间冲突
                                      </div>
                                    )}
                                  </td>
                                  <td>{section.location}</td>
                                  <td>{course.college}</td>
                                  <td>{section.campus}</td>
                                  <td style={{ color: '#7c5200', fontSize: 11.5 }}>
                                    {section.note ?? '无'}
                                  </td>
                                  <td>{course.property}</td>
                                  <td>{section.language}</td>
                                  <td>
                                    <span
                                      className={`cap-text ${isOver ? 'over' : isFull ? 'full' : 'ok'}`}
                                    >
                                      {enrolledNum}/{section.capacity}
                                    </span>
                                    {probPct !== null && (
                                      <span className="prob-sub">中签 ≈ {probPct}%</span>
                                    )}
                                    {!isLotteryRound && isFull && !enrollment && (
                                      <span className="prob-sub" style={{ color: '#c5221f' }}>
                                        已满
                                      </span>
                                    )}
                                  </td>
                                  <td style={{ textAlign: 'center' }}>
                                    {isRepair ? (
                                      <button type="button" className="btn-select" disabled>
                                        修复中
                                      </button>
                                    ) : enrollment ? (
                                      enrollment.status === 'enrolled' && !canDropEnrolled ? (
                                        <button type="button" className="btn-locked" disabled>
                                          已选
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          className="btn-drop"
                                          onClick={() => onRequestDrop(section.id)}
                                        >
                                          退选
                                        </button>
                                      )
                                    ) : (
                                      <button
                                        type="button"
                                        className="btn-select"
                                        disabled={
                                          phase === 'speedrun_countdown' ||
                                          (!isLotteryRound &&
                                            isFull &&
                                            phase !== 'story_2045_crash') ||
                                          sameCoursePicked
                                        }
                                        onClick={() => onSelect(course, section)}
                                      >
                                        {sameCoursePicked
                                          ? '已选他班'
                                          : !isLotteryRound &&
                                            isFull &&
                                            phase !== 'story_2045_crash'
                                          ? '已满'
                                          : '选课'}
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div className="zf-end-marker">......已到最后......</div>
          </div>
        </main>

        <SelectedDrawer
          enrollments={enrollments}
          canDropEnrolled={canDropEnrolled}
          readOnly={isRepair}
          onRequestDrop={onRequestDrop}
        />
      </div>
    </div>
  );
};
