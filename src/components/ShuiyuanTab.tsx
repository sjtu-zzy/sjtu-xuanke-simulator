import React, { useMemo, useState } from 'react';
import { ShuiyuanPost, StudentProfile } from '../types';
import { SHUIYUAN_POSTS, SHUIYUAN_TOPIC_META } from '../data/shuiyuan';
import { loadShuiyuanState, saveShuiyuanState, ShuiyuanLocalState } from '../utils/storage';

type ShuiyuanFilter = 'all' | 'hot' | 'latest';

interface ShuiyuanTabProps {
  unlockStage: number;
  profile: StudentProfile;
  onInteract?: () => void;
}

function formatNowShort(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `刚刚 ${hh}:${mm}`;
}

export const ShuiyuanTab: React.FC<ShuiyuanTabProps> = ({
  unlockStage,
  profile,
  onInteract,
}) => {
  const [localState, setLocalState] = useState<ShuiyuanLocalState>(() => loadShuiyuanState());
  const [filter, setFilter] = useState<ShuiyuanFilter>('all');
  const [draft, setDraft] = useState('');

  const persist = (next: ShuiyuanLocalState) => {
    setLocalState(next);
    saveShuiyuanState(next);
  };

  const visibleBuiltIn = useMemo(
    () => SHUIYUAN_POSTS.filter((p) => p.unlockStage <= unlockStage),
    [unlockStage]
  );

  const allVisiblePosts = useMemo<ShuiyuanPost[]>(
    () => [...visibleBuiltIn, ...localState.userPosts],
    [visibleBuiltIn, localState.userPosts]
  );

  const displayedPosts = useMemo(() => {
    if (filter === 'hot') {
      return allVisiblePosts.filter((p) => p.isHot || p.isSolved || p.floor === 1);
    }
    if (filter === 'latest') {
      return [...allVisiblePosts].sort((a, b) => b.floor - a.floor);
    }
    return allVisiblePosts;
  }, [allVisiblePosts, filter]);

  const likedSet = useMemo(() => new Set(localState.likedIds), [localState.likedIds]);
  const potatoSet = useMemo(() => new Set(localState.potatoIds), [localState.potatoIds]);

  const handleToggleLike = (postId: string) => {
    const nextLiked = likedSet.has(postId)
      ? localState.likedIds.filter((id) => id !== postId)
      : [...localState.likedIds, postId];
    persist({ ...localState, likedIds: nextLiked });
    onInteract?.();
  };

  const handleTogglePotato = (postId: string) => {
    const nextPotatoes = potatoSet.has(postId)
      ? localState.potatoIds.filter((id) => id !== postId)
      : [...localState.potatoIds, postId];
    persist({ ...localState, potatoIds: nextPotatoes });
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
      timeText: formatNowShort(),
      content,
      baseLikes: 0,
      basePotatoes: 0,
      unlockStage: 0,
      isUser: true,
    };
    persist({ ...localState, userPosts: [...localState.userPosts, newPost] });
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
          <span className="sy-nav-crumb">{SHUIYUAN_TOPIC_META.category}</span>
          <span className="sy-tag-pill">#{SHUIYUAN_TOPIC_META.tag}</span>
        </div>
      </header>

      <main className="sy-container">
        <section className="sy-topic-hdr">
          <div className="sy-topic-top">
            <h1 className="sy-topic-title">{SHUIYUAN_TOPIC_META.title}</h1>
            <div className="sy-topic-badges">
              <span className="sy-cat-chip">谈笑风生</span>
              <span className="sy-tag-pill light">#{SHUIYUAN_TOPIC_META.tag}</span>
            </div>
          </div>

          <div className="sy-stats-bar">
            <div className="sy-stats-metrics">
              <span>
                <strong>{allVisiblePosts.length}</strong> 楼可见
              </span>
              <span>
                <strong>9.5k</strong> 浏览
              </span>
              <span>
                <strong>449</strong> 参与
              </span>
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

          {unlockStage < 5 && (
            <div className="sy-live-banner">
              随着选课进程推进，水源热帖将持续实时涨楼...
            </div>
          )}
        </section>

        <section className="sy-post-list" aria-label="帖子楼层列表">
          {displayedPosts.length === 0 ? (
            <div className="sy-empty">当前筛选条件下暂无楼层</div>
          ) : (
            displayedPosts.map((post) => {
              const liked = likedSet.has(post.id);
              const potatoed = potatoSet.has(post.id);
              const likeCount = post.baseLikes + (liked ? 1 : 0);
              const potatoCount = post.basePotatoes + (potatoed ? 1 : 0);
              return (
                <article
                  key={post.id}
                  className={`sy-post-card ${post.isSolved ? 'sy-post-solved' : ''} ${
                    post.isUser ? 'sy-post-user' : ''
                  }`}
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
                      <span className="sy-post-floor">#{post.floor}</span>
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
                        onClick={() => handleToggleLike(post.id)}
                      >
                        <span aria-hidden="true">❤️</span>
                        <span>赞</span>
                        <span className="sy-react-cnt">{likeCount}</span>
                      </button>
                      <button
                        type="button"
                        className={`sy-react-btn ${potatoed ? 'active-potato' : ''}`}
                        onClick={() => handleTogglePotato(post.id)}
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
            <span>回复主题：{SHUIYUAN_TOPIC_META.title}</span>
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
            <span className="sy-composer-hint">文明吃瓜，理性讨论（本地实时保存）</span>
            <button type="submit" className="sy-submit-btn" disabled={!draft.trim()}>
              发表回复
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};
