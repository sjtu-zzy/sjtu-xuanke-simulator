import React, { useEffect, useMemo, useState } from 'react';
import { Course, CourseCategory, ReviewComment, Section } from '../types';
import { loadCommunityState, saveCommunityState } from '../utils/storage';

type ListSort = 'rating_desc' | 'reviews_desc' | 'rating_asc' | 'code_asc';
type CommentSort = 'default' | 'newest' | 'stars_desc' | 'stars_asc';

interface CommunityTabProps {
  courses: Course[];
  selectedSectionId: string | null;
  onSelectSection: (sectionId: string | null) => void;
  wishlistSectionIds?: string[];
  onToggleWishlist?: (sectionId: string) => void;
  onJumpToPortal?: (sectionId: string) => void;
}

function buildRatingDistribution(rating: number, comments: ReviewComment[]): number[] {
  // Returns percentages [5*, 4*, 3*, 2*, 1*] summing to ~100
  const baseWeights = [5, 4, 3, 2, 1].map((star) => {
    const dist = Math.abs(star - rating);
    return Math.exp(-dist * dist * 1.15);
  });
  for (const c of comments) {
    const idx = Math.max(0, Math.min(4, 5 - Math.round(c.stars)));
    baseWeights[idx] += 0.28;
  }
  const sum = baseWeights.reduce((a, b) => a + b, 0) || 1;
  return baseWeights.map((w) => Math.round((w / sum) * 100));
}

function baseLikesFor(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i += 1) {
    h = (h * 31 + key.charCodeAt(i)) % 97;
  }
  return 6 + (h % 48);
}

