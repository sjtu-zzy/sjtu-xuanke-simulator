import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChatMessage, Course } from '../types';
import { getEffectiveCapacity } from '../utils/campusEvents';
import { useDraggableWindow } from '../utils/useDraggableWindow';

const QUICK_REPLIES = [
  '我卡成 502 了',
  '谁在用脚本？？',
  '感谢老哥让课！',
  '还有不点名的通识吗',
];

const JWC_REPLY_QUICK_REPLIES = [
  '祝一切顺利！',
  '现有证据不足以鉴别😂',
];

const WAVE2_FINAL_QUICK_REPLIES = [
  'JS-1 校验是啥鬼',
  '快放课啊！！',
];

interface ChatGroupWindowProps {
  messages: ChatMessage[];
  courses: Course[];
  enrolledCounts: Record<string, number>;
  capacityOverrides?: Record<string, number>;
  enrolledCourseIds?: Set<string>;
  jwcReplyDelivered?: boolean;
  migrationStage?: 'none' | 'migrating' | 'post_zero';
  isWave2Final?: boolean;
  onSendMessage: (text: string) => void;
  onJumpToPortal: (sectionId?: string) => void;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
}

export const ChatGroupWindow: React.FC<ChatGroupWindowProps> = ({
  messages,
  courses,
  enrolledCounts,
  capacityOverrides,
  enrolledCourseIds,
  jwcReplyDelivered = false,
  migrationStage = 'none',
  isWave2Final = false,
  onSendMessage,
  onJumpToPortal,
  onClose,
  zIndex,
  onFocus,
}) => {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const initialPos = useMemo(
    () => ({
      x: Math.max(16, (typeof window !== 'undefined' ? window.innerWidth : 1280) - 376),
      y: Math.max(48, (typeof window !== 'undefined' ? window.innerHeight : 800) - 448),
    }),
    []
  );
  const { pos, isDragging, handleMouseDown } = useDraggableWindow(initialPos, {
    width: 360,
    height: 404,
  });

  const sectionMap = useMemo(() => {
    const map = new Map<string, { courseId: string; capacity: number; initialEnrolled: number }>();
    for (const c of courses) {
      for (const s of c.sections) {
        map.set(s.id, {
          courseId: c.id,
          capacity: getEffectiveCapacity(s, capacityOverrides),
          initialEnrolled: s.initialEnrolled,
        });
      }
    }
    return map;
  }, [courses, capacityOverrides]);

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
      className={`win-float-window chat-win ${isDragging ? 'dragging' : ''}`}
      style={{ left: pos.x, top: pos.y, zIndex }}
      aria-label="浇大选课交流群 (486)"
      onMouseDown={onFocus}
    >
      <div className="win-float-titlebar chat-win-titlebar" onMouseDown={handleMouseDown}>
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
            const meta = sectionMap.get(m.intelSectionId);
            const cur = meta ? enrolledCounts[m.intelSectionId] ?? meta.initialEnrolled : 0;
            const remain = meta ? Math.max(0, meta.capacity - cur) : 0;
            const soldOut = !meta || remain <= 0;
            const alreadyEnrolledCourse = Boolean(
              meta && enrolledCourseIds?.has(meta.courseId)
            );
            const disabled = soldOut || alreadyEnrolledCourse;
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
                  <div className={`chat-intel-card ${disabled ? 'sold-out' : ''}`}>
                    <div className="chat-intel-top">
                      <span className="chat-intel-badge">⚡ 实时退课捡漏情报</span>
                      <span className={`chat-intel-seat ${disabled ? 'empty' : 'avail'}`}>
                        {alreadyEnrolledCourse
                          ? '已选该课'
                          : soldOut
                          ? '已被抢光'
                          : `余 ${remain} 席`}
                      </span>
                    </div>
                    <div className="chat-intel-text">{m.text}</div>
                    <button
                      type="button"
                      className="chat-intel-btn"
                      disabled={disabled}
                      onClick={() => onJumpToPortal(m.intelSectionId)}
                    >
                      {alreadyEnrolledCourse
                        ? '已选入该课程'
                        : soldOut
                        ? '名额已被抢走'
                        : '切回选课页抢座 →'}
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
        {[
          ...(isWave2Final ? WAVE2_FINAL_QUICK_REPLIES : []),
          ...(migrationStage === 'migrating'
            ? ['服务器正在迁移中😂']
            : migrationStage === 'post_zero'
            ? ['全是0/容量和禁选？？']
            : []),
          ...(jwcReplyDelivered ? JWC_REPLY_QUICK_REPLIES : []),
          ...QUICK_REPLIES,
        ].map((txt) => (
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
