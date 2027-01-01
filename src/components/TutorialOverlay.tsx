import React, { useEffect, useState } from 'react';
import { GameMode, MigrationStage, PlayerRole, RoundPhase } from '../types';

export interface TutorialStepDef {
  id: string;
  title: string;
  content: string;
  tip?: string;
  targetSelector?: string;
}

export interface PhaseGuideInfo {
  key: string;
  stageBadge: string;
  title: string;
  whatHappened: string;
  nextAction: string;
}

export interface PhaseGuideParams {
  mode: GameMode;
  role: PlayerRole;
  phase: RoundPhase;
  hasActiveSession: boolean;
  crashSeconds: number;
  crashNoticePublished: boolean;
  adjustNoticePublished: boolean;
  jwcReplyDelivered: boolean;
  migrationStage: MigrationStage;
  nyDegradedEntered: boolean;
}

export function getTutorialSteps(role: PlayerRole, mode: GameMode): TutorialStepDef[] {
  if (mode === 'speedrun') {
    return [
      {
        id: 'sr_welcome',
        title: '1 / 3 · 90 秒极限抢选规则',
        content:
          '本模式跳过剧情直接开抢！你只有 90 秒在真实卡顿和机器人抢课压力下把目标课程抢到手，热门课一旦满员就会立刻灰掉。',
        tip: '目标课和避雷建议可先记进底部「记事本」，或直接看「SJTU选课社区」。',
      },
      {
        id: 'sr_select',
        title: '2 / 3 · 快速选课与查课表',
        content:
          '点上方「主修 / 体育 / 通识」切类，展开绿色课程条后选不冲突的教学班并点「选课」；点「已选/容量」表头可按拥挤度排序。',
        tip: '点页面最右侧蓝色竖条「选课信息」可查看已选学分与课表预览。',
        targetSelector: '.zf-course-panel, .zf-tabs',
      },
      {
        id: 'sr_tools',
        title: '3 / 3 · 提速小工具与防坑提醒',
        content:
          role === 'scripter'
            ? '底部任务栏可打开「grab_course.py」本地沙盒脚本辅助多线程抢选（注意控制并发避免 429 限流或 WAF 拦截），同时留意「选课交流群」的放课播报。'
            : '底部任务栏「选课交流群」会实时提示退课与扩招名额，「记事本」可查目标进度和预排课表。',
        tip: '别乱点浏览器顶部「+」新开选课标签，会触发 kickout=1 被踢回登录页！',
        targetSelector: '.taskbar-left',
      },
    ];
  }

  return [
    {
      id: 'welcome',
      title: '1 / 6 · 30 秒看懂玩法全流程',
      content:
        '完整还原模式共有 5 幕：12/16 海选抽签（先投志愿，超额随机筛人）→ 12/28 20:45 炸服求生 → 12/29–30 补海选与邮箱反馈 → 12/31 迁移、0/55 禁选与跨年抢选 → 课表结算与多结局图鉴。',
      tip: '即使没亲历过也没关系：左下角阶段卡会随时告诉你「发生了什么」和「下一步点哪里」。',
    },
    {
      id: 'tabs',
      title: '2 / 6 · 顶部 4 个浏览器标签页',
      content:
        '「自主选课」是纯净教务界面（不含评分）；「SJTU选课社区」查红黑榜与评教；「海上浇透大学教务处」看官方暂停/调整公告；「水源社区」是实时吃瓜楼，出现圆点代表有未读新楼层。',
      tip: '点「+」新开第二个选课标签会触发 kickout=1 互踢下线（真实还原！）。',
      targetSelector: '.chrome-tabstrip',
    },
    {
      id: 'select',
      title: '3 / 6 · 怎么选课与查看已选课表？',
      content:
        '切到「自主选课」后点绿色课程条展开教学班，避开时间冲突点右侧「选课」。点蓝色教学班号看详情，点「已选/容量」表头可排序。',
      tip: '点击页面最右侧蓝色竖条「选课信息」可打开已选列表、学分统计与黑白打印课表。',
      targetSelector: '.zf-course-panel, .zf-tabs',
    },
    {
      id: 'apps',
      title: '4 / 6 · 底部任务栏桌面工具（核心玩法）',
      content:
        role === 'scripter'
          ? '「选课交流群」播报放课情报，「记事本」管理志愿与预排小课表，「交大邮箱」可在补海选阶段给教务处发反馈触发隐藏回信；「grab_course.py」是本地沙盒脚本终端，可调线程和代理池抢课（纯前端模拟，无真实请求）。'
          : '「选课交流群」播报退课与扩招情报，「记事本」管理志愿清单与预排小课表，「交大邮箱」可在补海选阶段给教务处发建议邮件并触发官方回信彩蛋！',
      tip: '点击右下角「指南」按钮可随时重新打开本教程或恢复阶段提示卡。',
      targetSelector: '.taskbar-left',
    },
    {
      id: 'advance',
      title: '5 / 6 · 怎么推进时间与分辨「真故障」',
      content:
        '点底部任务栏红色按钮即可推进到下一阶段/抽签结算。遇到白屏、502/503、JS-1 弹窗、灰掉或全部显示 0/55 红色「禁选」，都是故意还原的真实剧情事件，不是网页坏了！',
      tip: '拿不准时看左下角动态阶段卡，它会同步更新当前幕数的操作指引。',
      targetSelector: '#tour-advance',
    },
    {
      id: 'extras',
      title: '6 / 6 · 隐藏彩蛋与实用小技巧',
      content:
        '按 F12 或点地址栏右侧 </> 可打开 Elements / Console / Network 调试面板（支持查看真实模拟请求、整活改教务处标题）。右下角铃铛🔔可回看通知，喇叭🔊可静音，刷新网页后可从开始页恢复本地存档。',
      targetSelector: '.chrome-devtools-btn',
    },
  ];
}

