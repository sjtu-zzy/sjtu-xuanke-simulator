import { EmailItem, ReviewComment, RoundPhase, SavedSessionState, ShuiyuanPost } from '../types';

const SAVE_KEY = 'sjtu-xuanke-save-v1';
const COMMUNITY_KEY = 'sjtu-xuanke-community-v1';
const SHUIYUAN_KEY = 'sjtu-xuanke-shuiyuan-v1';

const VALID_PHASES: RoundPhase[] = [
  'story_haixuan',
  'story_2045_crash',
  'story_repair_window',
  'story_re_haixuan_1',
  'story_re_haixuan_2',
  'story_migration_eve',
  'story_final_grab',
  'speedrun_countdown',
  'speedrun_live',
];

export interface CommunityLocalState {
  likedKeys: string[];
  userComments: Record<string, ReviewComment[]>;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidEmailItem(x: unknown): x is EmailItem {
  if (!x || typeof x !== 'object') return false;
  const obj = x as Partial<EmailItem>;
  return (
    typeof obj.id === 'string' &&
    (obj.folder === 'inbox' || obj.folder === 'sent') &&
    typeof obj.subject === 'string' &&
    typeof obj.fromName === 'string' &&
    typeof obj.fromEmail === 'string' &&
    typeof obj.toDisplay === 'string' &&
    typeof obj.timeText === 'string' &&
    Array.isArray(obj.paragraphs) &&
    obj.paragraphs.every((p) => typeof p === 'string') &&
    (obj.closingQuote === undefined || typeof obj.closingQuote === 'string') &&
    typeof obj.unread === 'boolean' &&
    (obj.isOfficialJwcReply === undefined || typeof obj.isOfficialJwcReply === 'boolean')
  );
}

export function saveSession(state: SavedSessionState): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadSession(): SavedSessionState | null {
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSessionState>;
    if (!parsed || parsed.version !== 1) return null;
    if (!parsed.phase || !VALID_PHASES.includes(parsed.phase)) return null;
    if (parsed.mode !== 'story' && parsed.mode !== 'speedrun') return null;
    if (parsed.lagLevel !== 0 && parsed.lagLevel !== 1 && parsed.lagLevel !== 2) return null;
    if (!parsed.profile || typeof parsed.profile.name !== 'string' || typeof parsed.profile.studentId !== 'string') {
      return null;
    }
    if (!Array.isArray(parsed.enrollments) || !Array.isArray(parsed.hiddenFullSectionIds)) {
      return null;
    }
    if (!parsed.enrolledCounts || typeof parsed.enrolledCounts !== 'object') {
      return null;
    }
    if (!parsed.stats || typeof parsed.stats.startTime !== 'number') {
      return null;
    }
    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      mode: parsed.mode,
      lagLevel: parsed.lagLevel,
      role: parsed.role === 'scripter' ? 'scripter' : 'manual',
      goalId:
        parsed.goalId === 'gpa_king' ||
        parsed.goalId === 'sleep_lover' ||
        parsed.goalId === 'speed_survivor'
          ? parsed.goalId
          : 'free',
      notepadText: typeof parsed.notepadText === 'string' ? parsed.notepadText : '',
      wishlistSectionIds: Array.isArray(parsed.wishlistSectionIds)
        ? parsed.wishlistSectionIds.filter((x): x is string => typeof x === 'string')
        : [],
      capacityOverrides: (() => {
        const out: Record<string, number> = {};
        if (parsed.capacityOverrides && typeof parsed.capacityOverrides === 'object') {
          for (const [k, v] of Object.entries(parsed.capacityOverrides)) {
            if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = v;
          }
        }
        return out;
      })(),
      profile: {
        name: parsed.profile.name.trim() || '张三',
        studentId: parsed.profile.studentId.trim() || '114514',
      },
      enableTutorial: Boolean(parsed.enableTutorial),
      phase: parsed.phase,
      enrolledCounts: parsed.enrolledCounts,
      hiddenFullSectionIds: parsed.hiddenFullSectionIds.filter((x): x is string => typeof x === 'string'),
      enrollments: parsed.enrollments,
      stats: {
        startTime: parsed.stats.startTime,
        endTime: typeof parsed.stats.endTime === 'number' ? parsed.stats.endTime : parsed.stats.startTime,
        crashCount: typeof parsed.stats.crashCount === 'number' ? parsed.stats.crashCount : 0,
        kickoutCount: typeof parsed.stats.kickoutCount === 'number' ? parsed.stats.kickoutCount : 0,
        rateLimitCount: typeof parsed.stats.rateLimitCount === 'number' ? parsed.stats.rateLimitCount : 0,
        lotteryWon: typeof parsed.stats.lotteryWon === 'number' ? parsed.stats.lotteryWon : 0,
        lotteryLost: typeof parsed.stats.lotteryLost === 'number' ? parsed.stats.lotteryLost : 0,
        droppedCount: typeof parsed.stats.droppedCount === 'number' ? parsed.stats.droppedCount : 0,
        scriptRequests: typeof parsed.stats.scriptRequests === 'number' ? parsed.stats.scriptRequests : 0,
        scriptSuccesses: typeof parsed.stats.scriptSuccesses === 'number' ? parsed.stats.scriptSuccesses : 0,
        serverMeltdowns: typeof parsed.stats.serverMeltdowns === 'number' ? parsed.stats.serverMeltdowns : 0,
        caughtByWaf: Boolean(parsed.stats.caughtByWaf),
        snipedFromChat: typeof parsed.stats.snipedFromChat === 'number' ? parsed.stats.snipedFromChat : 0,
        wifiRecovered: typeof parsed.stats.wifiRecovered === 'number' ? parsed.stats.wifiRecovered : 0,
        crashNightGrabs: typeof parsed.stats.crashNightGrabs === 'number' ? parsed.stats.crashNightGrabs : 0,
        feedbackEmailSent: Boolean(parsed.stats.feedbackEmailSent),
        jwcReplyReceived: Boolean(parsed.stats.jwcReplyReceived),
        witnessedMigration: Boolean(parsed.stats.witnessedMigration),
        js1Errors: typeof parsed.stats.js1Errors === 'number' ? parsed.stats.js1Errors : 0,
        err503Count: typeof parsed.stats.err503Count === 'number' ? parsed.stats.err503Count : 0,
        batchDropSnipes: typeof parsed.stats.batchDropSnipes === 'number' ? parsed.stats.batchDropSnipes : 0,
        shuiyuanInteracted: Boolean(parsed.stats.shuiyuanInteracted),
      },
      jwcActIndex: typeof parsed.jwcActIndex === 'number' ? parsed.jwcActIndex : 1,
      adjustNoticePublished: Boolean(parsed.adjustNoticePublished),
      crashNoticePublished: Boolean(parsed.crashNoticePublished),
      crashSeconds: typeof parsed.crashSeconds === 'number' ? parsed.crashSeconds : 0,
      speedrunTimeLeft: typeof parsed.speedrunTimeLeft === 'number' ? parsed.speedrunTimeLeft : null,
      emails: Array.isArray(parsed.emails) ? parsed.emails.filter(isValidEmailItem) : undefined,
      feedbackEmailSent: Boolean(parsed.feedbackEmailSent),
      jwcReplyDelivered: Boolean(parsed.jwcReplyDelivered),
      migrationStage: parsed.migrationStage === 'post_zero' ? 'post_zero' : 'migrating',
      nyDegradedEntered: Boolean(parsed.nyDegradedEntered),
      shuiyuanUserPosts: Array.isArray(parsed.shuiyuanUserPosts)
        ? parsed.shuiyuanUserPosts.filter(isValidShuiyuanPost)
        : undefined,
      shuiyuanReadIds: Array.isArray(parsed.shuiyuanReadIds)
        ? parsed.shuiyuanReadIds.filter((x): x is string => typeof x === 'string')
        : undefined,
    };
  } catch {
    return null;
  }
}

