import React from 'react';
import {
  ChallengeGoalId,
  GameMode,
  LagLevel,
  PlayerRole,
  SavedSessionState,
  StudentProfile,
} from '../types';
import { CHALLENGE_GOALS } from '../data/challenges';
import { ALL_ENDINGS_CATALOG } from '../utils/achievements';
import { PlayerCollectionState } from '../utils/collection';

const PHASE_LABELS: Record<string, string> = {
  story_haixuan: '12/16 海选',
  story_2045_crash: '12/28 20:45 抢选崩溃',
  story_repair_window: '12/29 15:50 修复窗口期',
  story_re_haixuan_1: '12/29 第一次海选',
  story_re_haixuan_2: '12/30 第二次海选',
  story_migration_eve: '12/31 跨年前夕·服务器迁移',
  story_final_grab: '12/31 抢选后半阶段',
  speedrun_countdown: '纯抢选倒计时',
  speedrun_live: '纯抢选进行中',
};

interface StartScreenProps {
  mode: GameMode;
  onModeChange: (m: GameMode) => void;
  role: PlayerRole;
  onRoleChange: (r: PlayerRole) => void;
  goalId: ChallengeGoalId;
  onGoalChange: (g: ChallengeGoalId) => void;
  lagLevel: LagLevel;
  onLagChange: (l: LagLevel) => void;
  profile: StudentProfile;
  onProfileChange: (p: StudentProfile) => void;
  enableTutorial: boolean;
  onToggleTutorial: (v: boolean) => void;
  savedSession?: SavedSessionState | null;
  onResumeSaved?: () => void;
  onClearSaved?: () => void;
  collection?: PlayerCollectionState;
  onOpenCollection?: () => void;
  onStart: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  mode,
  onModeChange,
  role,
  onRoleChange,
  goalId,
  onGoalChange,
  lagLevel,
  onLagChange,
  profile,
  onProfileChange,
  enableTutorial,
  onToggleTutorial,
  savedSession = null,
  onResumeSaved,
  onClearSaved,
  collection,
  onOpenCollection,
  onStart,
}) => {
  const unlockedEndings = collection
    ? ALL_ENDINGS_CATALOG.filter((e) => Boolean(collection.unlockedEndings[e.id])).length
    : 0;

  return (
    <div className="start-shell">
      <div className="start-card">
        <div className="start-hero">
          <div className="start-crest">SJTU</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1>SJTU 抢课模拟器</h1>
            <p>1:1 仿真 2026-2027 春季学期选课全流程：海选、放榜、20:45 炸服、修复窗口期、两次海选与跨年夜抢选。</p>
          </div>
          {onOpenCollection && (
            <button
              type="button"
              className="start-collection-btn"
              onClick={onOpenCollection}
            >
              🏆 结局图鉴 ({unlockedEndings}/{ALL_ENDINGS_CATALOG.length})
            </button>
          )}
        </div>

        <div className="start-body">
          {savedSession && onResumeSaved && onClearSaved && (
            <div className="start-resume-bar">
              <div>
                <strong>检测到未完成进度：</strong>
                <span>
                  {PHASE_LABELS[savedSession.phase] ?? savedSession.phase} · 已选{' '}
                  {savedSession.enrollments.length} 门 · {savedSession.profile.name}（
                  {savedSession.profile.studentId}）
                </span>
              </div>
              <div className="start-resume-actions">
                <button type="button" className="btn-zf-query" onClick={onResumeSaved}>
                  继续上次进度
                </button>
                <button type="button" className="btn-zf-reset" onClick={onClearSaved}>
                  清除存档
                </button>
              </div>
            </div>
          )}

          <div className="start-field">
            <label>选择模式</label>
            <div className="start-modes">
              <button
                type="button"
                className={`mode-card ${mode === 'story' ? 'active' : ''}`}
                onClick={() => onModeChange('story')}
              >
                <strong>完整还原模式</strong>
                <span>按 12/16 至 12/31 真实事件顺序完整推进，含仿真浏览器三标签与任务栏时钟。</span>
              </button>
              <button
                type="button"
                className={`mode-card ${mode === 'speedrun' ? 'active' : ''}`}
                onClick={() => onModeChange('speedrun')}
              >
                <strong>纯抢选极限模式</strong>
                <span>从 20:44:55 倒计时直接开闸，90 秒内拼手速抢齐课表并蹲退课捡漏。</span>
              </button>
            </div>
          </div>

          <div className="start-field">
            <label>选择身份</label>
            <div className="start-modes">
              <button
                type="button"
                className={`mode-card ${role === 'manual' ? 'active' : ''}`}
                onClick={() => onRoleChange('manual')}
              >
                <strong>普通手抢党</strong>
                <span>纯粹靠 F5、手速与群聊退课情报硬刚教务土豆服务器，堂堂正正打印课表。</span>
              </button>
              <button
                type="button"
                className={`mode-card scripter ${role === 'scripter' ? 'active' : ''}`}
                onClick={() => onRoleChange('scripter')}
              >
                <strong>脚本工程师（附模板与代码）</strong>
                <span>解锁任务栏「grab_course.py」沙盒终端，可调参数/改代码并发请求，小心炸服与 WAF 约谈！</span>
              </button>
            </div>
          </div>

          <div className="start-field">
            <label>选课挑战目标（同步到任务栏记事本）</label>
            <div className="goal-grid">
              {CHALLENGE_GOALS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`goal-card ${goalId === g.id ? 'active' : ''}`}
                  onClick={() => onGoalChange(g.id)}
                >
                  <div className="goal-card-top">
                    <strong>{g.name}</strong>
                    <span className="goal-tag">{g.tag}</span>
                  </div>
                  <span>{g.description}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="start-row">
            <div className="start-field" style={{ flex: 1 }}>
              <label>姓名（用于打印课表）</label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => onProfileChange({ ...profile, name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onStart();
                }}
                placeholder="如：张三"
              />
            </div>
            <div className="start-field" style={{ flex: 1 }}>
              <label>学号</label>
              <input
                type="text"
                value={profile.studentId}
                onChange={(e) => onProfileChange({ ...profile, studentId: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onStart();
                }}
                placeholder="如：114514"
              />
            </div>
          </div>

          <div className="start-field">
            <label>服务器卡顿强度（开局后锁定）</label>
            <div className="seg-btns">
              {(['正常', '较卡', '20:45 地狱'] as const).map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  className={lagLevel === idx ? 'active' : ''}
                  onClick={() => onLagChange(idx as LagLevel)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {mode === 'story' && (
            <label className="start-check">
              <input
                type="checkbox"
                checked={enableTutorial}
                onChange={(e) => onToggleTutorial(e.target.checked)}
              />
              <span>开启新手教程</span>
            </label>
          )}

          <button type="button" className="start-btn" onClick={onStart}>
            开始模拟
          </button>

          <div className="start-disclaimer">
            <strong>免责声明：</strong>本项目仅供娱乐与界面交互演示。模拟环境内所有教师姓名、评价内容均为网络热梗虚构二创，与任何真实机构、教务系统及个人无关，亦不包含任何真实登录或自动化抢课功能。进入模拟后按键盘 F12 或点击浏览器地址栏右侧按钮可体验开发者工具彩蛋。
          </div>
        </div>
      </div>
    </div>
  );
};
