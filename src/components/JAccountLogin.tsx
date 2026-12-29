import React from 'react';
import { GameMode, SandboxSettings, StudentProfile } from '../types';

interface JAccountLoginProps {
  mode: GameMode;
  onModeChange: (m: GameMode) => void;
  settings: SandboxSettings;
  onSettingsChange: (s: SandboxSettings) => void;
  profile: StudentProfile;
  onProfileChange: (p: StudentProfile) => void;
  onOpenAchievements: () => void;
  onLogin: () => void;
  isKickout?: boolean;
}

export const JAccountLogin: React.FC<JAccountLoginProps> = ({
  mode,
  onModeChange,
  settings,
  onSettingsChange,
  profile,
  onProfileChange,
  onOpenAchievements,
  onLogin,
  isKickout,
}) => {
  return (
    <div className="login-shell">
      <header className="login-topbar">
        <div className="login-brand">
          <span>上海交通大学教学信息服务网</span>
          <span className="brand-badge">抢课模拟器 v2 · 娱乐二创版</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" className="hdr-btn" onClick={onOpenAchievements}>
            🏅 成就图鉴
          </button>
          <span style={{ fontSize: 12, opacity: 0.9 }}>i.sjtu.mock / 2026-2027-2</span>
        </div>
      </header>

      <main className="login-main">
        <div className="login-card">
          <section className="login-left">
            <div>
              <h1>SJTU 抢课模拟器 v2</h1>
              <p className="login-subtitle">
                保留交大红顶栏 + 正方教务多行筛选与表格复刻，严格还原「海选 → 放榜对比 → 12/28 20:45 炸服 → 12/29 修复期主修消失 → 两次海选 → 跨年夜抢选 → 黑白打印课表」完整 8 幕名场面。
              </p>
              <ul className="feature-list">
                <li>• 真实感拉满：正方 AJAX 菊花加载、Chrome 无响应报错、20:45 连续超时、Potato WAF 高频限流</li>
                <li>• 全网热梗阵容：孙笑川《基础日语》、张雪峰《长跑与考研规划》、马保国《混元形意太极拳》、罗翔、宋浩、雷军、华强、听泉鉴宝、张维为、局座…</li>
                <li>• 沉浸式新手引导：第 1 幕 5 步教程 + 每幕简短规则提示卡</li>
                <li>• 仿正方黑白打印课表：支持自定义姓名/学号并一键导出 PNG 战报图</li>
              </ul>
            </div>

            <div className="disclaimer-box">
              <strong>免责声明：</strong>本项目纯属前端娱乐模拟，所有课程、教师与评价均为网络热梗虚构内容，与真实高校教务系统及任何真人无关；不含真实登录或抢课脚本功能。
            </div>
          </section>

          <section className="login-right">
            {isKickout && (
              <div className="kickout-alert">
                <strong>⚠ 登录状态已失效（?kickout=1）</strong>
                <br />
                检测到你在另一个标签页登录了教学信息服务网，当前会话已被踢下线！放心，已选课程已为你保留，点击下方按钮秒速重登。
              </div>
            )}

            <div>
              <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>
                {isKickout ? '重新通过 jAccount 登录' : '选择模拟模式'}
              </h2>
              {!isKickout && (
                <div className="mode-grid">
                  <button
                    type="button"
                    className={`mode-option ${mode === 'story' ? 'active' : ''}`}
                    onClick={() => onModeChange('story')}
                  >
                    <div className="mode-title">
                      <span>完整 8 幕剧情模式</span>
                      <span style={{ fontSize: 11, color: '#a6192e' }}>推荐体验</span>
                    </div>
                    <div className="mode-desc">
                      12/16 海选 → 放榜前后对比 → 12/28 20:45炸服 → 12/29 修复期只读侦察 → 两次海选 → 跨年夜抢选 → 打印课表结算
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`mode-option ${mode === 'speedrun' ? 'active' : ''}`}
                    onClick={() => onModeChange('speedrun')}
                  >
                    <div className="mode-title">
                      <span>纯抢选极限模式</span>
                      <span style={{ fontSize: 11, color: '#1b4f72' }}>90秒挑战</span>
                    </div>
                    <div className="mode-desc">
                      20:44:55 倒计时直接开闸！超拟真长尾卡顿 + AI 疯狂抢名额 + 随机退课捡漏
                    </div>
                  </button>
                </div>
              )}
            </div>

            {!isKickout && (
              <div className="sandbox-panel">
                <div style={{ fontWeight: 700, fontSize: 12.5, color: '#333' }}>
                  个人信息（用于打印版 PNG 课表）
                </div>
                <div className="profile-inputs">
                  <input
                    type="text"
                    placeholder="姓名（如：交大抢课王）"
                    value={profile.name}
                    onChange={(e) => onProfileChange({ ...profile, name: e.target.value })}
                  />
                  <input
                    type="text"
                    placeholder="学号（如：526010910001）"
                    value={profile.studentId}
                    onChange={(e) => onProfileChange({ ...profile, studentId: e.target.value })}
                  />
                </div>

                <div style={{ fontWeight: 700, fontSize: 12.5, color: '#333', marginTop: 2 }}>
                  沙盒参数
                </div>
                <div className="slider-row">
                  <span>服务器卡顿</span>
                  <div className="seg-btns">
                    {(['丝滑校园网', '正常期末周', '地狱土豆'] as const).map((label, idx) => (
                      <button
                        key={label}
                        type="button"
                        className={settings.lagLevel === idx ? 'active' : ''}
                        onClick={() => onSettingsChange({ ...settings, lagLevel: idx as 0 | 1 | 2 })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="slider-row">
                  <span>整活梗浓度</span>
                  <div className="seg-btns">
                    {(['温和写实', '经典交大', '抽象拉满'] as const).map((label, idx) => (
                      <button
                        key={label}
                        type="button"
                        className={settings.memeLevel === idx ? 'active' : ''}
                        onClick={() => onSettingsChange({ ...settings, memeLevel: idx as 0 | 1 | 2 })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <button type="button" className="btn-jaccount" onClick={onLogin}>
              {isKickout ? '通过模拟 jAccount 重新登录' : '通过模拟 jAccount 一键登录'}
            </button>
          </section>
        </div>
      </main>
    </div>
  );
};
