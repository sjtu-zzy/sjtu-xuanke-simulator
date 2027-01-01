import { Course, MigrationStage, RoundPhase, ShuiyuanPost } from '../types';

export const SHUIYUAN_PRE_TOPIC_META = {
  id: 545801,
  title: '2026-2027春海选许愿与讨论楼',
  category: '水源广场 / 谈笑风生',
  tag: '选课',
  url: 'https://shuiyuan.sjtu.edu.cn/t/topic/545801',
};

export const SHUIYUAN_TOPIC_META = {
  id: 546325,
  title: '抢课依旧卡住',
  category: '水源广场 / 谈笑风生',
  tag: '选课',
  url: 'https://shuiyuan.sjtu.edu.cn/t/topic/546325',
};

export const SHUIYUAN_POSTS: ShuiyuanPost[] = [
  // Stage 0: 12/16 海选 & 12/28 20:44:55..59 开闸前（#545801 独立预热楼）
  {
    id: 'sy-pre-1',
    floor: 1,
    author: '闵行薯片观测员',
    avatarText: '薯',
    avatarColor: '#0284c7',
    badge: '楼主',
    timeText: '2026年12月16日 13:02',
    content: '春季海选开始了，先开个许愿楼。祈祷今年海选抽签给点力，也祝土豆服务器 12 月 28 日晚顶住压力别卡住。',
    baseLikes: 86,
    basePotatoes: 42,
    unlockStage: 0,
    isHot: true,
  },
  {
    id: 'sy-pre-14',
    floor: 14,
    author: '东中院晚睡选手',
    avatarText: '东',
    avatarColor: '#16a34a',
    timeText: '2026年12月16日 13:15',
    content: '海选嘛，主打一个重在参与。先插个眼，坐等 12 月 28 日 20:45 抢选开闸看看情况。',
    baseLikes: 34,
    basePotatoes: 12,
    unlockStage: 0,
  },

  // Stage 1: 12/28 20:45:00+ (crashSeconds >= 5, #546325 抢课依旧卡住 开楼!)
  {
    id: 'sy-1',
    floor: 1,
    author: '闵行薯片观测员',
    avatarText: '薯',
    avatarColor: '#0284c7',
    badge: '楼主',
    timeText: '2026年12月28日 20:45',
    content: '哦对了，交 8 分钱土豆服务器准时上岗，刚到 20:45 抢课依旧卡住。',
    baseLikes: 112,
    basePotatoes: 56,
    unlockStage: 1,
    isHot: true,
  },
  {
    id: 'sy-12',
    floor: 12,
    author: '三端并发体验官',
    avatarText: '三',
    avatarColor: '#dc2626',
    timeText: '2026年12月28日 20:45',
    content: '三台设备全部白屏，前端都滚木了。左边 iPad 转圈，右边笔记本 502，手机还弹「请勿频繁更换标签页」。',
    baseLikes: 124,
    basePotatoes: 68,
    unlockStage: 1,
    isHot: true,
  },

  // Stage 2: 12/28 20:45:25+ (crashSeconds >= 30, 暂停通知发布前; speedrun_live 最高阶段)
  {
    id: 'sy-128',
    floor: 128,
    author: '超时登录受灾户',
    avatarText: '超',
    avatarColor: '#ea580c',
    timeText: '2026年12月28日 20:45',
    content: '进不去根本进不去，登录状态卡超时，好不容易刷出推荐课表直接弹出退出登录。',
    baseLikes: 159,
    basePotatoes: 81,
    unlockStage: 2,
  },
  {
    id: 'sy-321',
    floor: 321,
    author: '月球返航记者',
    avatarText: '月',
    avatarColor: '#7c3aed',
    badge: '神评',
    timeText: '2026年12月28日 20:45',
    content: '阿姆斯特朗登月返回地球后，记者问他：“你觉得这世上还有哪里是人类登不上去的？”他望向东方，沉默良久，轻声说：“i.sjtu.edu.cn。”',
    baseLikes: 612,
    basePotatoes: 143,
    unlockStage: 2,
    isHot: true,
  },
  {
    id: 'sy-355',
    floor: 355,
    author: '零学分惊魂玩家',
    avatarText: '零',
    avatarColor: '#0d9488',
    timeText: '2026年12月28日 20:45',
    content: '界面卡半天，已选学分还突然闪成 0.0，心态崩了。',
    baseLikes: 207,
    basePotatoes: 95,
    unlockStage: 2,
  },

  // Stage 3: 12/28 21:14 (crashNoticePublished === true, 教务处发布紧急暂停通知)
  {
    id: 'sy-497',
    floor: 497,
    author: '白屏通知阅读者',
    avatarText: '通',
    avatarColor: '#2563eb',
    timeText: '2026年12月28日 21:14',
    content: '教务处发紧急暂停通知了！但连通知网页都白屏滚木了，到底是我网炸了还是教务处官网也坐同一台土豆？',
    baseLikes: 288,
    basePotatoes: 112,
    unlockStage: 3,
    isHot: true,
  },
  {
    id: 'sy-512',
    floor: 512,
    author: '文字校对小助手',
    avatarText: '校',
    avatarColor: '#d97706',
    badge: '神评',
    timeText: '2026年12月28日 21:14',
    quote: {
      author: '白屏通知阅读者',
      text: '教务处发紧急暂停通知了！但连通知网页都白屏滚木了',
    },
    content: '『给大家带来不变』真没打错字，体验一如既往地不变，从去年到现在稳定如山。',
    baseLikes: 534,
    basePotatoes: 97,
    unlockStage: 3,
    isHot: true,
  },
  {
    id: 'sy-723',
    floor: 723,
    author: '领域展开记录仪',
    avatarText: '领',
    avatarColor: '#9333ea',
    timeText: '2026年12月28日 21:14',
    content: '20:45 领域展开·无量空处脚本 vs 拒绝 502 誓死白屏的土豆服务器，终局之战以全校共同早睡收场。',
    baseLikes: 421,
    basePotatoes: 136,
    unlockStage: 3,
    isHot: true,
  },

  // Stage 4: 12/29 15:50 (story_repair_window 调整通知前)
  {
    id: 'sy-915',
    floor: 915,
    author: '宿舍对比观察家',
    avatarText: '灰',
    avatarColor: '#0891b2',
    timeText: '2026年12月29日 15:48',
    content: '灰度测试实锤：舍友已经搜到课了，我这边主修课全消失且按钮全灰，同一根网线活在两个平行宇宙。',
    baseLikes: 263,
    basePotatoes: 74,
    unlockStage: 4,
  },

  // Stage 5: 12/29 16:10 (story_repair_window 调整通知后)
  {
    id: 'sy-960',
    floor: 960,
    author: '教务通知搬运工',
    avatarText: '调',
    avatarColor: '#0284c7',
    timeText: '2026年12月29日 16:08',
    content: '教务处调整通知刚发：改成两次海选加一次跨年抢选，而且已满额的教学班不再开放、已选上的课两次海选期间不能退！',
    baseLikes: 344,
    basePotatoes: 65,
    unlockStage: 5,
    isHot: true,
  },

  // Stage 6: 12/29 18:18 (story_re_haixuan_1 第一次海选)
  {
    id: 'sy-992',
    floor: 992,
    author: '金课抽奖策划组',
    avatarText: '奖',
    avatarColor: '#be185d',
    badge: '神评',
    timeText: '2026年12月29日 18:14',
    content: '宣布跨年“金课大抽奖”奖池：一等奖《电路理论》、二等奖《嵌入式系统》、参与奖全校高难硬课，中奖率取决于土豆散热风扇。',
    baseLikes: 478,
    basePotatoes: 88,
    unlockStage: 6,
    isHot: true,
  },

  // Stage 7: 12/30 18:12 (story_re_haixuan_2 第二次海选, 教务处回信前)
  {
    id: 'sy-1080',
    floor: 1080,
    author: '保底课表守门员',
    avatarText: '保',
    avatarColor: '#0d9488',
    timeText: '2026年12月30日 18:06',
    content: '第二次海选开了，上轮超员筛选满额的班果然全没了，只剩还没满的保底班，兄弟们抓紧最后一次海选机会！',
    baseLikes: 296,
    basePotatoes: 53,
    unlockStage: 7,
  },

  // Stage 8: 12/30 19:31 (story_re_haixuan_2 教务处回信后)
  {
    id: 'sy-1120',
    floor: 1120,
    author: '邮箱截屏传递员',
    avatarText: '信',
    avatarColor: '#4f46e5',
    timeText: '2026年12月30日 19:31',
    content: '28日晚确有极少数成功记录，教务处刚回邮件：『由于现有证据和技术手段尚不足以鉴别……暂不具备认定并处理的充分条件……祝一切顺利！』',
    baseLikes: 589,
    basePotatoes: 164,
    unlockStage: 8,
    isHot: true,
  },

  // Stage 9: 12/31 16:20 (story_migration_eve migrating)
  {
    id: 'sy-1310',
    floor: 1310,
    author: '机房热心搬砖工',
    avatarText: '迁',
    avatarColor: '#ca8a04',
    timeText: '2026年12月31日 16:15',
    content: '下午四点多登录显示「服务器正在迁移中」，这是从 potato 服务器迁到 tomato 服务器了？跨年前四小时生产环境搬家真有你的。',
    baseLikes: 315,
    basePotatoes: 109,
    unlockStage: 9,
  },

  // Stage 10: 12/31 19:30 (story_migration_eve post_zero)
  {
    id: 'sy-1335',
    floor: 1335,
    author: '503 课代表',
    avatarText: '5',
    avatarColor: '#dc2626',
    badge: '神评',
    timeText: '2026年12月31日 19:22',
    content: '顺便推荐 503 这门课，老师叫 Service Temporarily Unavailable，人特别好，就是在 12 月 32 号可能会点名。',
    baseLikes: 742,
    basePotatoes: 118,
    unlockStage: 10,
    isHot: true,
  },
  {
    id: 'sy-1360',
    floor: 1360,
    author: '红字禁选鉴赏家',
    avatarText: '禁',
    avatarColor: '#b91c1c',
    timeText: '2026年12月31日 19:29',
    content: '七点半能进了，结果所有课全是 0/55 加一排红字「禁选」，我已选的课旁边都写 0/55 蓝字已选！这是前端又在演我？',
    baseLikes: 398,
    basePotatoes: 127,
    unlockStage: 10,
    isHot: true,
  },

  // Stage 11: 12/31 20:45 (story_final_grab 开闸瞬间)
  {
    id: 'sy-1394',
    floor: 1394,
    author: '跨年坚守打卡君',
    avatarText: '跨',
    avatarColor: '#15803d',
    badge: '已解决',
    timeText: '2026年12月31日 20:45',
    content: '20:45 二周目准时卡住：我选你的……算了又 503 了。本帖标题《抢课依旧卡住》正式达成跨年成就。',
    baseLikes: 823,
    basePotatoes: 205,
    unlockStage: 11,
    isHot: true,
    isSolved: true,
  },
  {
    id: 'sy-1440',
    floor: 1440,
    author: '极简美学研究员',
    avatarText: '简',
    avatarColor: '#0284c7',
    timeText: '2026年12月31日 20:45',
    content: '教学信息服务网紧急降级成白底三个圆按钮：个人课表查询 / 自主选课 / 选课情况查询。回归最纯粹的转圈。',
    baseLikes: 387,
    basePotatoes: 76,
    unlockStage: 11,
  },

  // Stage 12: 12/31 20:45+ (nyDegradedEntered && finalGrabSeconds >= 12)
  {
    id: 'sy-1488',
    floor: 1488,
    author: '前端报错收藏家',
    avatarText: 'J',
    avatarColor: '#6d28d9',
    timeText: '2026年12月31日 20:45',
    content: '选课突然弹出神秘『JS-1』校验报错，这 JS-1 到底是啥？跨年安全彩蛋吗？',
    baseLikes: 451,
    basePotatoes: 131,
    unlockStage: 12,
    isHot: true,
  },
  {
    id: 'sy-1595',
    floor: 1595,
    author: '智能课表勘探员',
    avatarText: '智',
    avatarColor: '#2563eb',
    timeText: '2026年12月31日 20:45',
    content: '主修列表突然多出一排全员红字「禁选」的人工智能课，先让我们用眼神完成一次 AI 选课。',
    baseLikes: 366,
    basePotatoes: 94,
    unlockStage: 12,
  },

  // Stage 13: 12/31 20:45+ (nyDegradedEntered && (finalGrabSeconds >= 26 || batchDropCount > 0))
  {
    id: 'sy-1640',
    floor: 1640,
    author: '四连暴击幸存者',
    avatarText: '四',
    avatarColor: '#e11d48',
    badge: '神评',
    timeText: '2026年12月31日 20:45',
    content: '四连暴击：页面无响应；无法访问此页面；请勿频繁更换标签页；已选/容量：已满。',
    baseLikes: 695,
    basePotatoes: 184,
    unlockStage: 13,
    isHot: true,
  },
  {
    id: 'sy-1675',
    floor: 1675,
    author: '蹲放课雷达站',
    avatarText: '蹲',
    avatarColor: '#059669',
    timeText: '2026年12月31日 20:45',
    content: '别看跨年晚会了，全校都在蹲教务处整波集中放课！名额一闪而过手慢无！',
    baseLikes: 512,
    basePotatoes: 119,
    unlockStage: 13,
    isHot: true,
  },
];

