import React from 'react';
import { PersistentData } from '../types';
import { ALL_ACHIEVEMENTS } from '../utils/storage';

interface AchievementsModalProps {
  data: PersistentData;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({ data, onClose }) => {
  const unlockedCount = Object.keys(data.unlockedAchievements).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-hdr">
          <div style={{ fontWeight: 700, fontSize: 15 }}>
            🏅 成就图鉴与历史纪录（已解锁 {unlockedCount} / {ALL_ACHIEVEMENTS.length}）
          </div>
          <button type="button" className="btn-ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body">
          <div className="ach-stats-row">
            <div className="metric-box">
              <div className="metric-val">{data.totalRuns}</div>
              <div className="metric-lbl">累计游玩局数</div>
            </div>
            <div className="metric-box">
              <div className="metric-val">{data.bestAvgRating.toFixed(2)}</div>
              <div className="metric-lbl">历史最高均分</div>
            </div>
            <div className="metric-box">
              <div className="metric-val">{data.bestCredits.toFixed(1)}</div>
              <div className="metric-lbl">单局最高学分</div>
            </div>
          </div>

          <div className="ach-catalog">
            {ALL_ACHIEVEMENTS.map((def) => {
              const unlocked = !!data.unlockedAchievements[def.id];
              return (
                <div key={def.id} className={`ach-item ${unlocked ? 'unlocked' : 'locked'}`}>
                  <div className="ach-item-title">
                    {unlocked ? '🏆' : '🔒'} {def.title}
                  </div>
                  <div className="ach-item-desc">{def.desc}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="modal-ftr">
          <button type="button" className="btn-primary" onClick={onClose}>
            继续抢课
          </button>
        </div>
      </div>
    </div>
  );
};
