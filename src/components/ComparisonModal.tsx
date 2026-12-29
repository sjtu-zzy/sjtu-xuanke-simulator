import React from 'react';
import { Enrollment } from '../types';
import { findSection } from '../data/courses';

interface ComparisonModalProps {
  title: string;
  beforeEnrollments: Enrollment[];
  afterEnrollments: Enrollment[];
  won: string[];
  lost: string[];
  nextLabel: string;
  onContinue: () => void;
}

const DAYS = ['一', '二', '三', '四', '五'];

function buildGridMap(list: Enrollment[]) {
  const m = new Map<string, string[]>();
  for (const e of list) {
    const f = findSection(e.sectionId);
    if (!f) continue;
    const shortName = f.section.teacher.slice(0, 3);
    for (const slot of f.section.timeSlots) {
      for (let p = slot.start; p <= slot.end; p++) {
        const key = `${slot.day}-${p}`;
        const existing = m.get(key) ?? [];
        if (!existing.includes(shortName)) {
          existing.push(shortName);
        }
        m.set(key, existing);
      }
    }
  }
  return m;
}

const MiniGrid: React.FC<{ list: Enrollment[]; cls: string }> = ({ list, cls }) => {
  const map = buildGridMap(list);
  return (
    <table className="tt-table" style={{ fontSize: 10 }}>
      <thead>
        <tr>
          <th style={{ width: 24 }}>节</th>
          {DAYS.map((d) => (
            <th key={d}>{d}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: 13 }, (_, i) => i + 1).map((p) => (
          <tr key={p}>
            <td style={{ background: '#f5f7fa' }}>{p}</td>
            {[1, 2, 3, 4, 5].map((d) => {
              const names = map.get(`${d}-${p}`);
              const label = names ? names.join('/') : '';
              return (
                <td key={d} className={label ? cls : ''} style={{ height: 18 }}>
                  {label}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export const ComparisonModal: React.FC<ComparisonModalProps> = ({
  title,
  beforeEnrollments,
  afterEnrollments,
  won,
  lost,
  nextLabel,
  onContinue,
}) => {
  return (
    <div className="modal-backdrop">
      <div className="modal-card wide" style={{ maxWidth: 860 }}>
        <div className="modal-hdr">
          <div style={{ fontWeight: 700, fontSize: 15 }}>{title}</div>
        </div>
        <div className="modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4, color: '#1b4f72' }}>
                筛选前（{beforeEnrollments.length} 门）
              </div>
              <MiniGrid list={beforeEnrollments} cls="tt-cell-filled pending" />
            </div>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4, color: '#1e7e34' }}>
                筛选后（{afterEnrollments.length} 门）
              </div>
              <MiniGrid list={afterEnrollments} cls="tt-cell-filled" />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ background: '#f0faf2', border: '1px solid #c3e6cb', borderRadius: 4, padding: 10 }}>
              <div style={{ fontWeight: 700, color: '#1e7e34', marginBottom: 4 }}>
                已选上（{won.length} 门）
              </div>
              {won.length === 0 ? (
                <div style={{ fontSize: 12, color: '#6b7682' }}>无新增中签课程</div>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5 }}>
                  {won.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
            <div style={{ background: '#fff5f5', border: '1px solid #f5c6cb', borderRadius: 4, padding: 10 }}>
              <div style={{ fontWeight: 700, color: '#c5221f', marginBottom: 4 }}>
                未选上（{lost.length} 门）
              </div>
              {lost.length === 0 ? (
                <div style={{ fontSize: 12, color: '#6b7682' }}>全部中签</div>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5 }}>
                  {lost.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
        <div className="modal-ftr">
          <button type="button" className="btn-zf-query" onClick={onContinue}>
            {nextLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
