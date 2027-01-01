import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { DEGRADED_AI_GHOST_COURSES } from '../data/shuiyuan';
import { hasTimeOverlap } from '../utils/schedule';
import { getEffectiveCapacity } from '../utils/campusEvents';

export { hasTimeOverlap };

type PortalTab = 'major' | 'ethnic' | 'intl' | 'pe' | 'gened' | 'public';
type CapacitySort = 'default' | 'avail_desc' | 'enrolled_desc';

export type CrashPortalMode =
  | 'not_open'
  | 'frozen_portal'
  | 'raw_html_broken'
  | 'blank_loading'
  | 'stale_empty';

interface CoursePortalProps {
  courses: Course[];
  profile: StudentProfile;
  phase: RoundPhase;
  enrolledCounts: Record<string, number>;
  capacityOverrides?: Record<string, number>;
  hiddenFullSections: Set<string>;
  enrollments: Enrollment[];
  toast: { type: 'info' | 'success' | 'error'; text: string } | null;
  crashPortalMode?: CrashPortalMode;
  migrationPostZero?: boolean;
  showDegradedAiCourses?: boolean;
  creditsGlitchZero?: boolean;
  portalFrozen?: boolean;
  ghostSectionId?: string | null;
  isBusy?: boolean;
  onCrashPortalInteract?: (
    action: 'select' | 'tab' | 'filter' | 'expand',
    sectionId?: string
  ) => void;
  onSelect: (course: Course, section: Section) => void;
  onRequestDrop: (sectionId: string) => void;
  onOpenTimetableModal: () => void;
  onLazyExpand: (cb: () => void) => void;
  focusTarget?: { courseId: string; category: CourseCategory; nonce: number } | null;
  onConsumeFocusTarget?: () => void;
}

const ROUND_INFO: Record<string, { name: string; range: string }> = {
  story_haixuan: { name: '海选', range: '2026-12-16 13:00:00 - 2026-12-21 09:00:00' },
  story_2045_crash: { name: '抢选', range: '2026-12-28 20:45:00 - 2027-01-04 17:00:00' },
  story_repair_window: { name: '第一次海选', range: '2026-12-29 18:00:00 - 2026-12-30 15:00:00' },
  story_re_haixuan_1: { name: '第一次海选', range: '2026-12-29 18:00:00 - 2026-12-30 15:00:00' },
  story_re_haixuan_2: { name: '第二次海选', range: '2026-12-30 18:00:00 - 2026-12-31 15:00:00' },
  story_migration_eve: { name: '抢选后半阶段', range: '2026-12-31 20:45:00 - 2027-01-04 17:00:00' },
  story_final_grab: { name: '抢选后半阶段', range: '2026-12-31 20:45:00 - 2027-01-04 17:00:00' },
  speedrun_countdown: { name: '抢选', range: '2026-12-28 20:45:00 - 2027-01-04 17:00:00' },
  speedrun_live: { name: '抢选', range: '2026-12-28 20:45:00 - 2027-01-04 17:00:00' },
};

