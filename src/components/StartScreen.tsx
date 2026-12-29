import React from 'react';
import { GameMode, LagLevel, StudentProfile } from '../types';

interface StartScreenProps {
  mode: GameMode;
  onModeChange: (m: GameMode) => void;
  lagLevel: LagLevel;
  onLagChange: (l: LagLevel) => void;
  profile: StudentProfile;
  onProfileChange: (p: StudentProfile) => void;
  enableTutorial: boolean;
  onToggleTutorial: (v: boolean) => void;
  onStart: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  mode,
  onModeChange,
  lagLevel,
  onLagChange,
  profile,
  onProfileChange,
  enableTutorial,
  onToggleTutorial,
  onStart,
}) => {
  return (
    <div className="start-shell">
      <div className="start-card">
        <div className="start-hero">
          <div className="start-crest">SJTU</div>
          <div>
            <h1>SJTU 抢课模拟器</h1>
            <p>1:1 仿真 2026-2027 春季学期选课全流程：海选、放榜、20:45 炸服、修复窗口期、两次海选与跨年夜抢选。</p>
          </div>
        </div>

        <div className="start-body">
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
