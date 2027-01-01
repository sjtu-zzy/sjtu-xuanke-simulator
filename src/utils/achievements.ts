import { ChallengeGoalId, Course, EndingInfo, Enrollment, GameMode, GameStats, PlayerRole, Section } from '../types';
import { evaluateChallengeGoal, GoalEvaluation } from '../data/challenges';
import { countEarlyEightSlots } from './schedule';

export interface EndingCatalogEntry {
  id: string;
  title: string;
  badge: string;
  tone: EndingInfo['tone'];
  hint: string;
}

export interface TitleCatalogEntry {
  title: string;
  hint: string;
}

export const ALL_ENDINGS_CATALOG: EndingCatalogEntry[] = [
  {
    id: 'waf_arrest',
    title: '刑法第二百八十六条：教务处约谈',
    badge: '隐藏结局 · 红牌出局',
    tone: 'red',
    hint: '脚本身份下触发 WAF 403 锁定后，选择「接受教务处约谈」。',
  },
  {
    id: 'evidence_insufficient',
    title: '证据不足·安全下车',
    badge: '隐藏结局 · 极少数记录',
    tone: 'purple',
    hint: '在12/28 20:45炸服当晚奇迹抢入至少1门课程并完成选课（未被WAF约谈）。',
  },
  {
    id: 'mastermind',
    title: '幕后黑手 / 土豆终结者',
    badge: '隐藏结局 · 罪魁祸首',
    tone: 'purple',
    hint: '使用脚本工程师身份至少触发 1 次服务器熔断并完成结算。',
  },
  {
    id: 'goal_gpa_king',
    title: '大满贯：卷王保研流达成',
    badge: '挑战达成 · 金牌选手',
    tone: 'gold',
    hint: '选择「卷王保研流」目标并完成全部清单。',
  },
  {
    id: 'goal_sleep_lover',
    title: '大满贯：睡眠至上流达成',
    badge: '挑战达成 · 金牌选手',
    tone: 'gold',
    hint: '选择「睡眠至上流」目标并保持 0 节早八完成清单。',
  },
  {
    id: 'goal_speed_survivor',
    title: '大满贯：满课全勤王达成',
    badge: '挑战达成 · 金牌选手',
    tone: 'gold',
    hint: '选择「满课全勤王」目标并修满 ≥15 学分及各类课程。',
  },
  {
    id: 'lucky_newyear',
    title: '跨年天选欧皇',
    badge: '传说结局 · 欧皇附体',
    tone: 'gold',
    hint: '完整还原模式下选入 ≥4 门课程且社区均分 ≥4.40。',
  },
  {
    id: 'potato_survivor',
    title: '土豆服务器幸存者',
    badge: '纪念结局 · 心态王者',
    tone: 'blue',
    hint: '单局遭遇 ≥5 次炸服 / 回滚重击后仍然完成选课。',
  },
  {
    id: 'normal_done',
    title: '平安落地·选课毕',
    badge: '常规结局',
    tone: 'blue',
    hint: '未触发特殊结局时平稳完成本轮选课。',
  },
];

