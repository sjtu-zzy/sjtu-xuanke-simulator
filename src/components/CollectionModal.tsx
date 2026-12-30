import React, { useState } from 'react';
import { ALL_ENDINGS_CATALOG, ALL_TITLES_CATALOG } from '../utils/achievements';
import { PlayerCollectionState } from '../utils/collection';
import { formatElapsed } from '../utils/schedule';

interface CollectionModalProps {
  collection: PlayerCollectionState;
  onReset: () => void;
  onClose: () => void;
}

export const CollectionModal: React.FC<CollectionModalProps> = ({
  collection,
  onReset,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const unlockedEndingCount = ALL_ENDINGS_CATALOG.filter(
    (e) => Boolean(collection.unlockedEndings[e.id])
  ).length;
  const unlockedTitleCount = ALL_TITLES_CATALOG.filter(
    (t) => Boolean(collection.unlockedTitles[t.title])
  ).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card wide collection-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-hdr">
          <strong>🏆 多周目结局图鉴与最佳战绩</strong>
          <button type="button" className="btn-zf-reset" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="modal-body">
          <div className="collection-stats-bar">
            <div className="collection-stat">
              <strong>{collection.totalRuns}</strong>
              <span>累计局数</span>
            </div>
            <div className="collection-stat">
              <strong>
                {unlockedEndingCount}/{ALL_ENDINGS_CATALOG.length}
              </strong>
              <span>已解锁结局</span>
            </div>
            <div className="collection-stat">
              <strong>
                {unlockedTitleCount}/{ALL_TITLES_CATALOG.length}
              </strong>
              <span>已获得称号</span>
            </div>
            <div className="collection-stat">
              <strong>
                {collection.bestStoryAvgRating > 0
                  ? `${collection.bestStoryAvgRating.toFixed(2)}分 / ${collection.bestStoryCredits.toFixed(1)}`
                  : '—'}
              </strong>
              <span>完整模式最高均分/学分</span>
            </div>
            <div className="collection-stat">
              <strong>
                {collection.bestSpeedrunElapsedMs !== null
                  ? formatElapsed(collection.bestSpeedrunElapsedMs)
                  : collection.bestSpeedrunAvgRating > 0
                  ? `${collection.bestSpeedrunAvgRating.toFixed(2)}分`
                  : '—'}
              </strong>
              <span>极速模式最快完课(≥3门)</span>
            </div>
          </div>

          <div className="collection-sec-title">
            结局图鉴（{unlockedEndingCount}/{ALL_ENDINGS_CATALOG.length}）
          </div>
          <div className="collection-grid">
            {ALL_ENDINGS_CATALOG.map((entry) => {
              const rec = collection.unlockedEndings[entry.id];
              return (
                <div
                  key={entry.id}
                  className={`collection-ending-card ${rec ? `unlocked ${entry.tone}` : 'locked'}`}
                >
                  <div className="collection-ending-top">
                    <span className="collection-ending-badge">
                      {rec ? entry.badge : '未解锁'}
                    </span>
                    {rec && <span className="collection-count">×{rec.count}</span>}
                  </div>
                  <div className="collection-ending-title">
                    {rec ? entry.title : '???'}
                  </div>
                  <div className="collection-ending-hint">{entry.hint}</div>
                </div>
              );
            })}
          </div>

          <div className="collection-sec-title" style={{ marginTop: 16 }}>
            玩梗称号墙（{unlockedTitleCount}/{ALL_TITLES_CATALOG.length}）
          </div>
          <div className="collection-titles-grid">
            {ALL_TITLES_CATALOG.map((entry) => {
              const rec = collection.unlockedTitles[entry.title];
              return (
                <div
                  key={entry.title}
                  className={`collection-title-chip ${rec ? 'unlocked' : 'locked'}`}
                  title={entry.hint}
                >
                  <div className="collection-title-top">
                    <strong>{rec ? entry.title : '🔒 未解锁'}</strong>
                    {rec && <span>×{rec.count}</span>}
                  </div>
                  <div className="collection-title-hint">{entry.hint}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="modal-ftr">
          <button
            type="button"
            className={`btn-zf-reset ${confirmReset ? 'collection-reset-danger' : ''}`}
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                return;
              }
              onReset();
              setConfirmReset(false);
            }}
          >
            {confirmReset ? '确认清空全部纪录？' : '重置收集纪录'}
          </button>
          <button type="button" className="btn-zf-query" onClick={onClose}>
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
