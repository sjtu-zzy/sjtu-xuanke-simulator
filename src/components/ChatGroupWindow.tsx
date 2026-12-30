import React, { useEffect, useRef, useState } from 'react';
import { ChatMessage } from '../types';

const QUICK_REPLIES = [
  '我卡成 502 了',
  '谁在用脚本？？',
  '感谢老哥让课！',
  '还有不点名的通识吗',
];

interface ChatGroupWindowProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onJumpToPortal: (sectionId?: string) => void;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
}

export const ChatGroupWindow: React.FC<ChatGroupWindowProps> = ({
  messages,
  onSendMessage,
  onJumpToPortal,
  onClose,
  zIndex,
  onFocus,
}) => {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSendMessage(text);
    setDraft('');
  };

  return (
    <section
      className="win-float-window chat-win"
      style={{ zIndex }}
      aria-label="浇大选课交流群 (486)"
      onMouseDown={onFocus}
    >
      <div className="win-float-titlebar chat-win-titlebar">
        <div className="win-float-title">
          <span>💬</span>
          <strong>浇大选课交流群 (486)</strong>
        </div>
        <div className="win-float-ctrls">
          <button type="button" title="最小化" aria-label="最小化交流群" onClick={onClose}>
            —
          </button>
          <button type="button" className="close" title="关闭" aria-label="关闭交流群" onClick={onClose}>
            ×
          </button>
        </div>
      </div>

      <div className="chat-win-body">
        {messages.map((m) => {
          if (m.isSystem) {
            return (
              <div key={m.id} className="chat-msg-system">
                <span>{m.text}</span>
              </div>
            );
          }
          if (m.intelSectionId) {
            return (
              <div key={m.id} className="chat-msg-row">
                <div className="chat-avatar" style={{ background: m.color }}>
                  {m.avatar}
                </div>
                <div className="chat-msg-col">
                  <div className="chat-msg-meta">
                    <span className="chat-sender">{m.sender}</span>
                    <span className="chat-time">{m.time}</span>
                  </div>
                  <div className="chat-intel-card">
                    <div className="chat-intel-badge">⚡ 实时退课捡漏情报</div>
                    <div className="chat-intel-text">{m.text}</div>
                    <button
                      type="button"
                      className="chat-intel-btn"
                      onClick={() => onJumpToPortal(m.intelSectionId)}
                    >
                      切回选课页抢座 →
                    </button>
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div key={m.id} className={`chat-msg-row ${m.isSelf ? 'self' : ''}`}>
              {!m.isSelf && (
                <div className="chat-avatar" style={{ background: m.color }}>
                  {m.avatar}
                </div>
              )}
              <div className="chat-msg-col">
                <div className="chat-msg-meta">
                  <span className="chat-sender">{m.sender}</span>
                  <span className="chat-time">{m.time}</span>
                </div>
                <div className={`chat-bubble ${m.isSelf ? 'self' : ''}`}>{m.text}</div>
              </div>
              {m.isSelf && (
                <div className="chat-avatar self" style={{ background: m.color }}>
                  {m.avatar}
                </div>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="chat-quick-row">
        {QUICK_REPLIES.map((txt) => (
          <button
            key={txt}
            type="button"
            className="chat-quick-pill"
            onClick={() => onSendMessage(txt)}
          >
            {txt}
          </button>
        ))}
      </div>

      <form className="chat-input-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="在群里吐槽两句...（回车发送）"
          maxLength={120}
        />
        <button type="submit" disabled={!draft.trim()}>
          发送
        </button>
      </form>
    </section>
  );
};