export const ALL_TITLES_CATALOG: TitleCatalogEntry[] = [
  { title: '429 终身会员', hint: '单局触发 ≥2 次手速过快 429 限流。' },
  { title: '早八战神', hint: '最终课表包含 ≥3 节早八课程。' },
  { title: '0 早八赢家', hint: '选入 ≥2 门课程且早八节数为 0。' },
  { title: '群聊捡漏王', hint: '成功抢到 ≥1 门来自交流群情报的课程。' },
  { title: '全雷课收集者', hint: '最终课表中包含 ≥2 门评分低于 3.0 的课程。' },
  { title: '双标签互踢大师', hint: '单局被自己或其他标签页踢下线 ≥2 次。' },
  { title: '脚本工程师', hint: '使用脚本工程师身份并发出至少 1 次模拟请求。' },
  { title: '检讨书作家', hint: '触发 WAF 锁号后选择写检讨解封继续选课。' },
  { title: '机房纵火犯', hint: '单局触发 ≥2 次服务器熔断。' },
  { title: '退选犹豫症', hint: '单局累计退选课程 ≥3 次。' },
  { title: '热点续命战士', hint: '遭遇校园网断连后成功切换手机 5G 热点续命。' },
  { title: '极少数成功记录', hint: '在12/28 20:45炸服期间成为极少数选课成功记录之一。' },
  { title: '热心建言人', hint: '通过交大邮箱致信教务处反馈28日晚异常抢选结果。' },
  { title: '祝一切顺利', hint: '收到并见证12/30 19:31教务处经典回复邮件「祝一切顺利！」。' },
  { title: '土豆迁移见证者', hint: '在12/31亲历「服务器正在迁移中」与全员 0/容量 禁选奇观。' },
  { title: 'JS-1 受害者', hint: '在12/31跨年抢选中遭遇神秘「JS-1」校验报错。' },
  { title: '503 课代表', hint: '遭遇 503 Service Temporarily Unavailable 报错。' },
  { title: '跨年蹲放课人', hint: '在12/31「集中放课」波次中成功抢到释放名额。' },
  { title: '水源吃瓜群众', hint: '前往水源社区围观热帖，完成点赞、扔土豆或回帖。' },
  { title: '佛系选课人', hint: '未触发任何其他玩梗称号时自动获得。' },
];

export interface EndingEvaluation {
  ending: EndingInfo;
  titles: string[];
  goalResult: GoalEvaluation;
}

