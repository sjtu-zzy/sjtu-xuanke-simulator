import React from 'react';
import { ADJUSTMENT_NOTICE, PAUSE_NOTICES } from '../data/notices';

interface NoticeModalProps {
  kind: 'pause' | 'adjust';
  variantIndex: number;
  onCycleVariant: () => void;
  onClose: () => void;
  closeLabel?: string;
}

export const NoticeModal: React.FC<NoticeModalProps> = ({
  kind,
  variantIndex,
  onCycleVariant,
  onClose,
  closeLabel = '返回选课系统',
}) => {
  const notice =
    kind === 'adjust' ? ADJUSTMENT_NOTICE : PAUSE_NOTICES[variantIndex % PAUSE_NOTICES.length];

  return (
    <div className="modal-backdrop">
      <div className="modal-card wide">
        <div className="modal-hdr">
          <div style={{ fontWeight: 700, fontSize: 14 }}>
            {kind === 'adjust'
              ? '教务处选课安排调整通知'
              : `教务处紧急通知 · 当前版本：${notice.label}`}
          </div>
          {kind === 'pause' && (
            <button type="button" className="btn-ghost" onClick={onCycleVariant}>
              🛠️ F12 二创切换（{(variantIndex % PAUSE_NOTICES.length) + 1}/{PAUSE_NOTICES.length}）
            </button>
          )}
        </div>

        <div className="modal-body" style={{ padding: '20px 26px' }}>
          <div className="notice-redline">
            <span>面向学生的通知</span>
            <span style={{ fontSize: 12, fontWeight: 400, color: '#666' }}>{notice.breadcrumb}</span>
          </div>

          <div className="notice-banner-title">{notice.title}</div>
          <div className="notice-meta">
            发布日期：{notice.date}　　点击量：{notice.views}
          </div>

          {notice.paragraphs.map((p, idx) => (
            <p key={idx} style={{ textIndent: '2em', fontSize: 14.5, lineHeight: 1.85, margin: '10px 0' }}>
              {p}
            </p>
          ))}

          {notice.hasTable && notice.tableRows && (
            <table className="section-table" style={{ marginTop: 14, border: '1px solid #d5dce4' }}>
              <thead>
                <tr>
                  <th>选课轮次</th>
                  <th>调整后开放时间</th>
                </tr>
              </thead>
              <tbody>
                {notice.tableRows.map((row) => (
                  <tr key={row.round}>
                    <td style={{ fontWeight: 600 }}>{row.round}</td>
                    <td>{row.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="notice-sign">
            <div>{notice.signer}</div>
            <div>{notice.signDate}</div>
          </div>
        </div>

        <div className="modal-ftr">
          {kind === 'pause' && (
            <button type="button" className="btn-ghost" onClick={onCycleVariant}>
              再切一个 F12 彩蛋版
            </button>
          )}
          <button type="button" className="btn-crimson" onClick={onClose}>
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
