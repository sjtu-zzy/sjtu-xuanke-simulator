import React from 'react';
import { GameMode, SandboxSettings } from '../types';

interface JAccountLoginProps {
  mode: GameMode;
  onModeChange: (m: GameMode) => void;
  settings: SandboxSettings;
  onSettingsChange: (s: SandboxSettings) => void;
  onLogin: () => void;
  isKickout?: boolean;
}

export const JAccountLogin: React.FC<JAccountLoginProps> = ({
  mode,
  onModeChange,
  settings,
  onSettingsChange,
  onLogin,
  isKickout,
}) => {
  return (
    <div className="login-shell">
      <header className="login-topbar">
        <div className="login-brand">
          <span>上海交通大学教学信息服务网</span>
          <span className="brand-badge">抢课模拟器 · 娱乐二创版</span>
        </div>
        <div style={{ fontSize: 12, opacity: 0.9 }}>i.sjtu.mock / 2026-2027-2</div>
      </header>

      <main className="login-main">
        <div className="login-card">
          <section className="login-left">
            <div>
              <h1>SJTU 抢课模拟器</h1>
              <p className="login-subtitle">
                高仿「自主选课」与「选课社区」体验，还原海选抽签、20:45 土豆服务器炸服、教务处「带来不变」紧急通知、跨年夜抢选与 F12 整活现场。
              </p>
              <ul className="feature-list">
                <li>• 全网热梗阵容：孙笑川《基础日语》、张雪峰《长跑与考研规划》、马保国《混元形意太极拳》、罗翔、宋浩、雷军、华强、听泉鉴宝…</li>
                <li>• 内置迷你「SJTU 选课社区」：点击任意老师即可查看 5.0 评分与四维搞笑评价</li>
                <li>• 真实痛点复刻：超容标红、时间冲突校验、满额班下轮消失、kickout=1 踢下线、脚本哥风控冷却</li>
                <li>• 自由沙盒开关：随时调节卡顿强度与梗浓度</li>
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
                检测到你在另一个标签页（或手机浏览器）登录了教学信息服务网，当前会话已被踢下线！放心，已选课程已为你保留，点击下方按钮秒速重登。
              </div>
            )}

            <div>
              <h2 style={{ margin: '0 0 10px', fontSize: 16 }}>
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
                      <span>完整剧情模式</span>
                      <span style={{ fontSize: 11, color: '#a6192e' }}>推荐体验</span>
                    </div>
                    <div className="mode-desc">
                      海选抽签 → 放榜锁课 → 20:45 炸服名场面 → 教务处改两次海选 → 跨年夜 20:45 抢选后半阶段 → 战报结算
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
                      20:44:55 倒计时直接开闸！高并发卡顿 + AI 疯狂抢名额 + 随机退课捡漏，拼手速抢齐高分课表
                    </div>
                  </button>
                </div>
              )}
            </div>

            {!isKickout && (
              <div className="sandbox-panel">
                <div style={{ fontWeight: 700, fontSize: 12.5, color: '#333' }}>沙盒参数（局内也可随时调整）</div>
                <div className="slider-row">
                  <span>土豆服务器卡顿强度</span>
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
                  <span>整活与梗浓度</span>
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
            <div style={{ fontSize: 11.5, color: '#6b7682', textAlign: 'center' }}>
              无需输入任何真实密码，点击即进入模拟「自主选课」大厅
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
