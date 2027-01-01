import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ShuiyuanPost, StudentProfile } from '../types';
import {
  getShuiyuanTopicStats,
  SHUIYUAN_POSTS,
  SHUIYUAN_PRE_TOPIC_META,
  SHUIYUAN_TOPIC_META,
} from '../data/shuiyuan';
import { loadShuiyuanState, saveShuiyuanState, ShuiyuanLocalState } from '../utils/storage';

type ShuiyuanFilter = 'all' | 'hot' | 'latest';

interface ShuiyuanTabProps {
  unlockStage: number;
  clockDate: string; // e.g. '2026/12/28'
  clockTime: string; // e.g. '20:45:12' or '19:31'
  profile: StudentProfile;
  userPosts: ShuiyuanPost[];
  readPostIds: Set<string>;
  onAddUserPost: (post: ShuiyuanPost) => void;
  onMarkPostsRead: (postIds: string[]) => void;
  onInteract?: () => void;
}

function formatGameClock(clockDate: string, clockTime: string): string {
  const dm = clockDate.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  const tm = clockTime.match(/(\d{1,2}):(\d{2})/);
  const hhmm = tm ? `${tm[1].padStart(2, '0')}:${tm[2]}` : '00:00';
  if (dm) {
    return `${dm[1]}年${dm[2].padStart(2, '0')}月${dm[3].padStart(2, '0')}日 ${hhmm}`;
  }
  return `${clockDate} ${hhmm}`;
}

