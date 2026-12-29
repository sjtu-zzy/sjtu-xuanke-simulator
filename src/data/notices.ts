import { NoticeItem } from '../types';

export const NOTICES: NoticeItem[] = [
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
      '【临时调整补充】原抢选阶段临时调整为「两次海选」和「一次跨年夜 20:45 抢选后半阶段」。两次海选期间仅开放尚有余量的教学班，已满额班自动隐藏，且不可退选系统已确认课程。',
    ],
    signer: '教务处（模拟器虚构）',
    signDate: '2026年12月28日',
    hasTable: true,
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
      '（提示：狂按 F5 会被判定为疑似脚本哥高频请求，建议每隔 10 秒优雅刷新一次，同时默念“这都是磨练”。）',
    ],
    signer: '烤土豆运维组',
    signDate: '2026年12月28日',
    hasTable: true,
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
      '我们带着选课系统卷款跑路了，你们看着办吧哈哈哈。（纯属玩家 F12 恶搞彩蛋，点击右上角即可切回正常流程，选课还是得继续的！）',
      'ERR_EMPTY_RESPONSE · ERR_POTATO_OVERCOOKED · ERR_SCRIPT_KID_DETECTED · 请勿在 20:45:00 同时唤醒 10,000 个同学的 F5 键。',
    ],
    signer: '棍母教务处（F12版）',
    signDate: '2077年6月7日',
    hasTable: false,
  },
];

export const ADJUSTMENT_SCHEDULE = [
  { round: '海选（已完成）', time: '12月16日 13:00 — 12月21日 09:00' },
  { round: '第一次海选（随机抽签）', time: '12月29日 18:00 — 12月30日 15:00' },
  { round: '第二次海选（随机抽签）', time: '12月30日 18:00 — 12月31日 15:00' },
  { round: '跨年夜抢选后半阶段（先到先得）', time: '12月31日 20:45 — 1月4日 17:00' },
];