export const DEGRADED_AI_GHOST_COURSES: Course[] = [
  {
    id: 'ai-ghost-9001',
    code: 'AI9001',
    name: '通用人工智能导论',
    credits: 3.0,
    category: 'major',
    college: '人工智能学院',
    property: '必修',
    symbol: '★',
    sections: [
      {
        id: 'ai-ghost-9001-01',
        courseId: 'ai-ghost-9001',
        sectionCode: '(2026-2027-2)-AI9001-01',
        teacher: '陈算力',
        title: '教授',
        timeSlots: [{ day: 2, start: 3, end: 4, weeks: '1-16周' }],
        timeText: '星期二第3-4节{1-16周}',
        location: '电院3-100',
        campus: '闵行',
        capacity: 60,
        initialEnrolled: 0,
        botDemand: 0,
        botSpeed: 0,
        language: '中文',
        note: '跨年降级期间暂不开放',
        symbol: '★',
        review: {
          rating: 4.5,
          reviewCount: 0,
          tags: ['暂未开选'],
          summary: {
            grading: '暂未开放',
            workload: '暂未开放',
            teaching: '暂未开放',
            advice: '系统降级显示占位课程，当前处于禁选状态。',
          },
          comments: [],
        },
      },
      {
        id: 'ai-ghost-9001-02',
        courseId: 'ai-ghost-9001',
        sectionCode: '(2026-2027-2)-AI9001-02',
        teacher: '林模型',
        title: '副教授',
        timeSlots: [{ day: 4, start: 6, end: 7, weeks: '1-16周' }],
        timeText: '星期四第6-7节{1-16周}',
        location: '电院3-102',
        campus: '闵行',
        capacity: 60,
        initialEnrolled: 0,
        botDemand: 0,
        botSpeed: 0,
        language: '中文',
        note: '跨年降级期间暂不开放',
        symbol: '★',
        review: {
          rating: 4.5,
          reviewCount: 0,
          tags: ['暂未开选'],
          summary: {
            grading: '暂未开放',
            workload: '暂未开放',
            teaching: '暂未开放',
            advice: '系统降级显示占位课程，当前处于禁选状态。',
          },
          comments: [],
        },
      },
    ],
  },
  {
    id: 'ai-ghost-9002',
    code: 'AI9002',
    name: '大模型提示词工程与伦理',
    credits: 2.0,
    category: 'major',
    college: '人工智能学院',
    property: '必修',
    symbol: '★',
    sections: [
      {
        id: 'ai-ghost-9002-01',
        courseId: 'ai-ghost-9002',
        sectionCode: '(2026-2027-2)-AI9002-01',
        teacher: '周提示',
        title: '教授',
        timeSlots: [{ day: 3, start: 8, end: 9, weeks: '1-16周' }],
        timeText: '星期三第8-9节{1-16周}',
        location: '东下院2-105',
        campus: '闵行',
        capacity: 60,
        initialEnrolled: 0,
        botDemand: 0,
        botSpeed: 0,
        language: '中文',
        note: '跨年降级期间暂不开放',
        symbol: '★',
        review: {
          rating: 4.2,
          reviewCount: 0,
          tags: ['暂未开选'],
          summary: {
            grading: '暂未开放',
            workload: '暂未开放',
            teaching: '暂未开放',
            advice: '系统降级显示占位课程，当前处于禁选状态。',
          },
          comments: [],
        },
      },
    ],
  },
  {
    id: 'ai-ghost-9003',
    code: 'AI9003',
    name: '具身智能与土豆算力调度',
    credits: 3.0,
    category: 'major',
    college: '人工智能学院',
    property: '必修',
    symbol: '★',
    sections: [
      {
        id: 'ai-ghost-9003-01',
        courseId: 'ai-ghost-9003',
        sectionCode: '(2026-2027-2)-AI9003-01',
        teacher: '吴具身',
        title: '副教授',
        timeSlots: [{ day: 5, start: 3, end: 5, weeks: '1-16周' }],
        timeText: '星期五第3-5节{1-16周}',
        location: '新图B-201',
        campus: '闵行',
        capacity: 60,
        initialEnrolled: 0,
        botDemand: 0,
        botSpeed: 0,
        language: '中文',
        note: '跨年降级期间暂不开放',
        symbol: '★',
        review: {
          rating: 4.8,
          reviewCount: 0,
          tags: ['暂未开选'],
          summary: {
            grading: '暂未开放',
            workload: '暂未开放',
            teaching: '暂未开放',
            advice: '系统降级显示占位课程，当前处于禁选状态。',
          },
          comments: [],
        },
      },
    ],
  },
];