export const ShuiyuanTab: React.FC<ShuiyuanTabProps> = ({
  unlockStage,
  clockDate,
  clockTime,
  profile,
  userPosts,
  readPostIds,
  onAddUserPost,
  onMarkPostsRead,
  onInteract,
}) => {
  const [localState, setLocalState] = useState<ShuiyuanLocalState>(() => loadShuiyuanState());
  const [filter, setFilter] = useState<ShuiyuanFilter>('all');
  const [draft, setDraft] = useState('');
  const postListRef = useRef<HTMLElement | null>(null);
  const dwellTimersRef = useRef<Map<string, number>>(new Map());
  const onMarkPostsReadRef = useRef(onMarkPostsRead);
  onMarkPostsReadRef.current = onMarkPostsRead;
  const readPostIdsRef = useRef(readPostIds);
  readPostIdsRef.current = readPostIds;

  const persistReactions = (next: ShuiyuanLocalState) => {
    setLocalState(next);
    saveShuiyuanState(next);
  };

  const isPreCrash = unlockStage === 0;
  const topicMeta = isPreCrash ? SHUIYUAN_PRE_TOPIC_META : SHUIYUAN_TOPIC_META;
  const topicStats = useMemo(() => getShuiyuanTopicStats(unlockStage), [unlockStage]);

  const visibleBuiltIn = useMemo(
    () =>
      isPreCrash
        ? SHUIYUAN_POSTS.filter((p) => p.unlockStage === 0)
        : SHUIYUAN_POSTS.filter((p) => p.unlockStage >= 1 && p.unlockStage <= unlockStage),
    [isPreCrash, unlockStage]
  );

  const visibleUserPosts = useMemo(
    () =>
      isPreCrash
        ? userPosts.filter((p) => p.unlockStage === 0)
        : userPosts.filter((p) => p.unlockStage >= 1),
    [isPreCrash, userPosts]
  );

  const allVisiblePosts = useMemo<ShuiyuanPost[]>(
    () =>
      [...visibleBuiltIn, ...visibleUserPosts].sort(
        (a, b) => a.floor - b.floor || a.id.localeCompare(b.id)
      ),
    [visibleBuiltIn, visibleUserPosts]
  );

  const displayedPosts = useMemo(() => {
    if (filter === 'hot') {
      return allVisiblePosts.filter((p) => p.isHot || p.isSolved || p.floor === 1);
    }
    if (filter === 'latest') {
      return [...allVisiblePosts].sort(
        (a, b) => b.floor - a.floor || b.id.localeCompare(a.id)
      );
    }
    return allVisiblePosts;
  }, [allVisiblePosts, filter]);

  const unreadIds = useMemo(
    () => visibleBuiltIn.filter((p) => !readPostIds.has(p.id)).map((p) => p.id),
    [visibleBuiltIn, readPostIds]
  );

  const likedSet = useMemo(() => new Set(localState.likedIds), [localState.likedIds]);
  const potatoSet = useMemo(() => new Set(localState.potatoIds), [localState.potatoIds]);

  // Mark unread posts as read after dwelling visibly in the viewport (~450ms)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const container = postListRef.current;
    if (!container) return;

    const timers = dwellTimersRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const target = entry.target as HTMLElement;
          const id = target.dataset.postId;
          if (!id) continue;
          if (readPostIdsRef.current.has(id)) {
            const existing = timers.get(id);
            if (existing !== undefined) {
              window.clearTimeout(existing);
              timers.delete(id);
            }
            observer.unobserve(target);
            continue;
          }
          if (entry.isIntersecting) {
            if (!timers.has(id)) {
              const timerId = window.setTimeout(() => {
                timers.delete(id);
                if (!readPostIdsRef.current.has(id)) {
                  onMarkPostsReadRef.current([id]);
                }
                observer.unobserve(target);
              }, 450);
              timers.set(id, timerId);
            }
          } else {
            const existing = timers.get(id);
            if (existing !== undefined) {
              window.clearTimeout(existing);
              timers.delete(id);
            }
          }
        }
      },
      { threshold: 0.35 }
    );

    const nodes = container.querySelectorAll<HTMLElement>('.sy-post-card[data-unread="true"]');
    nodes.forEach((node) => observer.observe(node));

    return () => {
      observer.disconnect();
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, [displayedPosts]);

  const markSingleReadIfUnread = (post: ShuiyuanPost) => {
    if (!post.isUser && !readPostIds.has(post.id)) {
      onMarkPostsRead([post.id]);
    }
  };

  const handleToggleLike = (post: ShuiyuanPost) => {
    markSingleReadIfUnread(post);
    const nextLiked = likedSet.has(post.id)
      ? localState.likedIds.filter((id) => id !== post.id)
      : [...localState.likedIds, post.id];
    persistReactions({ ...localState, likedIds: nextLiked });
    onInteract?.();
  };

  const handleTogglePotato = (post: ShuiyuanPost) => {
    markSingleReadIfUnread(post);
    const nextPotatoes = potatoSet.has(post.id)
      ? localState.potatoIds.filter((id) => id !== post.id)
      : [...localState.potatoIds, post.id];
    persistReactions({ ...localState, potatoIds: nextPotatoes });
    onInteract?.();
  };

  const handleReplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content) return;
    const maxFloor = allVisiblePosts.reduce((m, p) => Math.max(m, p.floor), 0);
    const authorName = profile.name.trim() || '张三';
    const newPost: ShuiyuanPost = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      floor: maxFloor + 1,
      author: authorName,
      avatarText: authorName.slice(0, 1),
      avatarColor: '#0284c7',
      badge: '我',
      timeText: formatGameClock(clockDate, clockTime),
      content,
      baseLikes: 0,
      basePotatoes: 0,
      unlockStage: isPreCrash ? 0 : Math.max(1, unlockStage),
      isUser: true,
    };
    onAddUserPost(newPost);
    setDraft('');
    if (filter === 'hot') setFilter('all');
    onInteract?.();
  };

  return (
    <div className="sy-page">
      <header className="sy-nav">
        <div className="sy-nav-inner">
          <div className="sy-brand">
            <span className="sy-logo-badge">水</span>
            <span className="sy-brand-name">水源社区</span>
          </div>
          <span className="sy-nav-crumb">{topicMeta.category}</span>
          <span className="sy-tag-pill">#{topicMeta.tag}</span>
        </div>
      </header>

      <main className="sy-container">
        <section className="sy-topic-hdr">
          <div className="sy-topic-top">
            <h1 className="sy-topic-title">{topicMeta.title}</h1>
            <div className="sy-topic-badges">
              <span className="sy-cat-chip">谈笑风生</span>
              <span className="sy-tag-pill light">#{topicMeta.tag}</span>
            </div>
          </div>

          <div className="sy-stats-bar">
            <div className="sy-stats-metrics">
              <span>
                <strong>{allVisiblePosts.length}</strong> 楼可见
              </span>
              <span>
                <strong>{topicStats.views}</strong> 浏览
              </span>
              <span>
                <strong>{topicStats.participants}</strong> 参与
              </span>
              {unreadIds.length > 0 && (
                <button
                  type="button"
                  className="sy-mark-read-btn"
                  onClick={() => {
                    onMarkPostsRead(unreadIds);
                    onInteract?.();
                  }}
                >
                  全部已读 ({unreadIds.length})
                </button>
              )}
            </div>

            <div className="sy-filter-pills" role="tablist" aria-label="帖子筛选">
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'all'}
                className={`sy-filter-btn ${filter === 'all' ? 'active' : ''}`}
                onClick={() => setFilter('all')}
              >
                全部楼层
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'hot'}
                className={`sy-filter-btn ${filter === 'hot' ? 'active' : ''}`}
                onClick={() => setFilter('hot')}
              >
                热门神评
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'latest'}
                className={`sy-filter-btn ${filter === 'latest' ? 'active' : ''}`}
                onClick={() => setFilter('latest')}
              >
                仅看最新
              </button>
            </div>
          </div>

          {unlockStage < 13 && (
            <div className="sy-live-banner">
              随着选课进程推进，水源热帖将持续实时涨楼...
            </div>
          )}
        </section>

        <section ref={postListRef} className="sy-post-list" aria-label="帖子楼层列表">
          {displayedPosts.length === 0 ? (
            <div className="sy-empty">当前筛选条件下暂无楼层</div>
          ) : (
            displayedPosts.map((post) => {
              const isUnread = !post.isUser && !readPostIds.has(post.id);
              const liked = likedSet.has(post.id);
              const potatoed = potatoSet.has(post.id);
              const likeCount = post.baseLikes + (liked ? 1 : 0);
              const potatoCount = post.basePotatoes + (potatoed ? 1 : 0);
              return (
                <article
                  key={post.id}
                  data-post-id={post.id}
                  data-unread={isUnread ? 'true' : 'false'}
                  className={`sy-post-card ${post.isSolved ? 'sy-post-solved' : ''} ${
                    post.isUser ? 'sy-post-user' : ''
                  } ${isUnread ? 'unread' : ''}`}
                  onClick={() => markSingleReadIfUnread(post)}
                >
                  <div className="sy-post-avatar-col">
                    <div className="sy-avatar" style={{ background: post.avatarColor }}>
                      {post.avatarText}
                    </div>
                  </div>
                  <div className="sy-post-main">
                    <div className="sy-post-meta">
                      <span className="sy-post-author">{post.author}</span>
                      {post.floor === 1 && !post.badge && (
                        <span className="sy-badge op">楼主</span>
                      )}
                      {post.badge &&
                        !(post.isHot && post.badge === '神评') &&
                        !(post.isSolved && post.badge === '已解决') && (
                          <span
                            className={`sy-badge ${
                              post.isUser ? 'me' : post.badge === '楼主' ? 'op' : 'role'
                            }`}
                          >
                            {post.badge}
                          </span>
                        )}
                      {post.isHot && <span className="sy-badge hot">神评</span>}
                      {post.isSolved && <span className="sy-badge solved">✓ 已解决</span>}
                      <span className="sy-post-time">{post.timeText}</span>
                      <span className="sy-post-floor">
                        {isUnread && (
                          <span
                            className="sy-unread-dot"
                            title="未读楼层"
                            aria-label="未读"
                          />
                        )}
                        #{post.floor}
                      </span>
                    </div>

                    {post.quote && (
                      <blockquote className="sy-quote">
                        <span className="sy-quote-author">引用 @{post.quote.author}：</span>
                        <span className="sy-quote-text">{post.quote.text}</span>
                      </blockquote>
                    )}

                    <div className="sy-post-content">{post.content}</div>

                    <div className="sy-post-actions">
                      <button
                        type="button"
                        className={`sy-react-btn ${liked ? 'active-like' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleLike(post);
                        }}
                      >
                        <span aria-hidden="true">❤️</span>
                        <span>赞</span>
                        <span className="sy-react-cnt">{likeCount}</span>
                      </button>
                      <button
                        type="button"
                        className={`sy-react-btn ${potatoed ? 'active-potato' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePotato(post);
                        }}
                      >
                        <span aria-hidden="true">🥔</span>
                        <span>土豆</span>
                        <span className="sy-react-cnt">{potatoCount}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        <form className="sy-composer" onSubmit={handleReplySubmit}>
          <div className="sy-composer-hdr">
            <span>回复主题：{topicMeta.title}</span>
            <span className="sy-composer-as">以「{profile.name.trim() || '张三'}」身份发帖</span>
          </div>
          <textarea
            className="sy-composer-input"
            rows={3}
            value={draft}
            maxLength={240}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="我也来水一楼..."
          />
          <div className="sy-composer-ftr">
            <span className="sy-composer-hint">文明吃瓜，理性讨论（随当前存档保存）</span>
            <button type="submit" className="sy-submit-btn" disabled={!draft.trim()}>
              发表回复
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};