export function clearSession(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadCommunityState(): CommunityLocalState {
  const storage = getSafeStorage();
  if (!storage) return { likedKeys: [], userComments: {} };
  try {
    const raw = storage.getItem(COMMUNITY_KEY);
    if (!raw) return { likedKeys: [], userComments: {} };
    const parsed = JSON.parse(raw) as Partial<CommunityLocalState>;
    const likedKeys = Array.isArray(parsed?.likedKeys)
      ? parsed.likedKeys.filter((x): x is string => typeof x === 'string')
      : [];
    const userComments: Record<string, ReviewComment[]> = {};
    if (parsed?.userComments && typeof parsed.userComments === 'object') {
      for (const [secId, list] of Object.entries(parsed.userComments)) {
        if (Array.isArray(list)) {
          userComments[secId] = list.filter(
            (c): c is ReviewComment =>
              Boolean(c) &&
              typeof c.author === 'string' &&
              typeof c.content === 'string' &&
              typeof c.stars === 'number'
          );
        }
      }
    }
    return { likedKeys, userComments };
  } catch {
    return { likedKeys: [], userComments: {} };
  }
}

export function saveCommunityState(state: CommunityLocalState): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(COMMUNITY_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export interface ShuiyuanLocalState {
  likedIds: string[];
  potatoIds: string[];
  userPosts: ShuiyuanPost[];
}

function isValidShuiyuanPost(x: unknown): x is ShuiyuanPost {
  if (!x || typeof x !== 'object') return false;
  const obj = x as Partial<ShuiyuanPost>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.floor === 'number' &&
    typeof obj.author === 'string' &&
    typeof obj.avatarText === 'string' &&
    typeof obj.avatarColor === 'string' &&
    typeof obj.timeText === 'string' &&
    typeof obj.content === 'string' &&
    typeof obj.baseLikes === 'number' &&
    typeof obj.basePotatoes === 'number' &&
    typeof obj.unlockStage === 'number' &&
    (obj.badge === undefined || typeof obj.badge === 'string') &&
    (obj.quote === undefined ||
      (Boolean(obj.quote) &&
        typeof obj.quote.author === 'string' &&
        typeof obj.quote.text === 'string')) &&
    (obj.isHot === undefined || typeof obj.isHot === 'boolean') &&
    (obj.isSolved === undefined || typeof obj.isSolved === 'boolean') &&
    (obj.isUser === undefined || typeof obj.isUser === 'boolean')
  );
}

export function loadShuiyuanState(): ShuiyuanLocalState {
  const storage = getSafeStorage();
  if (!storage) return { likedIds: [], potatoIds: [], userPosts: [] };
  try {
    const raw = storage.getItem(SHUIYUAN_KEY);
    if (!raw) return { likedIds: [], potatoIds: [], userPosts: [] };
    const parsed = JSON.parse(raw) as Partial<ShuiyuanLocalState>;
    const likedIds = Array.isArray(parsed?.likedIds)
      ? parsed.likedIds.filter((x): x is string => typeof x === 'string')
      : [];
    const potatoIds = Array.isArray(parsed?.potatoIds)
      ? parsed.potatoIds.filter((x): x is string => typeof x === 'string')
      : [];
    const userPosts = Array.isArray(parsed?.userPosts)
      ? parsed.userPosts.filter(isValidShuiyuanPost)
      : [];
    return { likedIds, potatoIds, userPosts };
  } catch {
    return { likedIds: [], potatoIds: [], userPosts: [] };
  }
}

export function saveShuiyuanState(state: ShuiyuanLocalState): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(SHUIYUAN_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}