export interface ShuiyuanStageParams {
  phase: RoundPhase;
  crashSeconds?: number;
  crashNoticePublished?: boolean;
  adjustNoticePublished?: boolean;
  jwcReplyDelivered?: boolean;
  migrationStage?: MigrationStage;
  nyDegradedEntered?: boolean;
  finalGrabSeconds?: number;
  batchDropCount?: number;
}

export function getShuiyuanUnlockStage(params: ShuiyuanStageParams): number {
  const {
    phase,
    crashSeconds = 0,
    crashNoticePublished = false,
    adjustNoticePublished = false,
    jwcReplyDelivered = false,
    migrationStage,
    nyDegradedEntered = false,
    finalGrabSeconds = 0,
    batchDropCount = 0,
  } = params;

  switch (phase) {
    case 'story_haixuan':
    case 'speedrun_countdown':
      return 0;
    case 'speedrun_live':
      return 2;
    case 'story_2045_crash':
      if (crashNoticePublished) return 3;
      if (crashSeconds >= 30) return 2;
      if (crashSeconds >= 5) return 1;
      return 0;
    case 'story_repair_window':
      return adjustNoticePublished ? 5 : 4;
    case 'story_re_haixuan_1':
      return 6;
    case 'story_re_haixuan_2':
      return jwcReplyDelivered ? 8 : 7;
    case 'story_migration_eve':
      return migrationStage === 'post_zero' ? 10 : 9;
    case 'story_final_grab':
      if (nyDegradedEntered && (finalGrabSeconds >= 26 || batchDropCount > 0)) return 13;
      if (nyDegradedEntered && finalGrabSeconds >= 12) return 12;
      return 11;
    case 'result':
      return 13;
    default:
      return 0;
  }
}