// Keep backward-compatible export for any callers expecting TUTORIAL_STEPS
export const TUTORIAL_STEPS: TutorialStepDef[] = getTutorialSteps('manual', 'story');

export function getPhaseGuide(params: PhaseGuideParams): PhaseGuideInfo | null {
  const {
    mode,
    role,
    phase,
    hasActiveSession,
    crashSeconds,
    crashNoticePublished,
    adjustNoticePublished,
    jwcReplyDelivered,
    migrationStage,
    nyDegradedEntered,
  } = params;

  if (phase === 'start' || phase === 'result') {
    return null;
  }

  // Show non-blocking login guidance whenever login page is active
  if (!hasActiveSession && !(phase === 'story_migration_eve' && migrationStage === 'migrating')) {
    return {
      key: 'login',
      stageBadge: '登录',
      title: '先输入验证码进入选课系统',
      whatHappened:
        '这是仿 jAccount 的模拟登录页，姓名和学号已自动填好（纯前端本地演示，不会联网）。',
      nextAction:
        '输入右侧图片上的 4 位验证码（不区分大小写）并点「登录」；若途中遇到校园网断连，可切换 5G 手机热点恢复。',
    };
  }

  if (mode === 'speedrun') {
    if (phase === 'speedrun_countdown') {
      return {
        key: 'sr_countdown',
        stageBadge: '极限 · 准备',
        title: '马上开抢，先瞄准目标课',
        whatHappened: '90 秒倒计时即将启动，开闸后热门教学班会被机器人和手速党迅速抢空。',
        nextAction:
          '提前点开顶部课程分类或打开「记事本」确认志愿顺序，倒计时归零立刻点击「选课」。',
      };
    }
    return {
      key: 'sr_live',
      stageBadge: '极限 · 抢选中',
      title: '90 秒手速抢选进行中！',
      whatHappened: '系统当前处于高并发抢课状态，余量会实时跳动，满员教学班会变灰。',
      nextAction:
        role === 'scripter'
          ? '可点击「选课」手抢，或打开任务栏「grab_course.py」沙盒脚本多线程辅助（留意 429 与 WAF 风险）；也可随时点红色按钮提前结束结算。'
          : '盯紧「选课交流群」放课提醒并优先抢热门课，选课差不多后点任务栏红色按钮结束并生成课表。',
    };
  }

  switch (phase) {
    case 'story_haixuan':
      return {
        key: 'story_haixuan',
        stageBadge: '12/16 · 海选',
        title: '第 1 轮：海选投志愿（不拼手速）',
        whatHappened:
          '这一阶段所有人同时投志愿，结束时统一抽签。只要人数超过容量就会随机筛掉多余的人。',
        nextAction:
          '先去「SJTU选课社区」看评分避雷，再回「自主选课」展开绿色课程条挑课。选好后点任务栏红色按钮推进抽签结算。',
      };

    case 'story_2045_crash':
      if (crashSeconds < 5) {
        return {
          key: 'crash_countdown',
          stageBadge: '12/28 · 倒计时',
          title: '距离 20:45 抢选仅剩几秒',
          whatHappened: '全校数千人正挤在登录和选课页等待 20:45 准点放闸。',
          nextAction: '先展开想抢的课程做好准备，20:45 一到立刻体验真实炸服盛况！',
        };
      }
      if (!crashNoticePublished) {
        return {
          key: 'crash_live',
          stageBadge: '12/28 · 炸服求生',
          title: '全站炸服了（不是你的电脑坏了）',
          whatHappened:
            '12/28 20:45 真实复刻：系统被挤到 502/504/白屏/转圈，但极少数请求仍能侥幸成功。',
          nextAction:
            '坚持重试「选课」试试能否成为极少数幸运儿；同时点顶部「水源社区」看实时吃瓜楼、留意「选课交流群」，等教务处发紧急暂停通知。',
        };
      }
      return {
        key: 'crash_paused',
        stageBadge: '12/28 · 已暂停',
        title: '教务处已宣布暂停本轮抢选',
        whatHappened: '21:14 教务处发布紧急通知暂停抢选，「水源社区」也同步更新了最新后续讨论。',
        nextAction:
          '可以点开「海上浇透大学教务处」与「水源社区」看完动态，再点任务栏红色按钮推进到 12/29。',
      };

    case 'story_repair_window':
      if (!adjustNoticePublished) {
        return {
          key: 'repair_wait',
          stageBadge: '12/29 · 检修期',
          title: '主修板块暂时消失（维护排查中）',
          whatHappened: '昨晚炸服后教务处正在检修与回滚排查，当前主修课暂不可选。',
          nextAction:
            '趁空打开「记事本」整理志愿或去「SJTU选课社区」补看课程评价，留意「教务处」标签页上的未读通知。',
        };
      }
      return {
        key: 'repair_ready',
        stageBadge: '12/29 · 公告已出',
        title: '调整方案公告已发布',
        whatHappened: '教务处公布了补偿性的两轮「重新海选」及 12/31 跨年抢选新日程。',
        nextAction:
          '切到「海上浇透大学教务处」查看调整公告，然后点任务栏红色按钮进入 12/29 第 1 次补海选。',
      };

    case 'story_re_haixuan_1':
      return {
        key: 're_haixuan_1',
        stageBadge: '12/29 · 补海选①',
        title: '第 1 次重新海选（抽签制）',
        whatHappened:
          '超额教学班抽签满员后，下一轮将不再开放。请重点关注仍有名额或必须拿下的核心课。',
        nextAction:
          '补投未选上的课程，并查看「选课交流群」里的拥挤情报；完成后点任务栏红色按钮结算本轮抽签。',
      };

    case 'story_re_haixuan_2':
      if (!jwcReplyDelivered) {
        return {
          key: 're_haixuan_2_mail',
          stageBadge: '12/30 · 补海选②',
          title: '最后一次海选 + 隐藏邮箱剧情',
          whatHappened:
            '这是跨年抢选前最后一次抽签。满员班级不会再复活，此时也是向教务处反馈 12/28 炸服的窗口。',
          nextAction:
            '投完海选志愿后，点任务栏「📧 交大邮箱」写一封建议邮件给教务处（可解锁 12/30 19:31 官方回信与专属称号！），再点红色按钮推进。',
        };
      }
      return {
        key: 're_haixuan_2_replied',
        stageBadge: '12/30 · 收到回信',
        title: '「祝一切顺利！」官方回信已送达',
        whatHappened:
          '教务处在 19:31 回复了你的邮件：确认 28 日晚有极少数成功记录，但暂不具备违纪认定条件。',
        nextAction:
          '打开任务栏「📧 交大邮箱」查看完整回信内容，核对志愿后点红色按钮进入 12/31 服务器迁移前夜。',
      };

    case 'story_migration_eve':
      if (migrationStage === 'migrating') {
        return {
          key: 'migration_wait',
          stageBadge: '12/31 · 迁移中',
          title: '服务器正在迁移中（16:20 名场面）',
          whatHappened:
            '跨年抢选前夕系统正在迁移数据，页面显示 51 秒自动重载；连续点击刷新会触发真实 HTTP 503。',
          nextAction:
            '想刷彩蛋可以点几次「立即刷新」体验 503，也可切到「水源社区」看新楼层；准备好后点任务栏红色按钮跳到 19:30。',
        };
      }
      return {
        key: 'migration_post_zero',
        stageBadge: '12/31 · 全员 0/55',
        title: '名场面：全课变成 0/容量 + 禁选',
        whatHappened:
          '迁移刚恢复时已选人数异常显示为 0/55，且所有未选班都标为加粗红字「禁选」——不是你被封号了！',
        nextAction:
          '展开几门课围观一下这个离谱画面（自己已选的仍是蓝字「已选」），逛逛「水源社区」，再点任务栏红色按钮进入 20:45 跨年抢选。',
      };

    case 'story_final_grab':
      if (!nyDegradedEntered) {
        return {
          key: 'final_degraded',
          stageBadge: '12/31 · 精简入口',
          title: '20:45 决战：三按钮精简首页',
          whatHappened:
            '为扛住跨年夜流量，入口被降级为只剩 3 个大圆形按钮，点击时会随机报 JS-1 或 HTTP 503。',
          nextAction:
            '点击圆形入口按钮挤进自主选课（遇到报错多点几次即可进入，还能顺手拿称号！），也可看「水源社区」战况。',
        };
      }
      return {
        key: 'final_live',
        stageBadge: '12/31 · 跨年抢选',
        title: '真·手速决战（蹲守集中放课）',
        whatHappened:
          '这一轮先到先得！途中可能出现「已选学分突然归零」吓人 bug，也会有「集中放课」波放出退课名额。',
        nextAction:
          role === 'scripter'
            ? '盯紧「选课交流群」和「已选/容量」余量，也可用「grab_course.py」沙盒脚本辅助蹲点（小心 429 与 WAF）。差不多后点红色按钮生成课表！'
            : '盯紧「选课交流群」放课提醒，看到空位果断点击「选课」。选得差不多后点任务栏红色按钮结束并生成课表与结局图鉴！',
      };

    default:
      return null;
  }
}

