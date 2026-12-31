import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EmailFeedbackTone, EmailItem } from '../types';
import { FEEDBACK_TONE_OPTIONS } from '../data/emails';
import { useDraggableWindow } from '../utils/useDraggableWindow';

type MailFolderFilter = 'all' | 'inbox' | 'sent';

interface MailClientWindowProps {
  emails: EmailItem[];
  canSendFeedback: boolean;
  feedbackSent: boolean;
  onSelectEmail: (emailId: string) => void;
  onSendFeedback: (tone: EmailFeedbackTone) => void;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
}

const FEEDBACK_SUBJECT =
  '关于建议回滚12月28日晚异常抢选结果的反馈——2026-2027学年春季学期选课建议';

function formatShortTime(timeText: string): string {
  const m = timeText.match(/(\d{1,2})月(\d{1,2})日\s*(上午|下午)?\s*(\d{1,2}:\d{2})/);
  if (!m) return timeText;
  const [, month, day, period, clock] = m;
  const [hStr, min] = clock.split(':');
  let h = Number(hStr);
  if (period === '下午' && h < 12) h += 12;
  if (period === '上午' && h === 12) h = 0;
  return `${month}/${day} ${String(h).padStart(2, '0')}:${min}`;
}

export const MailClientWindow: React.FC<MailClientWindowProps> = ({
  emails,
  canSendFeedback,
  feedbackSent,
  onSelectEmail,
  onSendFeedback,
  onClose,
  zIndex,
  onFocus,
}) => {
  const [folder, setFolder] = useState<MailFolderFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [selectedTone, setSelectedTone] = useState<EmailFeedbackTone>('rollback');
  const seenOfficialIdsRef = useRef<Set<string>>(new Set());
  const pendingSelectSentRef = useRef(false);

  const initialPos = useMemo(
    () => ({
      x: Math.max(16, Math.round(((typeof window !== 'undefined' ? window.innerWidth : 1280) - 660) / 2)),
      y: Math.max(48, Math.round(((typeof window !== 'undefined' ? window.innerHeight : 800) - 460) / 2) - 12),
    }),
    []
  );
  const { pos, isDragging, handleMouseDown } = useDraggableWindow(initialPos, {
    width: 660,
    height: 460,
  });

  const inboxCount = useMemo(
    () => emails.filter((e) => e.folder === 'inbox').length,
    [emails]
  );
  const sentCount = useMemo(
    () => emails.filter((e) => e.folder === 'sent').length,
    [emails]
  );
  const inboxUnread = useMemo(
    () => emails.filter((e) => e.folder === 'inbox' && e.unread).length,
    [emails]
  );

  const hasOfficialReply = useMemo(
    () => emails.some((e) => e.isOfficialJwcReply),
    [emails]
  );

  const filteredEmails = useMemo(() => {
    if (folder === 'all') return emails;
    return emails.filter((e) => e.folder === folder);
  }, [emails, folder]);

  // Auto-select newest official JWC reply when it arrives, or newest unread / first email when unset
  useEffect(() => {
    const newOfficial = emails.find(
      (e) => e.isOfficialJwcReply && !seenOfficialIdsRef.current.has(e.id)
    );
    if (newOfficial) {
      seenOfficialIdsRef.current.add(newOfficial.id);
      setSelectedId(newOfficial.id);
      setComposeOpen(false);
      if (folder === 'sent') {
        setFolder('inbox');
      }
      return;
    }

    if (pendingSelectSentRef.current) {
      const sentMail = emails.find((e) => e.folder === 'sent');
      if (sentMail) {
        pendingSelectSentRef.current = false;
        setSelectedId(sentMail.id);
        setComposeOpen(false);
        return;
      }
    }

    const exists = selectedId !== null && emails.some((e) => e.id === selectedId);
    if (!exists) {
      const newestUnread = emails.find((e) => e.unread);
      setSelectedId(newestUnread?.id ?? emails[0]?.id ?? null);
    }
  }, [emails, selectedId, folder]);

  useEffect(() => {
    if ((feedbackSent || !canSendFeedback) && composeOpen) {
      setComposeOpen(false);
    }
  }, [feedbackSent, canSendFeedback, composeOpen]);

  const activeEmail = useMemo(
    () => filteredEmails.find((e) => e.id === selectedId) ?? filteredEmails[0] ?? null,
    [filteredEmails, selectedId]
  );

  // Mark currently displayed unread email as read (including auto-selected emails)
  useEffect(() => {
    if (!composeOpen && activeEmail?.unread) {
      onSelectEmail(activeEmail.id);
    }
  }, [composeOpen, activeEmail, onSelectEmail]);

  const handleSelectItem = (email: EmailItem) => {
    setSelectedId(email.id);
    setComposeOpen(false);
    if (email.unread) {
      onSelectEmail(email.id);
    }
  };

  const handleSend = () => {
    if (feedbackSent) return;
    pendingSelectSentRef.current = true;
    onSendFeedback(selectedTone);
    setComposeOpen(false);
    if (folder === 'inbox') {
      setFolder('all');
    }
  };

  return (
    <section
      className={`win-float-window mail-win ${isDragging ? 'dragging' : ''}`}
      style={{ left: pos.x, top: pos.y, zIndex }}
      aria-label="交大邮箱 — mail.sjtu.edu.cn"
      onMouseDown={onFocus}
    >
      <div className="win-float-titlebar mail-titlebar" onMouseDown={handleMouseDown}>
        <div className="win-float-title">
          <span>📧</span>
          <strong>交大邮箱 — mail.sjtu.edu.cn</strong>
        </div>
        <div className="win-float-ctrls">
          <button type="button" title="最小化" aria-label="最小化邮箱" onClick={onClose}>
            —
          </button>
          <button
            type="button"
            className="close"
            title="关闭"
            aria-label="关闭邮箱"
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </div>

      <div className="mail-toolbar">
        <div className="mail-folders" role="tablist" aria-label="邮箱文件夹">
          <button
            type="button"
            role="tab"
            aria-selected={folder === 'all'}
            className={`mail-folder-btn ${folder === 'all' ? 'active' : ''}`}
            onClick={() => setFolder('all')}
          >
            全部
            <span className="mail-folder-count">{emails.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={folder === 'inbox'}
            className={`mail-folder-btn ${folder === 'inbox' ? 'active' : ''}`}
            onClick={() => setFolder('inbox')}
          >
            收件箱
            <span className="mail-folder-count">{inboxCount}</span>
            {inboxUnread > 0 && <span className="mail-folder-unread">{inboxUnread}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={folder === 'sent'}
            className={`mail-folder-btn ${folder === 'sent' ? 'active' : ''}`}
            onClick={() => setFolder('sent')}
          >
            已发送
            <span className="mail-folder-count">{sentCount}</span>
          </button>
        </div>

        <div className="mail-toolbar-actions">
          {canSendFeedback && !feedbackSent && (
            <button
              type="button"
              className={`mail-compose-btn ${composeOpen ? 'active' : ''}`}
              onClick={() => setComposeOpen((v) => !v)}
            >
              ✉ 致信教务处（建议回滚28日晚抢选）
            </button>
          )}
          {feedbackSent && (
            <span className="mail-sent-pill">
              {hasOfficialReply ? '✓ 教务处已回复' : '✓ 已致信教务处，等待回复'}
            </span>
          )}
        </div>
      </div>

      <div className="mail-body">
        <aside className="mail-sidebar" aria-label="邮件列表">
          {filteredEmails.length === 0 ? (
            <div className="mail-sidebar-empty">当前文件夹暂无邮件</div>
          ) : (
            filteredEmails.map((email) => {
              const isSelected = !composeOpen && activeEmail?.id === email.id;
              return (
                <button
                  key={email.id}
                  type="button"
                  className={`mail-item ${isSelected ? 'active' : ''} ${
                    email.unread ? 'unread' : ''
                  }`}
                  onClick={() => handleSelectItem(email)}
                >
                  <div className="mail-item-top">
                    <span className="mail-item-sender-wrap">
                      {email.unread && <span className="mail-unread-dot" aria-label="未读" />}
                      <span className="mail-item-sender">
                        {email.folder === 'sent' ? '我 → 教务处选课反馈组' : email.fromName}
                      </span>
                    </span>
                    <span className="mail-item-time">{formatShortTime(email.timeText)}</span>
                  </div>
                  <div className="mail-item-subject">{email.subject}</div>
                  {email.isOfficialJwcReply && (
                    <span className="mail-item-tag">官方回复</span>
                  )}
                </button>
              );
            })
          )}
        </aside>

        <main className="mail-reader">
          {composeOpen ? (
            <div className="mail-compose-card">
              <div className="mail-compose-title">
                <span>✉ 写邮件：致信教务处选课反馈组</span>
                <button
                  type="button"
                  className="mail-compose-close"
                  onClick={() => setComposeOpen(false)}
                >
                  返回阅读
                </button>
              </div>
              <div className="mail-compose-meta">
                <div>
                  <span className="mail-meta-label">收件人：</span>
                  <span className="mail-addr-pill">教务处选课反馈组 &lt;jwc-xk@sjtu.edu.cn&gt;</span>
                </div>
                <div>
                  <span className="mail-meta-label">主题：</span>
                  <span className="mail-compose-subject">{FEEDBACK_SUBJECT}</span>
                </div>
              </div>

              <div className="mail-compose-prompt">请选择你的反馈语气与诉求：</div>
              <div className="mail-tone-list">
                {FEEDBACK_TONE_OPTIONS.map((opt) => (
                  <label
                    key={opt.id}
                    className={`mail-tone-option ${selectedTone === opt.id ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="feedback-tone"
                      value={opt.id}
                      checked={selectedTone === opt.id}
                      onChange={() => setSelectedTone(opt.id)}
                    />
                    <div className="mail-tone-copy">
                      <strong>{opt.label}</strong>
                      <span>{opt.preview}</span>
                    </div>
                  </label>
                ))}
              </div>

              <div className="mail-compose-footer">
                <button
                  type="button"
                  className="mail-btn-secondary"
                  onClick={() => setComposeOpen(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="mail-btn-primary"
                  onClick={handleSend}
                >
                  发送反馈邮件
                </button>
              </div>
            </div>
          ) : activeEmail ? (
            <>
              <header className="mail-hdr">
                <div
                  className={`mail-avatar ${activeEmail.folder === 'sent' ? 'sent' : ''}`}
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                    <circle cx="12" cy="8.2" r="4.1" />
                    <path d="M4.5 20.2c0-3.8 3.36-6.2 7.5-6.2s7.5 2.4 7.5 6.2v.8h-15v-.8z" />
                  </svg>
                </div>
                <div className="mail-hdr-main">
                  <div className="mail-hdr-top">
                    <h2 className="mail-subject">{activeEmail.subject}</h2>
                    <span className="mail-time">{activeEmail.timeText}</span>
                  </div>
                  <div className="mail-hdr-row">
                    <span className="mail-meta-label">发件人:</span>
                    <span className="mail-addr-pill">
                      {activeEmail.fromName} &lt;{activeEmail.fromEmail}&gt;
                    </span>
                    {activeEmail.unread && (
                      <button
                        type="button"
                        className="mail-mark-read-btn"
                        onClick={() => onSelectEmail(activeEmail.id)}
                      >
                        标为已读
                      </button>
                    )}
                  </div>
                  <div className="mail-hdr-row">
                    <span className="mail-meta-label">收件人:</span>
                    <span className="mail-addr-pill">{activeEmail.toDisplay}</span>
                  </div>
                </div>
              </header>

              <article className="mail-content">
                {activeEmail.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
                {activeEmail.closingQuote && (
                  <div className="mail-closing-quote">
                    <span>{activeEmail.closingQuote}</span>
                  </div>
                )}
              </article>
            </>
          ) : (
            <div className="mail-reader-empty">请选择一封邮件查看内容</div>
          )}
        </main>
      </div>
    </section>
  );
};
