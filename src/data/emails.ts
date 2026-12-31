import { EmailFeedbackTone, EmailItem, StudentProfile } from '../types';

export const FEEDBACK_TONE_OPTIONS: { id: EmailFeedbackTone; label: string; preview: string }[] = [
  {
    id: 'rollback',
    label: '强烈建议回滚28日晚抢选结果',
    preview: '28日晚系统大面积瘫痪，极少数抢课成功记录严重影响公平，建议统一回滚！',
  },
  {
    id: 'script_check',
    label: '要求核查是否存在脚本异常抢课',
    preview: '28日晚20:45正常人全是502/白屏，怀疑有人使用自动化脚本抢走热门课，请严查溯源！',
  },
  {
    id: 'fairness',
    label: '询问两次海选与后续补偿方案',
    preview: '希望说明28日晚异常记录如何处理，以及后续两次海选和跨年抢选的保障措施。',
  },
];

function getStudentIdentity(profile: StudentProfile): { name: string; studentId: string } {
  return {
    name: profile.name.trim() || '张三',
    studentId: profile.studentId.trim() || '114514',
  };
}

export function createInitialEmails(profile: StudentProfile): EmailItem[] {
  const { name, studentId } = getStudentIdentity(profile);
  return [
    {
      id: 'mail-welcome',
      folder: 'inbox',
      subject: '2026-2027学年春季学期本科生选课须知',
      fromName: '教务处选课通知',
      fromEmail: 'jwc-notice@sjtu.edu.cn',
      toDisplay: `${name} <${studentId}@sjtu.edu.cn>`,
      timeText: '2026年12月16日 下午 1:05',
      unread: false,
      paragraphs: [
        `${name}同学，你好！`,
        '海上浇透大学2026-2027学年春季学期本科生选课即将开始，请合理安排时间登录教学信息服务网完成海选及抢选操作。',
        '温馨提示：选课期间请勿使用多标签页重复提交或任何异常工具频繁刷新页面，以免触发限流保护。如遇系统问题或有意见建议，可随时致信教务处选课反馈组。',
        '教务处',
      ],
    },
  ];
}

export function createPlayerFeedbackEmail(
  profile: StudentProfile,
  tone: EmailFeedbackTone,
  timeText: string
): EmailItem {
  const { name, studentId } = getStudentIdentity(profile);

  const toneParagraphs: Record<EmailFeedbackTone, string[]> = {
    rollback: [
      '教务处各位老师好：',
      '12月28日晚20:45抢选开始后，选课系统出现大面积502/504及白屏崩溃，绝大多数同学根本无法正常登录和提交选课请求，但据交流群反馈仍有极少数同学抢课成功。',
      '这种情况严重影响选课公平性，恳请教务处统一回滚28日晚异常期间产生的全部抢选结果，重新公平开放抢选。感谢老师辛苦处理！',
      `${name}（学号：${studentId}）`,
    ],
    script_check: [
      '教务处各位老师好：',
      '12月28日晚20:45选课系统几乎完全瘫痪，正常手动操作的同学一直卡在白屏和报错页面，但仍有极少数热门课程在崩溃期间被抢走。',
      '我们合理怀疑存在使用自动化脚本或其他异常手段并发抢课的行为，恳请教务处联合网络信息中心严查后台日志、开展溯源核查，并按《海上浇透大学学生违纪处分规定》严肃处理！',
      `${name}（学号：${studentId}）`,
    ],
    fairness: [
      '教务处各位老师好：',
      '28日晚抢选阶段系统故障给同学们带来了较大困扰，目前大家对29日调整通知中的后续安排非常关注。',
      '想请问28日晚故障期间产生的极少数选课成功记录将如何处理？以及接下来的两次海选和12月31日晚跨年抢选将采取哪些保障措施以防止再次宕机？烦请老师抽空解答，谢谢！',
      `${name}（学号：${studentId}）`,
    ],
  };

  return {
    id: 'mail-player-feedback',
    folder: 'sent',
    subject: '关于建议回滚12月28日晚异常抢选结果的反馈——2026-2027学年春季学期选课建议',
    fromName: name,
    fromEmail: `${studentId}@sjtu.edu.cn`,
    toDisplay: '教务处选课反馈组 <jwc-xk@sjtu.edu.cn>',
    timeText,
    unread: false,
    paragraphs: toneParagraphs[tone],
  };
}

export function createJwcReplyEmail(
  profile: StudentProfile,
  opts: { directReply: boolean; hadCrashNightGrab: boolean; isScripter: boolean }
): EmailItem {
  const { name, studentId } = getStudentIdentity(profile);
  const { directReply } = opts;

  const paragraphs: string[] = [];
  if (!directReply) {
    paragraphs.push('【群友转发】教务处刚刚给提建议的同学回邮件了，原文如下：');
  }
  paragraphs.push(
    directReply ? `${name}同学，你好！` : '各位同学，你好！',
    '来信已收悉，感谢你的宝贵意见和建议。鉴于抢选阶段出现系统故障，为保障后续选课顺利进行，教务处于29日发布《关于调整2026-2027学年春季学期选课安排的通知》，对抢选安排作出调整。',
    '经核查，28日晚抢选阶段确有极少数选课成功记录。相关负责老师和技术团队第一时间开展排查、溯源。由于现有证据和技术手段尚不足以鉴别是否存在使用异常手段抢课的情形，暂不具备依据《海上浇透大学学生违纪处分规定》相应条款认定并处理的充分条件。',
    '感谢理解与支持。'
  );

  return {
    id: 'mail-jwc-reply-1230',
    folder: 'inbox',
    subject: directReply
      ? 'Re: 关于建议回滚12月28日晚异常抢选结果的反馈——2026-2027学年春季学期选课建议'
      : 'Fw: Re: 关于建议回滚12月28日晚异常抢选结果的反馈——2026-2027学年春季学期选课建议',
    fromName: directReply ? '教务处选课反馈组' : '选课交流群热心同学（转发）',
    fromEmail: directReply ? 'jwc-xk@sjtu.edu.cn' : 'classmate@sjtu.edu.cn',
    toDisplay: `${name} <${studentId}@sjtu.edu.cn>`,
    timeText: '2026年12月30日 下午 7:31',
    unread: true,
    isOfficialJwcReply: true,
    paragraphs,
    closingQuote: '祝一切顺利！',
  };
}