export function evaluateEndingAndTitles(params: {
  mode: GameMode;
  role: PlayerRole;
  goalId: ChallengeGoalId;
  enrollments: Enrollment[];
  stats: GameStats;
  courses: Course[];
  acceptedWafInterview?: boolean;
}): EndingEvaluation {
  const { mode, role, goalId, enrollments, stats, courses, acceptedWafInterview } = params;
  const items: { course: Course; section: Section }[] = [];
  for (const e of enrollments) {
    const c = courses.find((x) => x.id === e.courseId);
    const s = c?.sections.find((sec) => sec.id === e.sectionId);
    if (c && s) items.push({ course: c, section: s });
  }

  const totalCredits = items.reduce((s, x) => s + x.course.credits, 0);
  const avgRating =
    items.length > 0
      ? items.reduce((s, x) => s + x.section.review.rating, 0) / items.length
      : 0;
  const early8 = countEarlyEightSlots(items);
  const meltdowns = stats.serverMeltdowns ?? 0;
  const caughtByWaf = Boolean(stats.caughtByWaf);
  const snipedFromChat = stats.snipedFromChat ?? 0;
  const scriptRequests = stats.scriptRequests ?? 0;
  const lowRatingCount = items.filter((x) => x.section.review.rating < 3.0).length;
  const goalResult = evaluateChallengeGoal(goalId, enrollments, courses);

  // Determine Primary Ending
  let ending: EndingInfo;
  if (acceptedWafInterview) {
    ending = {
      id: 'waf_arrest',
      title: '刑法第二百八十六条：教务处约谈',
      subtitle: '你因涉嫌高频脚本冲击土豆服务器，被网络信息中心连夜请去喝茶写三千字检讨。',
      badge: '隐藏结局 · 红牌出局',
      tone: 'red',
    };
  } else if ((stats.crashNightGrabs ?? 0) >= 1) {
    ending = {
      id: 'evidence_insufficient',
      title: '证据不足·安全下车',
      subtitle:
        role === 'scripter'
          ? '经核查，28日晚确有极少数选课成功记录。由于现有证据和技术手段尚不足以鉴别异常手段，你带着奇迹课表安全下车。祝一切顺利！'
          : '你在12/28 20:45炸服炼狱里硬生生挤进了极少数成功记录，面对全校质疑与排查溯源稳稳安全下车。祝一切顺利！',
      badge: '隐藏结局 · 极少数记录',
      tone: 'purple',
    };
  } else if (role === 'scripter' && meltdowns >= 1) {
    ending =
      mode === 'speedrun'
        ? {
            id: 'mastermind',
            title: '土豆终结者：你亲自打穿了 20:45 服务器',
            subtitle: `你在纯抢选模式下触发了 ${meltdowns} 次服务器熔断，全校同学都在怒骂“到底是哪个脚本狗干的”。`,
            badge: '隐藏结局 · 罪魁祸首',
            tone: 'purple',
          }
        : {
            id: 'mastermind',
            title: '幕后黑手：你亲自促成了两次海选',
            subtitle: `你亲手触发了 ${meltdowns} 次服务器熔断，全校同学在群里骂的“脚本狗”竟然就是你自己。`,
            badge: '隐藏结局 · 罪魁祸首',
            tone: 'purple',
          };
  } else if (goalId !== 'free' && goalResult.passed) {
    const goalNames: Record<ChallengeGoalId, string> = {
      free: '自由选课',
      gpa_king: '卷王保研流',
      sleep_lover: '睡眠至上流',
      speed_survivor: '满课全勤王',
    };
    ending = {
      id: `goal_${goalId}`,
      title: `大满贯：${goalNames[goalId]}达成`,
      subtitle: `顶着 ${stats.crashCount} 次炸服与无数 504，你依然精准完成了全部挑战清单。`,
      badge: '挑战达成 · 金牌选手',
      tone: 'gold',
    };
  } else if (mode === 'story' && items.length >= 4 && avgRating >= 4.4) {
    ending = {
      id: 'lucky_newyear',
      title: '跨年天选欧皇',
      subtitle: '在 12/31 跨年夜的枪林弹雨里全身而退，拿下一份神仙云集的梦中情表。',
      badge: '传说结局 · 欧皇附体',
      tone: 'gold',
    };
  } else if (stats.crashCount >= 5) {
    ending = {
      id: 'potato_survivor',
      title: '土豆服务器幸存者',
      subtitle: `累计挨了 ${stats.crashCount} 次炸服 / 回滚重击，仍然坚强地打印出了课表。`,
      badge: '纪念结局 · 心态王者',
      tone: 'blue',
    };
  } else {
    ending = {
      id: 'normal_done',
      title: '平安落地·选课毕',
      subtitle: `共选入 ${items.length} 门课程（${totalCredits.toFixed(1)} 学分），祝下学期顺利不挂科。`,
      badge: '常规结局',
      tone: 'blue',
    };
  }

  // Meme Titles / Badges
  const titles: string[] = [];
  if (stats.rateLimitCount >= 2) titles.push('429 终身会员');
  if (early8 >= 3) titles.push('早八战神');
  if (items.length >= 2 && early8 === 0) titles.push('0 早八赢家');
  if (snipedFromChat >= 1) titles.push('群聊捡漏王');
  if (lowRatingCount >= 2) titles.push('全雷课收集者');
  if (stats.kickoutCount >= 2) titles.push('双标签互踢大师');
  if (role === 'scripter' && scriptRequests > 0) titles.push('脚本工程师');
  if (caughtByWaf && !acceptedWafInterview) titles.push('检讨书作家');
  if (meltdowns >= 2) titles.push('机房纵火犯');
  if (stats.droppedCount >= 3) titles.push('退选犹豫症');
  if ((stats.wifiRecovered ?? 0) >= 1) titles.push('热点续命战士');
  if ((stats.crashNightGrabs ?? 0) >= 1) titles.push('极少数成功记录');
  if (stats.feedbackEmailSent) titles.push('热心建言人');
  if (stats.jwcReplyReceived) titles.push('祝一切顺利');
  if (stats.witnessedMigration) titles.push('土豆迁移见证者');
  if ((stats.js1Errors ?? 0) >= 1) titles.push('JS-1 受害者');
  if ((stats.err503Count ?? 0) >= 1) titles.push('503 课代表');
  if ((stats.batchDropSnipes ?? 0) >= 1) titles.push('跨年蹲放课人');
  if (stats.shuiyuanInteracted) titles.push('水源吃瓜群众');
  if (titles.length === 0) titles.push('佛系选课人');

  return { ending, titles, goalResult };
}