const TOPIC_STATS_BY_STAGE: { views: string; participants: number }[] = [
  { views: '186', participants: 19 }, // 0
  { views: '620', participants: 68 }, // 1
  { views: '1.3k', participants: 112 }, // 2
  { views: '2.4k', participants: 164 }, // 3
  { views: '3.1k', participants: 198 }, // 4
  { views: '3.8k', participants: 229 }, // 5
  { views: '4.4k', participants: 254 }, // 6
  { views: '5.1k', participants: 281 }, // 7
  { views: '5.9k', participants: 312 }, // 8
  { views: '6.8k', participants: 351 }, // 9
  { views: '7.8k', participants: 389 }, // 10
  { views: '8.5k', participants: 416 }, // 11
  { views: '9.0k', participants: 432 }, // 12
  { views: '9.5k', participants: 449 }, // 13
];

export function getShuiyuanTopicStats(stage: number): { views: string; participants: number } {
  const idx = Math.max(0, Math.min(TOPIC_STATS_BY_STAGE.length - 1, Math.floor(stage)));
  return TOPIC_STATS_BY_STAGE[idx];
}

export function parseShuiyuanTimeMs(timeText: string): number {
  const m = timeText.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日\s+(\d{1,2}):(\d{2})$/);
  if (!m) return NaN;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  return new Date(year, month, day, hour, minute, 0, 0).getTime();
}