interface TutorialOverlayProps {
  step: number | null;
  mode: GameMode;
  role: PlayerRole;
  phase: RoundPhase;
  hasActiveSession: boolean;
  crashSeconds: number;
  crashNoticePublished: boolean;
  adjustNoticePublished: boolean;
  jwcReplyDelivered: boolean;
  migrationStage: MigrationStage;
  nyDegradedEntered: boolean;
  showPhaseGuide: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onDismissPhaseGuide: () => void;
  onReopenWalkthrough: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  step,
  mode,
  role,
  phase,
  hasActiveSession,
  crashSeconds,
  crashNoticePublished,
  adjustNoticePublished,
  jwcReplyDelivered,
  migrationStage,
  nyDegradedEntered,
  showPhaseGuide,
  onPrev,
  onNext,
  onClose,
  onDismissPhaseGuide,
  onReopenWalkthrough,
}) => {
  const steps = getTutorialSteps(role, mode);
  const currentItem = step !== null ? steps[step] : null;
  const isWalkthroughOpen = Boolean(step !== null && hasActiveSession && currentItem);

  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [guideCollapsed, setGuideCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= 768;
  });

  const phaseGuide = getPhaseGuide({
    mode,
    role,
    phase,
    hasActiveSession,
    crashSeconds,
    crashNoticePublished,
    adjustNoticePublished,
    jwcReplyDelivered,
    migrationStage,
    nyDegradedEntered,
  });

  const guideKey = phaseGuide?.key ?? '';
  useEffect(() => {
    if (!guideKey) return;
    if (typeof window !== 'undefined' && window.innerWidth > 768) {
      setGuideCollapsed(false);
    }
  }, [guideKey]);

  const targetSelector = isWalkthroughOpen ? currentItem?.targetSelector : undefined;

  useEffect(() => {
    if (!targetSelector || typeof document === 'undefined' || typeof window === 'undefined') {
      setSpotlightRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(targetSelector);
      if (!el) {
        setSpotlightRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        setSpotlightRect(null);
        return;
      }
      const pad = 4;
      const top = Math.max(0, r.top - pad);
      const left = Math.max(0, r.left - pad);
      const right = Math.min(window.innerWidth, r.right + pad);
      const bottom = Math.min(window.innerHeight, r.bottom + pad);
      const width = right - left;
      const height = bottom - top;
      if (width <= 0 || height <= 0) {
        setSpotlightRect(null);
        return;
      }
      setSpotlightRect({ top, left, width, height });
    };

    measure();
    const raf = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [targetSelector, step, phase, hasActiveSession]);

  return (
    <>
      {isWalkthroughOpen && spotlightRect && (
        <div
          className="tour-spotlight-ring"
          aria-hidden="true"
          style={{
            top: spotlightRect.top,
            left: spotlightRect.left,
            width: spotlightRect.width,
            height: spotlightRect.height,
          }}
        />
      )}

      {isWalkthroughOpen && currentItem && step !== null && (
        <div className="tutorial-toast" role="dialog" aria-label="新手操作引导">
          <div className="tutorial-toast-hdr">
            <span className="tutorial-step-badge">{currentItem.title}</span>
            <button type="button" className="tutorial-skip" onClick={onClose}>
              跳过
            </button>
          </div>
          <div className="tutorial-toast-body">
            <div>{currentItem.content}</div>
            {currentItem.tip && <div className="tutorial-toast-tip">💡 {currentItem.tip}</div>}
          </div>
          <div className="tutorial-progress-dots" aria-hidden="true">
            {steps.map((s, idx) => (
              <span
                key={s.id}
                className={`tutorial-dot ${idx === step ? 'active' : idx < step ? 'done' : ''}`}
              />
            ))}
          </div>
          <div className="tutorial-toast-ftr">
            {step > 0 ? (
              <button type="button" className="btn-zf-reset" onClick={onPrev}>
                上一步
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="btn-zf-query" onClick={onNext}>
              {step === steps.length - 1 ? '完成' : '下一步'}
            </button>
          </div>
        </div>
      )}

      {!isWalkthroughOpen && showPhaseGuide && phaseGuide && (
        <div className="phase-guide-wrap" role="complementary" aria-label="当前阶段指引">
          {guideCollapsed ? (
            <button
              type="button"
              className="phase-guide-pill"
              onClick={() => setGuideCollapsed(false)}
              title="展开当前阶段指引"
            >
              <span aria-hidden="true">🧭</span>
              <span className="phase-guide-pill-badge">{phaseGuide.stageBadge}</span>
              <span>点我看指引</span>
            </button>
          ) : (
            <div className="phase-guide-card">
              <div className="phase-guide-hdr">
                <div className="phase-guide-hdr-left">
                  <span className="phase-guide-badge">{phaseGuide.stageBadge}</span>
                  <strong className="phase-guide-title">{phaseGuide.title}</strong>
                </div>
                <div className="phase-guide-hdr-actions">
                  <button
                    type="button"
                    className="phase-guide-icon-btn"
                    onClick={() => setGuideCollapsed(true)}
                  >
                    收起
                  </button>
                  <button
                    type="button"
                    className="phase-guide-icon-btn"
                    onClick={onDismissPhaseGuide}
                  >
                    关闭
                  </button>
                </div>
              </div>
              <div className="phase-guide-body">
                <div className="phase-guide-row">
                  <span className="phase-guide-label">发生了什么</span>
                  <p>{phaseGuide.whatHappened}</p>
                </div>
                <div className="phase-guide-next">
                  <span className="phase-guide-next-label">👉 下一步</span>
                  <p>{phaseGuide.nextAction}</p>
                </div>
              </div>
              <div className="phase-guide-ftr">
                {hasActiveSession ? (
                  <button
                    type="button"
                    className="phase-guide-link"
                    onClick={onReopenWalkthrough}
                  >
                    重看基础操作教程
                  </button>
                ) : (
                  <span className="phase-guide-muted">登录后自动解锁操作向导</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
