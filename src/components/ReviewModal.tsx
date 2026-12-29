import React from 'react';
import { Course, Section } from '../types';

interface ReviewModalProps {
  course: Course;
  section: Section;
  onClose: () => void;
}

export const ReviewModal: React.FC<ReviewModalProps> = ({ course, section, onClose }) => {
  const { review } = section;
  const ratingClass = review.rating >= 4.3 ? 'high' : review.rating >= 3.0 ? 'mid' : 'low';
  const stars = '★'.repeat(Math.round(review.rating)) + '☆'.repeat(5 - Math.round(review.rating));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-hdr">
          <div>
            <div style={{ fontSize: 11, color: '#5c6773' }}>SJTU 选课社区（迷你模拟版） · course.sjtu.mock</div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              ({course.code}) {course.name} — {section.teacher}
            </div>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div className={`rating-chip ${ratingClass}`} style={{ fontSize: 20, padding: '6px 12px' }}>
              {review.rating.toFixed(2)} / 5.0
            </div>
            <div>
              <div style={{ color: '#f59e0b', fontSize: 16, letterSpacing: 1 }}>{stars}</div>
              <div style={{ fontSize: 12, color: '#5c6773' }}>
                共 {review.reviewCount} 条虚拟点评 · {section.sectionCode} · {section.location}
              </div>
            </div>
          </div>

          <div className="tag-row">
            {review.tags.map((t) => (
              <span key={t} className="tag-pill">
                #{t}
              </span>
            ))}
          </div>

          <div className="review-dims">
            <div>
              <strong>给分与考核：</strong>
              {review.summary.grading}
            </div>
            <div>
              <strong>任务量与考勤：</strong>
              {review.summary.workload}
            </div>
            <div>
              <strong>讲课与体验：</strong>
              {review.summary.teaching}
            </div>
            <div>
              <strong>避雷与建议：</strong>
              {review.summary.advice}
            </div>
          </div>

          <div style={{ fontWeight: 700, marginBottom: 4 }}>精选同学短评</div>
          {review.comments.map((c, idx) => (
            <div key={idx} className="review-comment">
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#5c6773', marginBottom: 3 }}>
                <span>
                  <strong>{c.author}</strong> · {c.semester} · {'★'.repeat(c.stars)}
                </span>
                {c.grade && (
                  <span style={{ color: '#1b4f72', fontWeight: 700 }}>记录成绩：{c.grade}</span>
                )}
              </div>
              <div>{c.content}</div>
            </div>
          ))}
        </div>

        <div className="modal-ftr">
          <button type="button" className="btn-primary" onClick={onClose}>
            我知道了，回去抢课
          </button>
        </div>
      </div>
    </div>
  );
};
