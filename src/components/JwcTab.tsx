import React, { useEffect, useMemo, useState } from 'react';
import { JwcOverride, NoticeItem } from '../types';
import { JWC_NOTICES } from '../data/notices';

interface JwcTabProps {
  actIndex: number; // 1..8
  override: JwcOverride;
  onNoticeViewed: (noticeId: string) => void;
}

export const JwcTab: React.FC<JwcTabProps> = ({ actIndex, override, onNoticeViewed }) => {
  const notices = useMemo(
    () => JWC_NOTICES.filter((n) => n.unlockedAtAct <= actIndex),
    [actIndex]
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    setSelectedId(null);
  }, [actIndex]);
  const activeNotice: NoticeItem | null =
    notices.find((n) => n.id === selectedId) ?? notices[0] ?? null;

  const isGunmu = override.preset === 'gunmu';
  const displayTitle = isGunmu
    ? '棍母棍母棍母棍母棍母棍'
    : override.customTitle?.trim()
    ? override.customTitle
    : activeNotice?.title ?? '';

  const displayParagraphs = isGunmu
    ? [
        '棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母',
        '棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母 棍母',
      ]
    : override.customBody?.trim() && activeNotice
    ? [override.customBody, ...activeNotice.paragraphs.slice(1)]
    : activeNotice?.paragraphs ?? [];

  const displayDate =
    override.preset === 'runaway' ? '2077-06-07' : activeNotice?.date ?? '';
  const displaySignDate =
    override.preset === 'runaway' ? '2077年6月7日' : isGunmu ? '棍母棍母棍母' : activeNotice?.signDate ?? '';
  const displaySigner = isGunmu ? '棍母棍' : activeNotice?.signer ?? '教务处';

  return (
    <div className="jwc-page">
      <div className="jwc-top-banner">
        <div className="jwc-top-inner">
          <div className="jwc-logo">{isGunmu ? '棍母棍母' : '海上浇透大学教务处'}</div>
          <div className="jwc-nav-links">
            <span>{isGunmu ? '棍母' : '首页'}</span>
            <span>{isGunmu ? '棍母棍母' : '通知公告'}</span>
            <span>{isGunmu ? '棍母棍母' : '教学管理'}</span>
          </div>
        </div>
      </div>

      <div className="jwc-layout">
        <aside className="jwc-sidebar">
          <div className="jwc-side-hdr">{isGunmu ? '棍母' : '面向学生的通知'}</div>
          <ul>
            {notices.map((n) => (
              <li
                key={n.id}
                className={activeNotice?.id === n.id ? 'active' : ''}
                onClick={() => {
                  setSelectedId(n.id);
                  onNoticeViewed(n.id);
                }}
              >
                <div className="jwc-li-title">{isGunmu ? '棍母棍母棍母棍' : n.title}</div>
                <div className="jwc-li-date">{isGunmu ? '棍母' : n.date}</div>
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
                <span>{isGunmu ? '棍母棍母棍母棍' : '面向学生的通知'}</span>
                <span style={{ fontSize: 12, fontWeight: 400, color: '#666' }}>
                  {isGunmu
                    ? '棍母棍母 -> 棍母棍母 -> 棍母'
                    : '当前位置：首页 -> 面向学生的通知 -> 正文'}
                </span>
              </div>

              <div className="notice-banner-title">{displayTitle}</div>
              <div className="notice-meta">
                发布日期：{displayDate}　　点击量：{activeNotice.views}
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

              {!isGunmu && activeNotice.tableRows && override.preset === 'none' && (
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

              <div className="notice-sign">
                <div>{displaySigner}</div>
                <div>{displaySignDate}</div>
              </div>
            </>
          )}
        </article>
      </div>
    </div>
  );
};
