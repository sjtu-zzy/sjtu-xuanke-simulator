import React from 'react';
import { RoundPhase } from '../types';

export interface TutorialStep {
  title: string;
  content: string;
  targetSelector?: string;
}

export const ACT1_TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: '第 1 步 / 5：分类标签与正方多行筛选',
    content:
      '这里还原了正方教务的标签页与多行筛选框：你可以在「主修课程」「板块课(体育（4）)」「通识课」之间切换，并按关键字、上课星期、有无余量、授课语言快速检索。',
    targetSelector: '#tour-tabs',
  },
  {
    title: '第 2 步 / 5：查「SJTU 选课社区」评价',
    content:
      '选课前先避雷！点击任意蓝色的「教师姓名」或下方的「评分标签」，即可弹出迷你选课社区查看 5.0 评分、四维总结与同学搞笑短评。',
    targetSelector: '#tour-courses',
  },
  {
    title: '第 3 步 / 5：看懂「已选 / 容量」与中签率',
    content:
      '海选阶段不限人数，热门神课会超容标红并估算实时中签率（容量 ÷ 已选）。落选风险高的课，后面还有 12/29、12/30 两次海选可以兜底！',
    targetSelector: '#tour-courses',
  },
  {
    title: '第 4 步 / 5：右侧「选课信息」抽屉',
    content:
      '所有选上的课程都会出现在右侧浮动抽屉里，点击「展开课表」可以随时核对时间冲突与总学分。',
    targetSelector: '#tour-drawer',
  },
  {
    title: '第 5 步 / 5：推进 8 幕剧情',
    content:
      '选完心仪的 6 门主修 + 1 门体育 + 1 门通识（或任意组合）后，点击右上角「结束海选并放榜」即可严格按真实事件时间线推进！随时可点顶栏「新手教程」重看。',
    targetSelector: '#tour-cta',
  },
];

const ACT_BRIEFS: Partial<Record<RoundPhase, { title: string; body: string }>> = {
  story_2045_crash: {
    title: '第 3 幕 · 12月28日 20:45 抢选前夜',
    body: '当前刚来到 20:44:55，系统提示「不属于选课阶段」。等倒计时到 20:45:00 后试着点「刷新页面」或「选课」，体验原汁原味的服务器炸服！',
  },
  story_repair_window: {
    title: '第 4 幕 · 12月29日 15:50 系统修复窗口期',
    body: '教务处正在紧急修复，「主修课程」标签页暂时消失，所有按钮置灰不可点击——但你可以只读侦察体育和通识的真实剩余容量，然后查看 16:10 选课调整通知。',
  },
  story_re_haixuan_1: {
    title: '第 5 幕 · 12月29日 18:00 第一次海选（临时调整）',
    body: '「主修课程」已恢复！上轮满额班已自动隐藏，已中签课程不可退选。建议先赌还有余量的好班，因为还有第二次海选兜底！',
  },
  story_re_haixuan_2: {
    title: '第 6 幕 · 12月30日 18:00 第二次海选（最后兜底）',
    body: '又一批满额班消失了！这是最后一轮抽签机会，稳妥锁死正常保底班，避免落进 1.2–1.5 分地狱班。',
  },
  story_final_grab: {
    title: '第 7 幕 · 12月31日 20:45 跨年夜抢选后半阶段',
    body: '已解锁退改选，先到先得！AI 同学也在实时抢课并偶尔退课放出名额。注意不要 3 秒内狂点超过 5 次，会被 Potato WAF 判为脚本哥！',
  },
};

interface TutorialOverlayProps {
  stepIndex: number | null;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  stepIndex,
  onNext,
  onPrev,
  onSkip,
}) => {
  if (stepIndex === null) return null;
  const step = ACT1_TUTORIAL_STEPS[stepIndex];
  if (!step) return null;

  return (
    <div className="tour-floating-card">
      <div className="tour-hdr">
        <span>❓ 新手引导</span>
        <button type="button" className="tour-skip" onClick={onSkip}>
          跳过教程
        </button>
      </div>
      <div className="tour-title">{step.title}</div>
      <div className="tour-body">{step.content}</div>
      <div className="tour-ftr">
        <span style={{ fontSize: 11.5, color: '#6b7682' }}>
          {stepIndex + 1} / {ACT1_TUTORIAL_STEPS.length}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          {stepIndex > 0 && (
            <button type="button" className="btn-ghost" style={{ padding: '4px 10px', fontSize: 12 }} onClick={onPrev}>
              上一步
            </button>
          )}
          <button type="button" className="btn-primary" style={{ padding: '4px 12px', fontSize: 12 }} onClick={onNext}>
            {stepIndex + 1 === ACT1_TUTORIAL_STEPS.length ? '开始选课！' : '下一步 →'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ActBriefBanner: React.FC<{ phase: RoundPhase; onDismiss: () => void }> = ({
  phase,
  onDismiss,
}) => {
  const brief = ACT_BRIEFS[phase];
  if (!brief) return null;
  return (
    <div className="act-brief-bar">
      <div>
        <strong>📖 {brief.title}：</strong>
        <span>{brief.body}</span>
      </div>
      <button type="button" className="hdr-btn" style={{ color: '#1b4f72', borderColor: '#b6d4ec', background: '#fff' }} onClick={onDismiss}>
        知道了
      </button>
    </div>
  );
};