export const CommunityTab: React.FC<CommunityTabProps> = ({
  courses,
  selectedSectionId,
  onSelectSection,
  wishlistSectionIds = [],
  onToggleWishlist,
  onJumpToPortal,
}) => {
  const wishlistSet = useMemo(() => new Set(wishlistSectionIds), [wishlistSectionIds]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | CourseCategory>('all');
  const [listSort, setListSort] = useState<ListSort>('rating_desc');
  const [commentSort, setCommentSort] = useState<CommentSort>('default');

  const [likedSet, setLikedSet] = useState<Set<string>>(() => new Set(loadCommunityState().likedKeys));
  const [userComments, setUserComments] = useState<Record<string, ReviewComment[]>>(
    () => loadCommunityState().userComments
  );

  const [composeOpen, setComposeOpen] = useState(false);
  const [draftStars, setDraftStars] = useState(5);
  const [draftGrade, setDraftGrade] = useState('');
  const [draftText, setDraftText] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);

  useEffect(() => {
    saveCommunityState({
      likedKeys: Array.from(likedSet),
      userComments,
    });
  }, [likedSet, userComments]);

  useEffect(() => {
    setComposeOpen(false);
    setCommentSort('default');
    setDraftError(null);
  }, [selectedSectionId]);

  const selected = useMemo(() => {
    if (!selectedSectionId) return null;
    for (const c of courses) {
      const s = c.sections.find((sec) => sec.id === selectedSectionId);
      if (s) return { course: c, section: s };
    }
    return null;
  }, [courses, selectedSectionId]);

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
    return out.sort((a, b) => {
      if (listSort === 'reviews_desc') return b.section.review.reviewCount - a.section.review.reviewCount;
      if (listSort === 'rating_asc') return a.section.review.rating - b.section.review.rating;
      if (listSort === 'code_asc') return a.course.code.localeCompare(b.course.code);
      return b.section.review.rating - a.section.review.rating;
    });
  }, [courses, query, cat, listSort]);

  const toggleLike = (key: string) => {
    setLikedSet((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSubmitComment = (sectionId: string) => {
    const text = draftText.trim();
    if (text.length < 4) {
      setDraftError('请输入至少 4 个字的评价内容。');
      return;
    }
    const newComment: ReviewComment = {
      author: '我',
      semester: '2026-2027-2',
      stars: draftStars,
      grade: draftGrade.trim() || undefined,
      content: text,
    };
    setUserComments((prev) => ({
      ...prev,
      [sectionId]: [newComment, ...(prev[sectionId] ?? [])],
    }));
    setDraftText('');
    setDraftGrade('');
    setDraftStars(5);
    setDraftError(null);
    setComposeOpen(false);
  };

  const displayedComments = useMemo(() => {
    if (!selected) return [];
    const customList = userComments[selected.section.id] ?? [];
    const custom = customList.map((c, i) => ({
      comment: c,
      key: `${selected.section.id}-u-${customList.length - 1 - i}`,
      isMine: true,
    }));
    const builtIn = selected.section.review.comments.map((c, i) => ({
      comment: c,
      key: `${selected.section.id}-b-${i}`,
      isMine: false,
    }));
    const combined = [...custom, ...builtIn];
    if (commentSort === 'newest') {
      return [...combined].sort((a, b) => b.comment.semester.localeCompare(a.comment.semester));
    }
    if (commentSort === 'stars_desc') {
      return [...combined].sort((a, b) => b.comment.stars - a.comment.stars);
    }
    if (commentSort === 'stars_asc') {
      return [...combined].sort((a, b) => a.comment.stars - b.comment.stars);
    }
    return combined;
  }, [selected, userComments, commentSort]);

  const distribution = useMemo(() => {
    if (!selected) return [0, 0, 0, 0, 0];
    return buildRatingDistribution(
      selected.section.review.rating,
      displayedComments.map((x) => x.comment)
    );
  }, [selected, displayedComments]);

  return (
    <div className="cm-page">
      <nav className="cm-nav">
        <div className="cm-nav-inner">
          <div className="cm-logo" onClick={() => onSelectSection(null)}>
            SJTU选课社区
          </div>
          <input
            type="text"
            className="cm-search"
            placeholder="搜索课程名、课号或教师姓名…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              onSelectSection(null);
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
                  onSelectSection(null);
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
          {!selected && (
            <select
              className="cm-sort-select"
              value={listSort}
              aria-label="课程排序"
              onChange={(e) => setListSort(e.target.value as ListSort)}
            >
              <option value="rating_desc">评分最高</option>
              <option value="reviews_desc">点评最多</option>
              <option value="rating_asc">评分最低</option>
              <option value="code_asc">按课号</option>
            </select>
          )}
        </div>
      </nav>

      <div className="cm-body">
        {selected ? (
          <div className="cm-detail">
            <button type="button" className="cm-back" onClick={() => onSelectSection(null)}>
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
                <div className="cm-score-sub">
                  {selected.section.review.reviewCount + (userComments[selected.section.id]?.length ?? 0)} 条点评
                </div>
              </div>
            </div>

            <div className="cm-detail-actions">
              {onToggleWishlist && (
                <button
                  type="button"
                  className={`cm-wish-btn ${wishlistSet.has(selected.section.id) ? 'active' : ''}`}
                  onClick={() => onToggleWishlist(selected.section.id)}
                >
                  {wishlistSet.has(selected.section.id) ? '✓ 已在备选清单' : '★ 加入备选清单'}
                </button>
              )}
              <button
                type="button"
                className="btn-zf-reset"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(selected.course.code);
                    setCopiedCode(true);
                    window.setTimeout(() => setCopiedCode(false), 1800);
                  } catch {
                    // ignore clipboard failure
                  }
                }}
              >
                {copiedCode ? '已复制课号 ✓' : `复制课号 (${selected.course.code})`}
              </button>
              {onJumpToPortal && (
                <button
                  type="button"
                  className="btn-zf-query"
                  onClick={() => onJumpToPortal(selected.section.id)}
                >
                  去选课页查看 →
                </button>
              )}
            </div>

            <div className="cm-dist-box">
              {[5, 4, 3, 2, 1].map((star, idx) => (
                <div key={star} className="cm-dist-row">
                  <span className="cm-dist-lbl">{star} 星</span>
                  <div className="cm-dist-track">
                    <div
                      className="cm-dist-fill"
                      style={{ width: `${distribution[idx]}%` }}
                    />
                  </div>
                  <span className="cm-dist-pct">{distribution[idx]}%</span>
                </div>
              ))}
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

            <div className="cm-comments-hdr">
              <strong>同学点评（精选 {displayedComments.length} 条）</strong>
              <div className="cm-comments-tools">
                {([
                  ['default', '默认'],
                  ['newest', '最新学期'],
                  ['stars_desc', '高分优先'],
                  ['stars_asc', '低分优先'],
                ] as const).map(([v, lbl]) => (
                  <button
                    key={v}
                    type="button"
                    className={`cm-mini-pill ${commentSort === v ? 'active' : ''}`}
                    onClick={() => setCommentSort(v)}
                  >
                    {lbl}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn-zf-query"
                  onClick={() => setComposeOpen((v) => !v)}
                >
                  {composeOpen ? '取消' : '写一条点评'}
                </button>
              </div>
            </div>

            {composeOpen && (
              <div className="cm-compose-box">
                <div className="cm-compose-row">
                  <label>评分：</label>
                  {[1, 2, 3, 4, 5].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`cm-star-btn ${st <= draftStars ? 'active' : ''}`}
                      onClick={() => setDraftStars(st)}
                    >
                      ★
                    </button>
                  ))}
                  <input
                    type="text"
                    className="cm-grade-input"
                    placeholder="成绩（选填，如 A / 92）"
                    value={draftGrade}
                    maxLength={8}
                    onChange={(e) => setDraftGrade(e.target.value)}
                  />
                </div>
                <textarea
                  className="cm-textarea"
                  rows={3}
                  placeholder="分享你对这门课的给分、签到、讲课或抢课体验（本地保存）…"
                  value={draftText}
                  onChange={(e) => {
                    setDraftText(e.target.value);
                    if (draftError) setDraftError(null);
                  }}
                />
                {draftError && <div className="cm-compose-err">{draftError}</div>}
                <div style={{ textAlign: 'right' }}>
                  <button
                    type="button"
                    className="btn-zf-query"
                    onClick={() => handleSubmitComment(selected.section.id)}
                  >
                    发布点评
                  </button>
                </div>
              </div>
            )}

            {displayedComments.map(({ comment: c, key, isMine }) => {
              const liked = likedSet.has(key);
              const likeCount = (isMine ? 1 : baseLikesFor(key)) + (liked ? 1 : 0);
              return (
                <div key={key} className="review-comment">
                  <div className="review-comment-top">
                    <span>
                      <strong>{c.author}</strong>
                      {isMine && <span className="cm-mine-badge">我</span>} · {c.semester} ·{' '}
                      <span className="cm-stars">{'★'.repeat(c.stars)}</span>
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {c.grade && (
                        <span style={{ color: '#1b4f72', fontWeight: 700 }}>成绩：{c.grade}</span>
                      )}
                      <button
                        type="button"
                        className={`cm-like-btn ${liked ? 'liked' : ''}`}
                        onClick={() => toggleLike(key)}
                      >
                        👍 {likeCount}
                      </button>
                    </div>
                  </div>
                  <div>{c.content}</div>
                </div>
              );
            })}
          </div>
        ) : entries.length === 0 ? (
          <div className="zf-empty-box" style={{ background: '#fff', borderRadius: 6 }}>
            未找到匹配的课程或教师，请尝试修改关键词或切换分类。
          </div>
        ) : (
          <>
            <div className="cm-list-meta">共 {entries.length} 个教学班</div>
            <div className="cm-grid">
              {entries.map(({ course, section }) => {
                const cls =
                  section.review.rating >= 4.3 ? 'high' : section.review.rating >= 3.0 ? 'mid' : 'low';
                return (
                  <button
                    key={section.id}
                    type="button"
                    className="cm-card"
                    onClick={() => onSelectSection(section.id)}
                  >
                    <div className="cm-card-top">
                      <span className="cm-card-code">{course.code}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        {wishlistSet.has(section.id) && (
                          <span className="cm-wish-badge">★ 备选</span>
                        )}
                        <span className={`rating-chip ${cls}`}>
                          {section.review.rating.toFixed(1)}
                        </span>
                      </div>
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
          </>
        )}
      </div>
    </div>
  );
};
