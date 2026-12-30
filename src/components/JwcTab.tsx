import React, { useMemo, useState } from 'react';
import { JwcOverride, NoticeItem } from '../types';
import { JWC_NOTICES } from '../data/notices';

interface JwcTabProps {
  actIndex: number; // 1..8
  override: JwcOverride;
  selectedNoticeId: string | null;
  extraNotices?: NoticeItem[];
  onSelectNotice: (noticeId: string) => void;
  onNoticeViewed: (noticeId: string) => void;
}

export const JwcTab: React.FC<JwcTabProps> = ({
  actIndex,
  override,
  selectedNoticeId,
  extraNotices = [],
  onSelectNotice,
  onNoticeViewed,
}) => {
  const [viewBumps, setViewBumps] = useState<Record<string, number>>({});
  const [previewOpen, setPreviewOpen] = useState(false);

  const notices = useMemo(
    () => [
      ...extraNotices,
      ...JWC_NOTICES.filter((n) => n.unlockedAtAct <= actIndex),
    ],
    [actIndex, extraNotices]
  );

  const activeNotice: NoticeItem | null =
    notices.find((n) => n.id === selectedNoticeId) ?? notices[0] ?? null;

  const displayTitle = override.customTitle?.trim()
    ? override.customTitle
    : activeNotice?.title ?? '';

  const displayParagraphs =
    override.customBody?.trim() && activeNotice
      ? [override.customBody, ...activeNotice.paragraphs.slice(1)]
      : activeNotice?.paragraphs ?? [];

  const displayDate = override.customDate?.trim()
    ? override.customDate
    : activeNotice?.date ?? '';
  const displaySignDate = override.customDate?.trim()
    ? override.customDate
    : activeNotice?.signDate ?? '';
  const displaySigner = override.customSigner?.trim()
    ? override.customSigner
    : activeNotice?.signer ?? '教务处';

  const displayViews = activeNotice
    ? activeNotice.views + (viewBumps[activeNotice.id] ?? 0)
    : 0;

  return (
    <div className="jwc-page">
      <div className="jwc-top-banner">
        <div className="jwc-top-inner">
          <div className="jwc-logo">海上浇透大学教务处</div>
          <div className="jwc-nav-links">
            <span>首页</span>
            <span>通知公告</span>
            <span>教学管理</span>
          </div>
        </div>
      </div>

      <div className="jwc-layout">
        <aside className="jwc-sidebar">
          <div className="jwc-side-hdr">面向学生的通知</div>
          <ul>
            {notices.map((n) => (
              <li
                key={n.id}
                className={activeNotice?.id === n.id ? 'active' : ''}
                onClick={() => {
                  onSelectNotice(n.id);
                  onNoticeViewed(n.id);
                  setViewBumps((prev) => ({ ...prev, [n.id]: (prev[n.id] ?? 0) + 1 }));
                }}
              >
                <div className="jwc-li-title">{n.title}</div>
                <div className="jwc-li-date">{n.date}</div>
              </li>
            ))}
          </ul>
        </aside>

        <article className="jwc-article">
          {!activeNotice ? (
            <div style={{ color: '#666', padding: 40, textAlign: 'center' }}>
              请从左侧选择通知查看
            </div>
          ) : (
            <>
              <div className="notice-redline">
                <span>面向学生的通知</span>
                <span style={{ fontSize: 12, fontWeight: 400, color: '#666' }}>
                  当前位置：首页 -&gt; 面向学生的通知 -&gt; 正文
                </span>
              </div>

              <div className="notice-banner-title">{displayTitle}</div>
              <div className="notice-meta">
                发布日期：{displayDate}　　点击量：{displayViews}
              </div>

              {displayParagraphs.map((p, idx) => (
                <p
                  key={idx}
                  style={{
                    textIndent: '2em',
                    fontSize: 15,
                    lineHeight: 1.9,
                    margin: '12px 0',
                    color: '#222',
                  }}
                >
                  {p}
                </p>
              ))}

              {activeNotice.tableRows && !override.customBody?.trim() && (
                <table className="jwc-table">
                  <thead>
                    <tr>
                      <th>选课轮次</th>
                      <th>开放时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeNotice.tableRows.map((row) => (
                      <tr key={row.round}>
                        <td style={{ fontWeight: 600 }}>{row.round}</td>
                        <td>{row.time}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div className="jwc-attachment-box">
                <span>附件：</span>
                <button
                  type="button"
                  className="jwc-attachment-link"
                  onClick={() => setPreviewOpen(true)}
                >
                  2026-2027学年春季学期本科生选课操作说明.pdf
                </button>
              </div>

              <div className="notice-sign">
                <div>{displaySigner}</div>
                <div>{displaySignDate}</div>
              </div>
            </>
          )}
        </article>
      </div>

      {previewOpen && (
        <div className="modal-backdrop" onClick={() => setPreviewOpen(false)}>
          <div
            className="modal-card"
            style={{ maxWidth: 640 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-hdr">
              <strong>附件预览 · 2026-2027学年春季学期本科生选课操作说明.pdf</strong>
              <button
                type="button"
                className="btn-zf-reset"
                onClick={() => setPreviewOpen(false)}
              >
                关闭
              </button>
            </div>
            <div className="modal-body jwc-pdf-mock">
              <h3>一、选课前准备</h3>
              <p>1. 请提前登录教学信息服务网核对培养计划，避免在开放瞬间集中查询。</p>
              <p>2. 禁止在多个浏览器标签页同时登录同一账号，否则先登录的会话将被踢下线。</p>
              <h3>二、海选与筛选</h3>
              <p>海选阶段不设人数上限，选课先后与最终中签结果无关，请勿反复刷新或高频点击页签。</p>
              <h3>三、抢选与退改</h3>
              <p>如遇页面长时间无响应、502/504 网关超时或连接重置，请耐心等待并避免使用任何自动化脚本。</p>
              <div className="jwc-pdf-footer">海上浇透大学教务处 · 第 1 / 1 页</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
