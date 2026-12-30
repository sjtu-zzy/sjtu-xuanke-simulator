export type CrashOutcome =
  | 'frozen_portal'
  | 'raw_html_broken'
  | 'session_dropped'
  | 'white_screen'
  | 'blank_loading'
  | 'gateway_500'
  | 'gateway_502'
  | 'gateway_504'
  | 'chrome_empty'
  | 'chrome_reset'
  | 'chrome_timeout'
  | 'stale_empty';

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function rollNoticeTargetSec(rng: () => number = Math.random): number {
  return 5 + 75 + Math.floor(rng() * 41);
}

export function buildCrashDeck(
  guaranteeEarlyVaried = false,
  rng: () => number = Math.random
): CrashOutcome[] {
  const all: CrashOutcome[] = [
    'frozen_portal',
    'raw_html_broken',
    'session_dropped',
    'white_screen',
    'blank_loading',
    'gateway_500',
    'gateway_502',
    'gateway_504',
    'chrome_empty',
    'chrome_reset',
    'chrome_timeout',
    'stale_empty',
  ];
  if (!guaranteeEarlyVaried) {
    return shuffle(all, rng);
  }
  const restPool = shuffle<CrashOutcome>(
    [
      'blank_loading',
      'gateway_500',
      'gateway_502',
      'gateway_504',
      'chrome_empty',
      'chrome_reset',
      'chrome_timeout',
      'stale_empty',
    ],
    rng
  );
  const early = shuffle<CrashOutcome>(
    ['frozen_portal', 'session_dropped', 'raw_html_broken', 'white_screen'],
    rng
  );
  return [...early, ...restPool];
}
