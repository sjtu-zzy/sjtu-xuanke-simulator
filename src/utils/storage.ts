import { PersistentData, StudentProfile } from '../types';

const STORAGE_KEY = 'sjtu_xuanke_sim_v2';

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
}

export const ALL_ACHIEVEMENTS: AchievementDef[] = [
  { id: 'potato_survivor', title: '土豆服务器幸存者', desc: '在 20:45 抢选期间亲历服务器炸服报错' },
  { id: 'script_kid', title: '疑似脚本哥', desc: '3 秒内高频狂点触发 Potato WAF 风控冷却' },
  { id: 'kickout_veteran', title: 'kickout=1 老熟人', desc: '遭遇多端登录冲突被踢回登录页' },
  { id: 'f12_master', title: 'F12 二创大师', desc: '在教务处紧急通知弹窗中切换恶搞版本' },
  { id: 'zero_mine', title: '零雷避坑达人', desc: '选满至少 5 门且无任何 2.5 分以下雷课' },
  { id: 'ma_baoguo', title: '讲武德', desc: '成功选上马保国《混元形意太极拳》' },
  { id: 'sun_xiaochuan', title: '带带大师兄', desc: '成功选上孙笑川《基础日语》' },
  { id: 'zhang_xuefeng', title: '边跑边报志愿', desc: '成功选上张雪峰《长跑与考研规划》' },
  { id: 'early_bird', title: '早八特种兵', desc: '最终课表中包含至少 3 门早八课程' },
  { id: 'repair_scout', title: '修复期情报官', desc: '在 12/29 修复窗口期完成只读容量侦察' },
  { id: 'drop_survivor', title: '手滑不慌', desc: '在抢选阶段经历至少 1 次退选换班' },
  { id: 'speedrun_clear', title: '90秒极速通关', desc: '在纯抢选极限模式下完成一局结算' },
  { id: 'story_clear', title: '八幕全流程见证者', desc: '完整走完 8 幕剧情模式并完成结算' },
  { id: 'hell_collector', title: '地狱课程鉴赏家', desc: '最终课表同时凑齐 2 门及以上低分雷课' },
];

export const DEFAULT_PROFILE: StudentProfile = {
  name: '交大抢课王',
  studentId: '526010910001',
};

export function loadPersistent(): PersistentData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) throw new Error('empty');
    const parsed = JSON.parse(raw) as Partial<PersistentData>;
    return {
      profile: parsed.profile ?? DEFAULT_PROFILE,
      soundEnabled: parsed.soundEnabled ?? true,
      tickerEnabled: parsed.tickerEnabled ?? true,
      totalRuns: parsed.totalRuns ?? 0,
      bestAvgRating: parsed.bestAvgRating ?? 0,
      bestCredits: parsed.bestCredits ?? 0,
      unlockedAchievements: parsed.unlockedAchievements ?? {},
      titlesUnlocked: parsed.titlesUnlocked ?? [],
    };
  } catch {
    return {
      profile: DEFAULT_PROFILE,
      soundEnabled: true,
      tickerEnabled: true,
      totalRuns: 0,
      bestAvgRating: 0,
      bestCredits: 0,
      unlockedAchievements: {},
      titlesUnlocked: [],
    };
  }
}

export function savePersistent(data: PersistentData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota error
  }
}
