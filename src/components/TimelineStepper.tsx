import React from 'react';
import { RoundPhase } from '../types';

const ACTS: { phase: RoundPhase[]; label: string }[] = [
  { phase: ['story_haixuan'], label: '1. 12/16 海选' },
  { phase: ['story_haixuan_result'], label: '2. 12/24 放榜' },
  { phase: ['story_2045_crash'], label: '3. 12/28 炸服' },
  { phase: ['story_repair_window'], label: '4. 12/29 修复' },
  { phase: ['story_re_haixuan_1'], label: '5. 一海' },
  { phase: ['story_re_haixuan_2'], label: '6. 二海' },
  { phase: ['story_final_grab'], label: '7. 12/31 抢选' },
  { phase: ['result'], label: '8. 结算' },
];

export const TimelineStepper: React.FC<{ current: RoundPhase }> = ({ current }) => {
  const activeIdx = ACTS.findIndex((a) => a.phase.includes(current));
  if (activeIdx === -1) return null;

  return (
    <div className="timeline-bar">
      {ACTS.map((act, idx) => {
        const cls = idx < activeIdx ? 'done' : idx === activeIdx ? 'active' : '';
        return (
          <div key={act.label} className={`timeline-step ${cls}`}>
            <span className="timeline-dot">{idx < activeIdx ? '✓' : idx + 1}</span>
            <span>{act.label}</span>
          </div>
        );
      })}
    </div>
  );
};