export const CoursePortal: React.FC<CoursePortalProps> = ({
  courses,
  profile,
  phase,
  enrolledCounts,
  capacityOverrides,
  hiddenFullSections,
  enrollments,
  toast,
  crashPortalMode = 'not_open',
  migrationPostZero = false,
  showDegradedAiCourses = false,
  creditsGlitchZero = false,
  portalFrozen = false,
  ghostSectionId = null,
  isBusy = false,
  onCrashPortalInteract,
  onSelect,
  onRequestDrop,
  onOpenTimetableModal,
  onLazyExpand,
  focusTarget = null,
  onConsumeFocusTarget,
}) => {
  const isRepair = phase === 'story_repair_window';
  const isCrashPhase = phase === 'story_2045_crash';
  const [activeTab, setActiveTab] = useState<PortalTab>('major');
  const [frozenClickingId, setFrozenClickingId] = useState<string | null>(null);
  const [tabRateAlert, setTabRateAlert] = useState<string | null>(null);
  const [draftQuery, setDraftQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [genEdFilter, setGenEdFilter] = useState<'all' | GenEdModule>('all');
  const [dayFilter, setDayFilter] = useState<'all' | number>('all');
  const [availFilter, setAvailFilter] = useState<'all' | 'has' | 'none'>('all');
  const [conflictFilter, setConflictFilter] = useState<'all' | 'no'>('all');
  const [langFilter, setLangFilter] = useState<'all' | 'zh' | 'other'>('all');
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [capacitySort, setCapacitySort] = useState<CapacitySort>('default');
  const [detailTarget, setDetailTarget] = useState<{ course: Course; section: Section } | null>(
    null
  );
  const tabSwitchTimesRef = useRef<number[]>([]);

  const selectedSectionIds = useMemo(
    () => new Set(enrollments.map((e) => e.sectionId)),
    [enrollments]
  );

  useEffect(() => {
    if (!isBusy && !portalFrozen) {
      setFrozenClickingId(null);
    }
  }, [isBusy, portalFrozen, phase, crashPortalMode]);

  useEffect(() => {
    if (!tabRateAlert && !detailTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (detailTarget) setDetailTarget(null);
        else if (tabRateAlert) setTabRateAlert(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tabRateAlert, detailTarget]);

  useEffect(() => {
    if (isRepair && activeTab === 'major') {
      setActiveTab('pe');
    }
  }, [isRepair, activeTab]);

  useEffect(() => {
    setDraftQuery('');
    setAppliedQuery('');
    setGenEdFilter('all');
    setDayFilter('all');
    setAvailFilter('all');
    setConflictFilter('all');
    setLangFilter('all');
    setTabRateAlert(null);
    setDetailTarget(null);
    setCapacitySort('default');
    tabSwitchTimesRef.current = [];
    if (phase === 'story_re_haixuan_1') {
      setActiveTab('major');
    } else if (
      phase === 'story_2045_crash' &&
      (activeTab === 'ethnic' || activeTab === 'intl' || activeTab === 'public')
    ) {
      setActiveTab('major');
    }
  }, [phase]);

  useEffect(() => {
    if (
      phase === 'story_2045_crash' &&
      (crashPortalMode === 'frozen_portal' || crashPortalMode === 'raw_html_broken')
    ) {
      const firstMatch = courses.find(
        (c) =>
          c.category === activeTab &&
          c.sections.some((s) => !hiddenFullSections.has(s.id) || selectedSectionIds.has(s.id))
      );
      setExpandedCourseId(firstMatch?.id ?? null);
    } else if (phase === 'story_migration_eve' && migrationPostZero) {
      const categoryCourses = courses.filter(
        (c) =>
          c.category === activeTab &&
          c.sections.some((s) => !hiddenFullSections.has(s.id) || selectedSectionIds.has(s.id))
      );
      const enrolledFirst = categoryCourses.find((c) =>
        enrollments.some((e) => e.courseId === c.id)
      );
      setExpandedCourseId((enrolledFirst ?? categoryCourses[0])?.id ?? null);
    } else {
      setExpandedCourseId(null);
    }
  }, [phase, crashPortalMode, migrationPostZero, courses]);

  useEffect(() => {
    if (!focusTarget) return;
    if (isCrashPhase) return;
    if (isRepair && focusTarget.category === 'major') return;
    setActiveTab(focusTarget.category);
    setDraftQuery('');
    setAppliedQuery('');
    setGenEdFilter('all');
    setDayFilter('all');
    setAvailFilter('all');
    setConflictFilter('all');
    setLangFilter('all');
    setExpandedCourseId(focusTarget.courseId);
    const id = window.setTimeout(() => {
      const el = document.querySelector(`[data-course-id="${focusTarget.courseId}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      onConsumeFocusTarget?.();
    }, 60);
    return () => window.clearTimeout(id);
  }, [focusTarget, isCrashPhase, isRepair, onConsumeFocusTarget]);

  const isLotteryRound =
    phase === 'story_haixuan' || phase === 'story_re_haixuan_1' || phase === 'story_re_haixuan_2';
  const canDropEnrolled = phase === 'story_final_grab' || phase === 'speedrun_live';
  const roundMeta = ROUND_INFO[phase] ?? ROUND_INFO.story_haixuan;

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

  const isEmptyTab = activeTab === 'ethnic' || activeTab === 'intl' || activeTab === 'public';

  const visibleCourses = useMemo(() => {
    if (isEmptyTab) return [];
    const q = appliedQuery.trim().toLowerCase();
    const baseCourses = courses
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
          const cnt = migrationPostZero ? 0 : enrolledCounts[s.id] ?? s.initialEnrolled;
          const cap = getEffectiveCapacity(s, capacityOverrides);
          if (availFilter === 'has' && cnt >= cap && !selectedSectionIds.has(s.id))
            return false;
          if (availFilter === 'none' && cnt < cap) return false;
          if (conflictFilter === 'no' && checkConflict(c.id, s) && !selectedSectionIds.has(s.id))
            return false;
          if (langFilter === 'zh' && s.language !== '中文') return false;
          if (langFilter === 'other' && s.language === '中文') return false;
          return true;
        });
        const sortedSecs =
          capacitySort === 'default'
            ? secs
            : [...secs].sort((a, b) => {
                const ca = migrationPostZero ? 0 : enrolledCounts[a.id] ?? a.initialEnrolled;
                const cb = migrationPostZero ? 0 : enrolledCounts[b.id] ?? b.initialEnrolled;
                const capA = getEffectiveCapacity(a, capacityOverrides);
                const capB = getEffectiveCapacity(b, capacityOverrides);
                if (capacitySort === 'avail_desc') {
                  return capB - cb - (capA - ca);
                }
                return cb - ca;
              });
        return { ...c, sections: sortedSecs };
      })
      .filter((c) => c.sections.length > 0);

    if (showDegradedAiCourses && activeTab === 'major') {
      const ghostFiltered = DEGRADED_AI_GHOST_COURSES.map((c) => {
        const secs = q
          ? c.sections.filter((s) =>
              `${c.code} ${c.name} ${s.teacher} ${s.sectionCode} ${c.college}`
                .toLowerCase()
                .includes(q)
            )
          : c.sections;
        return { ...c, sections: secs };
      }).filter((c) => c.sections.length > 0);
      return [...baseCourses, ...ghostFiltered];
    }

    return baseCourses;
  }, [
    isEmptyTab,
    courses,
    activeTab,
    genEdFilter,
    appliedQuery,
    dayFilter,
    availFilter,
    conflictFilter,
    langFilter,
    capacitySort,
    hiddenFullSections,
    enrolledCounts,
    capacityOverrides,
    migrationPostZero,
    showDegradedAiCourses,
    selectedSectionIds,
    selectedSections,
  ]);

  const totalCredits = enrollments.reduce((sum, e) => {
    const c = courses.find((x) => x.id === e.courseId);
    return sum + (c?.credits ?? 0);
  }, 0);

  const handleToggleCourse = (id: string) => {
    if (isCrashPhase) {
      onCrashPortalInteract?.('expand');
      return;
    }
    if (expandedCourseId === id) {
      setExpandedCourseId(null);
    } else {
      onLazyExpand(() => setExpandedCourseId(id));
    }
  };

  const handleSwitchTab = (tab: PortalTab) => {
    if (tab === activeTab || portalFrozen) return;
    const now = Date.now();
    const recent = tabSwitchTimesRef.current.filter((t) => now - t < 3000);
    const lastTs = recent[recent.length - 1] ?? 0;
    if (now - lastTs < 800 || recent.length >= 2) {
      tabSwitchTimesRef.current = recent;
      setTabRateAlert('您的操作过于频繁，请勿频繁切换页签，稍后再试！');
      return;
    }
    tabSwitchTimesRef.current = [...recent, now];
    if (isCrashPhase) {
      onCrashPortalInteract?.('tab');
      return;
    }
    setExpandedCourseId(null);
    setActiveTab(tab);
  };

  const handleFilterInteract = (cb: () => void) => {
    if (isCrashPhase) {
      onCrashPortalInteract?.('filter');
      return;
    }
    cb();
  };

  const handleReset = () => {
    if (isCrashPhase) {
      onCrashPortalInteract?.('filter');
      return;
    }
    setDraftQuery('');
    setAppliedQuery('');
    setGenEdFilter('all');
    setDayFilter('all');
    setAvailFilter('all');
    setConflictFilter('all');
    setLangFilter('all');
  };

  // Authentic "不属于选课阶段" screen when Act 3 has not yet loaded the portal
  if (isCrashPhase && crashPortalMode === 'not_open') {
    return (
      <div className="zf-page">
        <div className="zf-red-hdr">
          <div className="zf-red-hdr-left">
            <span className="zf-sys-name">海上浇透大学教学信息服务网</span>
            <span className="zf-sys-sub">自主选课</span>
          </div>
          <div className="zf-red-hdr-right">{profile.name}</div>
        </div>
        <div className="zf-not-open-screen">
          <div className="zf-alert-warning">
            对不起，当前不属于选课阶段，如有需要，请与管理员联系！
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`zf-page ${portalFrozen ? 'zf-portal-frozen' : ''} ${
        isCrashPhase && crashPortalMode === 'raw_html_broken' ? 'zf-raw-html' : ''
      }`}
    >
      {/* 纯净交大红顶栏：仅保留原版文字与用户名 */}
      <div className="zf-red-hdr">
        <div className="zf-red-hdr-left">
          <span className="zf-sys-name">海上浇透大学教学信息服务网</span>
          <span className="zf-sys-sub">自主选课</span>
        </div>
        <div className="zf-red-hdr-right">{profile.name}</div>
      </div>

      {/* 原版选课轮次与学分要求栏 */}
      <div className="zf-info-bar">
        <span>
          <strong>2026-2027</strong> 学年 <strong>2</strong> 学期 <strong>{roundMeta.name}</strong>
          <span className="zf-info-range">（选课时间：{roundMeta.range}）</span>
        </span>
        <span>
          本学期选课要求：总学分最低 <strong>0</strong>，最高 <strong>50</strong>
          <span style={{ marginLeft: 16 }}>
            本学期已选学分：<strong style={{ color: '#a6192e' }}>{(creditsGlitchZero ? 0 : totalCredits).toFixed(1)}</strong>
          </span>
        </span>
      </div>

      <div className="zf-content">
        {/* 原版 6 分类标签页 */}
        <div className="zf-tabs">
          {!isRepair && (
            <button
              type="button"
              className={`zf-tab ${activeTab === 'major' ? 'active' : ''}`}
              onClick={() => handleSwitchTab('major')}
            >
              主修课程
            </button>
          )}
          <button
            type="button"
            className={`zf-tab ${activeTab === 'ethnic' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('ethnic')}
          >
            民族生课程
          </button>
          <button
            type="button"
            className={`zf-tab ${activeTab === 'intl' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('intl')}
          >
            留学生及港澳台生
          </button>
          <button
            type="button"
            className={`zf-tab ${activeTab === 'pe' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('pe')}
          >
            板块课(体育（4）)
          </button>
          <button
            type="button"
            className={`zf-tab ${activeTab === 'gened' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('gened')}
          >
            通识课
          </button>
          <button
            type="button"
            className={`zf-tab ${activeTab === 'public' ? 'active' : ''}`}
            onClick={() => handleSwitchTab('public')}
          >
            公共选修课
          </button>
        </div>

        {/* 正方 Bootstrap-3 筛选框 */}
        <div className="zf-filter-box">
          <div className="zf-filter-row">
            <input
              type="text"
              className="zf-search-input"
              placeholder="请输入课程号、课程名称、教师姓名"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFilterInteract(() => setAppliedQuery(draftQuery));
              }}
            />
            <button
              type="button"
              className="btn-zf-query"
              onClick={() => handleFilterInteract(() => setAppliedQuery(draftQuery))}
            >
              查询
            </button>
            <button type="button" className="btn-zf-reset" onClick={handleReset}>
              重置条件
            </button>
            <button
              type="button"
              className="zf-filter-toggle-btn"
              onClick={() => setFiltersOpen((v) => !v)}
            >
              {filtersOpen ? '收起筛选 ▴' : '展开筛选 ▾'}
            </button>
          </div>

          {filtersOpen && <div className="zf-filter-tags">
            {activeTab === 'gened' && (
              <div className="zf-tag-group">
                <span className="zf-tag-lbl">课程归属：</span>
                {(['all', '人文学科', '自然科学', '艺术修养'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`zf-tag-opt ${genEdFilter === m ? 'active' : ''}`}
                    onClick={() => handleFilterInteract(() => setGenEdFilter(m))}
                  >
                    {m === 'all' ? '全部' : m}
                  </button>
                ))}
              </div>
            )}
            <div className="zf-tag-group">
              <span className="zf-tag-lbl">上课星期：</span>
              {([
                ['all', '全部'],
                [1, '星期一'],
                [2, '星期二'],
                [3, '星期三'],
                [4, '星期四'],
                [5, '星期五'],
              ] as const).map(([v, label]) => (
                <button
                  key={String(v)}
                  type="button"
                  className={`zf-tag-opt ${dayFilter === v ? 'active' : ''}`}
                  onClick={() => handleFilterInteract(() => setDayFilter(v))}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="zf-tag-group">
              <span className="zf-tag-lbl">有无余量：</span>
              {([
                ['all', '全部'],
                ['has', '有'],
                ['none', '无'],
              ] as const).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  className={`zf-tag-opt ${availFilter === v ? 'active' : ''}`}
                  onClick={() => handleFilterInteract(() => setAvailFilter(v))}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="zf-tag-group">
              <span className="zf-tag-lbl">是否冲突：</span>
              {([
                ['all', '全部'],
                ['no', '不冲突'],
              ] as const).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  className={`zf-tag-opt ${conflictFilter === v ? 'active' : ''}`}
                  onClick={() => handleFilterInteract(() => setConflictFilter(v))}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="zf-tag-group">
              <span className="zf-tag-lbl">授课语言：</span>
              {([
                ['all', '全部'],
                ['zh', '中文'],
                ['other', '其他'],
              ] as const).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  className={`zf-tag-opt ${langFilter === v ? 'active' : ''}`}
                  onClick={() => handleFilterInteract(() => setLangFilter(v))}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>}
        </div>

        {toast && <div className={`zf-inline-toast ${toast.type}`}>{toast.text}</div>}

        {/* 正方浅绿色手风琴课程列表（无任何评分标签，保持纯净） */}
        {isCrashPhase && crashPortalMode === 'blank_loading' ? (
          <div className="zf-empty-box zf-inline-loading">
            <span className="zf-inline-spinner" />
            <span>正在加载课程数据，请稍候...</span>
          </div>
        ) : isCrashPhase && crashPortalMode === 'stale_empty' ? (
          <div className="zf-empty-box">该类型无可选课程！</div>
        ) : visibleCourses.length === 0 ? (
          <div className="zf-empty-box">该类型无可选课程！</div>
        ) : (
          visibleCourses.map((course) => {
            const isGhostAiCourse = course.id.startsWith('ai-ghost-');
            const isExpanded = expandedCourseId === course.id;
            const courseEnrollment = isGhostAiCourse
              ? undefined
              : enrollments.find((e) => e.courseId === course.id);
            return (
              <div key={course.id} data-course-id={course.id} className="zf-course-panel">
                <div className="zf-course-hdr" onClick={() => handleToggleCourse(course.id)}>
                  <div className="zf-course-hdr-left">
                    <strong>
                      ({course.code}) {course.name} - {course.credits.toFixed(1)} 学分
                    </strong>
                    <span>教学班个数：{course.sections.length}</span>
                    <span>
                      状态：{courseEnrollment ? '已选' : '未选'}
                    </span>
                  </div>
                  <span className="zf-chevron-circle">{isExpanded ? '⌃' : '⌄'}</span>
                </div>

                {isExpanded && (
                  <div className="table-scroll">
                    <table className="zf-real-table">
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
                          <th
                            className="zf-sort-th"
                            title="点击切换按余量/已选人数排序"
                            onClick={() =>
                              setCapacitySort((s) =>
                                s === 'default'
                                  ? 'avail_desc'
                                  : s === 'avail_desc'
                                  ? 'enrolled_desc'
                                  : 'default'
                              )
                            }
                          >
                            已选/容量{' '}
                            <span className="zf-sort-icon">
                              {capacitySort === 'avail_desc'
                                ? '↓余量'
                                : capacitySort === 'enrolled_desc'
                                ? '↑已选'
                                : '↕'}
                            </span>
                          </th>
                          <th style={{ textAlign: 'center', width: 72 }}>操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {course.sections.map((section) => {
                          const enrolledNum = isGhostAiCourse
                            ? 0
                            : enrolledCounts[section.id] ?? section.initialEnrolled;
                          const displayEnrolledNum =
                            migrationPostZero || isGhostAiCourse ? 0 : enrolledNum;
                          const effCap = isGhostAiCourse
                            ? section.capacity
                            : getEffectiveCapacity(section, capacityOverrides);
                          const isFull = !isGhostAiCourse && displayEnrolledNum >= effCap;
                          const enrollment = isGhostAiCourse
                            ? undefined
                            : enrollments.find((e) => e.sectionId === section.id);
                          const isGhost =
                            !isGhostAiCourse &&
                            !!ghostSectionId &&
                            ghostSectionId === section.id;
                          const isEffectivelyPicked = !!enrollment || isGhost;
                          const conflict =
                            !isGhostAiCourse &&
                            !isEffectivelyPicked &&
                            checkConflict(course.id, section);
                          const sameCoursePicked =
                            !isGhostAiCourse &&
                            !isEffectivelyPicked &&
                            enrollments.some((e) => e.courseId === course.id);

                          return (
                            <tr
                              key={section.id}
                              className={isEffectivelyPicked ? 'zf-row-picked' : ''}
                            >
                              <td
                                className="zf-link-cell zf-clickable"
                                title="点击查看教学班详细信息"
                                onClick={() => setDetailTarget({ course, section })}
                              >
                                {section.sectionCode}
                              </td>
                              <td>
                                <div className="zf-teacher-name">【{section.teacher}】</div>
                                <div className="zf-teacher-title">{section.title}</div>
                              </td>
                              <td>
                                {section.timeText}
                                {conflict && <div className="zf-conflict-txt">时间冲突</div>}
                              </td>
                              <td>{section.location}</td>
                              <td>{course.college}</td>
                              <td>{section.campus}</td>
                              <td>{section.note ?? ''}</td>
                              <td>{course.property}</td>
                              <td>{section.language}</td>
                              <td
                                className={
                                  migrationPostZero || isGhostAiCourse
                                    ? ''
                                    : displayEnrolledNum > effCap
                                    ? 'zf-cap-over'
                                    : isFull
                                    ? 'zf-cap-full'
                                    : ''
                                }
                              >
                                {displayEnrolledNum}/{effCap}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                {isGhostAiCourse ? (
                                  <span className="zf-op-text-banned">禁选</span>
                                ) : migrationPostZero ? (
                                  enrollment ? (
                                    <span className="zf-op-text-enrolled">已选</span>
                                  ) : (
                                    <span className="zf-op-text-banned">禁选</span>
                                  )
                                ) : isRepair ? (
                                  <button type="button" className="zf-op-btn" disabled>
                                    选课
                                  </button>
                                ) : isGhost ? (
                                  <button type="button" className="zf-op-btn locked" disabled>
                                    已选
                                  </button>
                                ) : enrollment ? (
                                  enrollment.status === 'enrolled' && !canDropEnrolled ? (
                                    <button type="button" className="zf-op-btn locked" disabled>
                                      已选
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="zf-op-btn drop"
                                      onClick={() => onRequestDrop(section.id)}
                                    >
                                      退选
                                    </button>
                                  )
                                ) : (
                                  <button
                                    type="button"
                                    className="zf-op-btn pick"
                                    disabled={
                                      phase === 'speedrun_countdown' ||
                                      (!isCrashPhase && !isLotteryRound && isFull) ||
                                      sameCoursePicked ||
                                      (isCrashPhase && frozenClickingId === section.id)
                                    }
                                    onClick={() => {
                                      if (isCrashPhase) {
                                        if (portalFrozen || isBusy) return;
                                        setFrozenClickingId(section.id);
                                        onCrashPortalInteract?.('select', section.id);
                                        return;
                                      }
                                      if (isBusy) return;
                                      onSelect(course, section);
                                    }}
                                  >
                                    {isCrashPhase && frozenClickingId === section.id ? '选课中...' : '选课'}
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

      {/* 右侧贴边浮动「选课信息」抽屉 */}
      <SelectedDrawer
        enrollments={enrollments}
        canDropEnrolled={canDropEnrolled}
        readOnly={isRepair || isCrashPhase || migrationPostZero}
        onRequestDrop={onRequestDrop}
        onOpenTimetableModal={onOpenTimetableModal}
      />

      {detailTarget && (
        <div className="modal-backdrop" onClick={() => setDetailTarget(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: 560 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-hdr">
              <strong>教学班详细信息</strong>
              <button
                type="button"
                className="btn-zf-reset"
                onClick={() => setDetailTarget(null)}
              >
                关闭
              </button>
            </div>
            <div className="modal-body">
              <table className="zf-detail-table">
                <tbody>
                  <tr>
                    <th>课程号</th>
                    <td>{detailTarget.course.code}</td>
                    <th>课程名称</th>
                    <td>{detailTarget.course.name}</td>
                  </tr>
                  <tr>
                    <th>教学班</th>
                    <td colSpan={3}>{detailTarget.section.sectionCode}</td>
                  </tr>
                  <tr>
                    <th>授课教师</th>
                    <td>
                      {detailTarget.section.teacher}（{detailTarget.section.title}）
                    </td>
                    <th>学分</th>
                    <td>{detailTarget.course.credits.toFixed(1)}</td>
                  </tr>
                  <tr>
                    <th>开课学院</th>
                    <td>{detailTarget.course.college}</td>
                    <th>校区</th>
                    <td>{detailTarget.section.campus}</td>
                  </tr>
                  <tr>
                    <th>上课时间</th>
                    <td colSpan={3}>{detailTarget.section.timeText}</td>
                  </tr>
                  <tr>
                    <th>教学地点</th>
                    <td>{detailTarget.section.location}</td>
                    <th>授课语言</th>
                    <td>{detailTarget.section.language}</td>
                  </tr>
                  <tr>
                    <th>课程性质</th>
                    <td>{detailTarget.course.property}</td>
                    <th>已选/容量</th>
                    <td>
                      {migrationPostZero || detailTarget.course.id.startsWith('ai-ghost-')
                        ? 0
                        : enrolledCounts[detailTarget.section.id] ??
                          detailTarget.section.initialEnrolled}
                      /
                      {detailTarget.course.id.startsWith('ai-ghost-')
                        ? detailTarget.section.capacity
                        : getEffectiveCapacity(detailTarget.section, capacityOverrides)}
                    </td>
                  </tr>
                  <tr>
                    <th>选课备注</th>
                    <td colSpan={3}>{detailTarget.section.note || '无'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="modal-ftr">
              <button
                type="button"
                className="btn-zf-query"
                onClick={() => setDetailTarget(null)}
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}

      {tabRateAlert && (
        <div className="modal-backdrop" onClick={() => setTabRateAlert(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: 380 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-hdr">
              <strong>提示</strong>
            </div>
            <div className="modal-body">{tabRateAlert}</div>
            <div className="modal-ftr">
              <button
                type="button"
                className="btn-zf-query"
                onClick={() => setTabRateAlert(null)}
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
