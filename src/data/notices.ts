import { NoticeItem } from '../types';

export const PAUSE_NOTICES: NoticeItem[] = [
  {
    id: 'pause-official',
    variant: 'official',
    label: '官方原版（带错别字）',
    breadcrumb: '首页 -> 面向学生的通知 -> 正文',
    title: '关于抢选暂停的紧急通知',
    date: '2026-12-28',
    views: 337,
    paragraphs: [
      '各位同学好。由于系统原因，抢选暂停，具体选课时间另行通知。请同学们及时关注教务处主页和教学信息服务网相关通知。给大家带来不变敬请谅解。',
    ],
    signer: '教务处（模拟器虚构）',
    signDate: '2026年12月28日',
    hasTable: false,
  },
  {
    id: 'pause-potato',
    variant: 'potato',
    label: 'F12 二创：土豆服务器',
    breadcrumb: '首页 -> 面向学生的通知 -> 正文',
    title: '关于教务处没有浮木的紧急通知',
    date: '2026-12-28',
    views: 4039,
    paragraphs: [
      '各位同学好。由于土豆服务器里的土豆被吃了，让你们在期末周白白花费了半个小时。请同学们及时关注教务处主页和教学信息服务网相关通知。给大家带来不变敬请谅解。你们一定要谅解啊！',
    ],
    signer: '烤土豆运维组',
    signDate: '2026年12月28日',
    hasTable: false,
  },
  {
    id: 'pause-runaway',
    variant: 'runaway',
    label: 'F12 二创：2077 跑路',
    breadcrumb: '首页 -> 面向学生的通知 -> 正文',
    title: '你想怎样？你又能怎样？676767676767',
    date: '2077-06-07',
    views: 7891,
    paragraphs: [
      '我们带着选课系统卷款跑路了，你们看着办吧哈哈哈。（纯属玩家 F12 恶搞彩蛋，点击右下角即可推进至 12/29 修复窗口期。）',
      'ERR_EMPTY_RESPONSE · ERR_POTATO_OVERCOOKED · 请勿在 20:45:00 同时唤醒全校学生的 F5 键。',
    ],
    signer: '棍母教务处（F12版）',
    signDate: '2077年6月7日',
    hasTable: false,
  },
];

export const ADJUSTMENT_NOTICE: NoticeItem = {
  id: 'adjust-official',
  variant: 'adjust',
  label: '12/29 16:10 选课调整通知',
  breadcrumb: '首页 -> 面向学生的通知 -> 正文',
  title: '关于调整2026-2027学年春季学期选课安排的通知',
  date: '2026-12-29',
  views: 2018,
  paragraphs: [
    '各位同学：为保障同学们后续选课顺利进行，鉴于抢选阶段出现系统故障，原抢选阶段选课机制临时调整为两次海选和一次抢选。',
    '注意事项：两次海选期间，仅开放尚有剩余名额的教学班，已满额的教学班不开放选课；不能改选或退选系统确认后的课程，可在跨年夜抢选后半阶段进行相关操作。',
  ],
  signer: '教务处（模拟器虚构）',
  signDate: '2026年12月29日',
  hasTable: true,
  tableRows: [
    { round: '海选（已完成）', time: '2026年12月16日13:00 — 2026年12月21日09:00' },
    { round: '第一次海选（随机抽签）', time: '2026年12月29日18:00 — 2026年12月30日15:00' },
    { round: '第二次海选（随机抽签）', time: '2026年12月30日18:00 — 2026年12月31日15:00' },
    { round: '抢选后半阶段（先到先得）', time: '2026年12月31日20:45 — 2027年1月4日17:00' },
  ],
};
