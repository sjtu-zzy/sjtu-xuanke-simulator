import React, { useMemo, useState } from 'react';
import {
  Course,
  CourseCategory,
  Enrollment,
  GenEdModule,
  RoundPhase,
  Section,
} from '../types';
import { SelectedDrawer } from './SelectedDrawer';

interface CoursePortalProps {
  courses: Course[];
  phase: RoundPhase;
  enrolledCounts: Record<string, number>;
  hiddenFullSections: Set<string>;
  enrollments: Enrollment[];
  timeLeft: number | null;
  toast: { type: 'info' | 'success' | 'error'; text: string } | null;
  onSelect: (course: Course, section: Section) => void;
  onRequestDrop: (sectionId: string) => void;
  onOpenReview: (course: Course, section: Section) => void;
  onOpenNotice: () => void;
  onOpenSettings: () => void;
  onTriggerKickout: () => void;
  onRefresh: () => void;
  onAdvanceRound: () => void;
  onSwitchToLogin: () => void;
}

const PHASE_META: Record<
  string,
  { badge: string; badgeClass: string; desc: string; cta?: string }
> = {
  story_haixuan: {
    badge: '海选阶段（随机抽签）',
    badgeClass: '',
    desc: '不限人数，与先后无关；热门神仙班超容后将随机筛人。选完心仪课程后点击右侧按钮放榜！',
    cta: '结束海选并放榜 →',
  },
  story_2045_crash: {
    badge: '20:45 抢选生死时速（疑似炸服）',
    badgeClass: 'danger',
    desc: '服务器负载 999%！试着点击任意「选课」或「刷新」感受一下 20:45 的灵魂折磨吧。',
    cta: '继续硬刚刷新 (F5)',
  },
  story_re_haixuan_1: {
    badge: '第一次海选（临时调整）',
    badgeClass: '',
    desc: '已满额班已自动隐藏！随机抽签，已确认课程不可退选；你可以先赌剩余好班，第二次海选再兜底。',
    cta: '结束第一次海选并放榜 →',
  },
  story_re_haixuan_2: {
    badge: '第二次海选（临时调整）',
    badgeClass: '',
    desc: '最后一轮海选兜底机会！挑还有余量的正常班锁死吧，下一轮就是跨年夜先到先得了。',
    cta: '结束第二次海选并放榜 →',
  },
  story_final_grab: {
    badge: '跨年夜 20:45 抢选后半阶段（先到先得）',
    badgeClass: 'success',
    desc: '已解锁退改选！AI 同学也在实时抢课与偶尔退课捡漏，抢齐后即可点击结算战报。',
    cta: '结算最终战报 🏆',
  },
  speedrun_countdown: {
    badge: '即将开闸：20:44:55',
    badgeClass: 'danger',
    desc: '倒计时结束后 90 秒极限开抢，请做好手速准备！（狂点太快会触发风控冷却哦）',
  },
  speedrun_live: {
    badge: '纯抢选极限模式（先到先得）',
    badgeClass: 'success',
    desc: '目标：尽量抢齐 5 门主修 + 1 门体育 + 1 门高分通识！余量实时减少，满班偶尔有人退课可捡漏。',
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
  phase,
  enrolledCounts,
  hiddenFullSections,
  enrollments,
  timeLeft,
  toast,
  onSelect,
  onRequestDrop,
  onOpenReview,
  onOpenNotice,
  onOpenSettings,
  onTriggerKickout,
  onRefresh,
  onAdvanceRound,
  onSwitchToLogin,
}) => {
  const [activeTab, setActiveTab] = useState<CourseCategory>('major');
  const [searchText, setSearchText] = useState('');
  const [genEdFilter, setGenEdFilter] = useState<'all' | GenEdModule>('all');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [hideConflict, setHideConflict] = useState(false);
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
    const q = searchText.trim().toLowerCase();
    return courses
      .filter((c) => c.category === activeTab)
      .filter((c) => activeTab !== 'gened' || genEdFilter === 'all' || c.genEdModule === genEdFilter)
      .map((c) => {
        const secs = c.sections.filter((s) => {
          if (hiddenFullSections.has(s.id) && !selectedSectionIds.has(s.id)) return false;
          if (q) {
            const hay = `${c.code} ${c.name} ${s.teacher} ${s.sectionCode}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          const cnt = enrolledCounts[s.id] ?? s.initialEnrolled;
          if (onlyAvailable && cnt >= s.capacity && !selectedSectionIds.has(s.id)) return false;
          if (hideConflict && checkConflict(c.id, s) && !selectedSectionIds.has(s.id)) return false;
          return true;
        });
        return { ...c, sections: secs };
      })
      .filter((c) => c.sections.length > 0);
  }, [
    courses,
    activeTab,
    genEdFilter,
    searchText,
    onlyAvailable,
    hideConflict,
    hiddenFullSections,
    enrolledCounts,
    selectedSectionIds,
    selectedSections,
  ]);

  const toggleCourse = (id: string) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="portal-shell">
      <header className="portal-header">
        <div className="portal-header-left">
          <span className="portal-logo">上海交通大学 · 自主选课</span>
          <span className="brand-badge">模拟版</span>
        </div>
        <div className="portal-header-right">
          <button type="button" className="hdr-btn warn" onClick={onOpenNotice}>
            📢 教务处紧急通知
          </button>
          <button type="button" className="hdr-btn" onClick={onRefresh}>
            ↻ 刷新页面
          </button>
          <button type="button" className="hdr-btn" onClick={onOpenSettings}>
            ⚙ 沙盒设置
          </button>
          <button type="button" className="hdr-btn" onClick={onTriggerKickout} title="模拟多标签页被踢下线">
            模拟多端登录
          </button>
          <button type="button" className="hdr-btn" onClick={onSwitchToLogin}>
            退出重开
          </button>
        </div>
      </header>

      <div className="round-banner">
        <div className="round-info">
          <span className={`round-pill ${meta.badgeClass}`}>{meta.badge}</span>
          {timeLeft !== null && (
            <span className={`timer-badge ${timeLeft <= 15 ? 'urgent' : ''}`}>
              {phase === 'speedrun_countdown' ? `开闸倒计时 ${timeLeft}s` : `剩余 ${timeLeft}s`}
            </span>
          )}
          <span style={{ color: '#4c5661', fontSize: 12.5 }}>{meta.desc}</span>
        </div>
        {meta.cta && (
          <button
            type="button"
            className={phase === 'story_2045_crash' ? 'btn-crimson' : 'btn-primary'}
            onClick={onAdvanceRound}
          >
            {meta.cta}
          </button>
        )}
      </div>

      <div className="portal-body">
        <main>
          <div className="tabs-bar">
            <button
              type="button"
              className={`tab-btn ${activeTab === 'major' ? 'active' : ''}`}
              onClick={() => setActiveTab('major')}
            >
              主修课程
            </button>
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

          <div className="filter-bar">
            <input
              type="text"
              placeholder="搜课号、课程名、老师（如：孙笑川 / 马保国 / 雷军）"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            {activeTab === 'gened' && (
              <select
                value={genEdFilter}
                onChange={(e) => setGenEdFilter(e.target.value as 'all' | GenEdModule)}
              >
                <option value="all">全部模块</option>
                <option value="人文学科">人文学科</option>
                <option value="自然科学">自然科学</option>
                <option value="艺术修养">艺术修养</option>
              </select>
            )}
            <label className="filter-check">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
              />
              仅看有余量
            </label>
            <label className="filter-check">
              <input
                type="checkbox"
                checked={hideConflict}
                onChange={(e) => setHideConflict(e.target.checked)}
              />
              隐藏时间冲突
            </label>
            <span style={{ marginLeft: 'auto', fontSize: 11.5, color: '#6b7682' }}>
              提示：点击老师名或评分查看「SJTU 选课社区」评价
            </span>
          </div>

          {toast && <div className={`toast-bar ${toast.type}`}>{toast.text}</div>}

          {visibleCourses.length === 0 ? (
            <div
              style={{
                background: '#fff',
                border: '1px solid #d5dce4',
                borderRadius: 4,
                padding: '32px 16px',
                textAlign: 'center',
                color: '#6b7682',
              }}
            >
              当前筛选条件下没有可选教学班（本轮可能已被全部选满或被过滤条件隐藏）。
            </div>
          ) : (
            visibleCourses.map((course) => {
              const isCollapsed = !!collapsed[course.id];
              const courseEnrollment = enrollments.find((e) => e.courseId === course.id);
              return (
                <div key={course.id} className="course-panel">
                  <div className="course-panel-hdr" onClick={() => toggleCourse(course.id)}>
                    <div className="course-title">
                      <span>
                        ({course.code}) {course.name}
                      </span>
                      <span className="course-tag">{course.credits.toFixed(1)} 学分</span>
                      {course.genEdModule && <span className="course-tag">{course.genEdModule}</span>}
                      {courseEnrollment && (
                        <span className={`course-tag ${courseEnrollment.status}`}>
                          {courseEnrollment.status === 'enrolled' ? '已选上' : '待筛选'}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12 }}>
                      教学班：{course.sections.length} {isCollapsed ? '▼' : '▲'}
                    </div>
                  </div>

                  {!isCollapsed && (
                    <div className="table-scroll">
                      <table className="section-table">
                        <thead>
                          <tr>
                            <th>教学班</th>
                            <th>上课教师 / 社区评分</th>
                            <th>上课时间</th>
                            <th>地点 / 校区</th>
                            <th>已选 / 容量</th>
                            <th style={{ width: 92 }}>操作</th>
                          </tr>
                        </thead>
                        <tbody>
                          {course.sections.map((section) => {
                            const enrolledNum = enrolledCounts[section.id] ?? section.initialEnrolled;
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
                                <td>
                                  <div style={{ fontWeight: 600, color: '#1b4f72' }}>
                                    {section.sectionCode}
                                  </div>
                                  <div style={{ fontSize: 11, color: '#6b7682' }}>
                                    {section.language}
                                  </div>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="teacher-link"
                                    onClick={() => onOpenReview(course, section)}
                                  >
                                    {section.teacher}
                                  </button>{' '}
                                  <span style={{ color: '#6b7682', fontSize: 11 }}>
                                    ({section.title})
                                  </span>
                                  <div style={{ marginTop: 3 }}>
                                    <button
                                      type="button"
                                      className={`rating-chip ${ratingClass}`}
                                      onClick={() => onOpenReview(course, section)}
                                    >
                                      ★ {section.review.rating.toFixed(1)}（{section.review.reviewCount}评）
                                    </button>
                                  </div>
                                </td>
                                <td>
                                  {section.timeText}
                                  {conflict && (
                                    <div style={{ color: '#d93025', fontWeight: 700, fontSize: 11 }}>
                                      ⚠ 与已选课时间冲突
                                    </div>
                                  )}
                                </td>
                                <td>
                                  {section.location} / {section.campus}
                                </td>
                                <td>
                                  <span
                                    className={`cap-text ${isOver ? 'over' : isFull ? 'full' : 'ok'}`}
                                  >
                                    {enrolledNum}/{section.capacity}
                                  </span>
                                  {probPct !== null && (
                                    <span className="prob-sub">
                                      中签率 ≈ {probPct}%
                                    </span>
                                  )}
                                  {!isLotteryRound && isFull && !enrollment && (
                                    <span className="prob-sub" style={{ color: '#c5221f' }}>
                                      已满
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {enrollment ? (
                                    enrollment.status === 'enrolled' && !canDropEnrolled ? (
                                      <button type="button" className="btn-locked" disabled>
                                        已选上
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
                                        (!isLotteryRound && isFull && phase !== 'story_2045_crash') ||
                                        sameCoursePicked
                                      }
                                      onClick={() => onSelect(course, section)}
                                      title={
                                        sameCoursePicked
                                          ? '你已选本课程的其他教学班，请先退选'
                                          : undefined
                                      }
                                    >
                                      {sameCoursePicked
                                        ? '已选他班'
                                        : !isLotteryRound && isFull && phase !== 'story_2045_crash'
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
        </main>

        <SelectedDrawer
          enrollments={enrollments}
          canDropEnrolled={canDropEnrolled}
          onRequestDrop={onRequestDrop}
        />
      </div>
    </div>
  );
};
