import React, { useMemo, useState } from 'react';
import { Course, CourseCategory, Section } from '../types';

interface CommunityTabProps {
  courses: Course[];
}

export const CommunityTab: React.FC<CommunityTabProps> = ({ courses }) => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | CourseCategory>('all');
  const [selected, setSelected] = useState<{ course: Course; section: Section } | null>(null);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: { course: Course; section: Section }[] = [];
    for (const c of courses) {
      if (cat !== 'all' && c.category !== cat) continue;
      for (const s of c.sections) {
        if (q) {
          const hay = `${c.code} ${c.name} ${s.teacher} ${c.college} ${s.review.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        out.push({ course: c, section: s });
      }
    }
    return out.sort((a, b) => b.section.review.rating - a.section.review.rating);
  }, [courses, query, cat]);

  return (
    <div className="cm-page">
      <nav className="cm-nav">
        <div className="cm-nav-inner">
          <div className="cm-logo" onClick={() => setSelected(null)}>
            SJTU选课社区
          </div>
          <input
            type="text"
            className="cm-search"
            placeholder="搜索课程名、课号或教师姓名…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(null);
            }}
          />
          <div className="cm-pills">
            {([
              ['all', '全部'],
              ['major', '主修'],
              ['pe', '体育'],
              ['gened', '通识'],
            ] as const).map(([v, lbl]) => (
              <button
                key={v}
                type="button"
                className={`cm-pill ${cat === v ? 'active' : ''}`}
                onClick={() => {
                  setCat(v);
                  setSelected(null);
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <div className="cm-body">
        {selected ? (
          <div className="cm-detail">
            <button type="button" className="cm-back" onClick={() => setSelected(null)}>
              ← 返回课程列表
            </button>
            <div className="cm-detail-hdr">
              <div>
                <div className="cm-detail-code">
                  {selected.course.code} · {selected.course.college} · {selected.course.credits.toFixed(1)} 学分
                </div>
                <h2>
                  {selected.course.name}（{selected.section.teacher}）
                </h2>
              </div>
              <div className="cm-score-box">
                <div className="cm-score-val">{selected.section.review.rating.toFixed(2)}</div>
                <div className="cm-score-sub">{selected.section.review.reviewCount} 条点评</div>
              </div>
            </div>

            <div className="tag-row">
              {selected.section.review.tags.map((t) => (
                <span key={t} className="tag-pill">
                  #{t}
                </span>
              ))}
            </div>

            <div className="review-dims">
              <div>
                <strong>给分与考核：</strong>
                {selected.section.review.summary.grading}
              </div>
              <div>
                <strong>任务量与考勤：</strong>
                {selected.section.review.summary.workload}
              </div>
              <div>
                <strong>讲课与体验：</strong>
                {selected.section.review.summary.teaching}
              </div>
              <div>
                <strong>选课建议：</strong>
                {selected.section.review.summary.advice}
              </div>
            </div>

            <div style={{ fontWeight: 700, marginTop: 14, marginBottom: 4 }}>
              同学点评（精选 {selected.section.review.comments.length} 条）
            </div>
            {selected.section.review.comments.map((c, idx) => (
              <div key={idx} className="review-comment">
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5c6773', marginBottom: 4 }}>
                  <span>
                    <strong>{c.author}</strong> · {c.semester} · {'★'.repeat(c.stars)}
                  </span>
                  {c.grade && (
                    <span style={{ color: '#1b4f72', fontWeight: 700 }}>成绩：{c.grade}</span>
                  )}
                </div>
                <div>{c.content}</div>
              </div>
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="zf-empty-box" style={{ background: '#fff', borderRadius: 6 }}>
            未找到匹配的课程或教师，请尝试修改关键词或切换分类。
          </div>
        ) : (
          <div className="cm-grid">
            {entries.map(({ course, section }) => {
              const cls =
                section.review.rating >= 4.3 ? 'high' : section.review.rating >= 3.0 ? 'mid' : 'low';
              return (
                <button
                  key={section.id}
                  type="button"
                  className="cm-card"
                  onClick={() => setSelected({ course, section })}
                >
                  <div className="cm-card-top">
                    <span className="cm-card-code">{course.code}</span>
                    <span className={`rating-chip ${cls}`}>
                      {section.review.rating.toFixed(1)}
                    </span>
                  </div>
                  <div className="cm-card-title">{course.name}</div>
                  <div className="cm-card-meta">
                    {section.teacher} · {section.review.reviewCount} 条评价
                  </div>
                  <div className="cm-card-tags">
                    {section.review.tags.slice(0, 3).map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
