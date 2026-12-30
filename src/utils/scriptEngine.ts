import { ScriptConfig } from '../types';

export type ScriptTemplateKey = 'safe' | 'aggressive' | 'ddos';

export interface ScriptTemplateDef {
  key: ScriptTemplateKey;
  name: string;
  badge: string;
  description: string;
  config: Omit<ScriptConfig, 'targetSectionIds'>;
}

export const SCRIPT_TEMPLATES: ScriptTemplateDef[] = [
  {
    key: 'safe',
    name: '稳健捡漏版',
    badge: '低风险',
    description: '2 线程 / 1200ms 间隔，模仿人类手速缓慢捡漏，几乎不触发 WAF。',
    config: {
      threads: 2,
      intervalMs: 1200,
      autoRetry: true,
      bypassCaptcha: false,
    },
  },
  {
    key: 'aggressive',
    name: '抢课狂魔版',
    badge: '高风险',
    description: '12 线程 / 220ms 间隔，高并发抢跑，容易吃 429 并把服务器打烫。',
    config: {
      threads: 12,
      intervalMs: 220,
      autoRetry: true,
      bypassCaptcha: true,
    },
  },
  {
    key: 'ddos',
    name: '核弹级 DDOS 版',
    badge: '必炸服',
    description: '64 线程 / 25ms 间隔，秒级拉爆土豆服务器与教务处 WAF 警报。',
    config: {
      threads: 64,
      intervalMs: 25,
      autoRetry: true,
      bypassCaptcha: true,
    },
  },
];

export interface ScriptTickMetrics {
  qps: number;
  loadDelta: number;
  riskDelta: number;
  banChance: number;
}

export function computeScriptTickMetrics(config: ScriptConfig): ScriptTickMetrics {
  const threads = Math.max(1, Math.min(64, Math.round(config.threads || 1)));
  const intervalMs = Math.max(20, Math.min(2000, Math.round(config.intervalMs || 1000)));
  const qps = Number(((threads * 1000) / intervalMs).toFixed(1));
  const retryMult = config.autoRetry ? 1.25 : 0.85;
  const captchaMult = config.bypassCaptcha ? 1.55 : 0.85;

  // Scaled for an exciting per-second simulation loop
  const loadDelta = Math.max(0.5, Math.min(34, (qps * 0.08 + threads * 0.13) * retryMult));
  const riskDelta = Math.max(0.3, Math.min(42, (qps * 0.075 + threads * 0.16) * captchaMult));
  const banChance =
    qps >= 80 ? 0.48 : qps >= 30 ? 0.24 : qps >= 10 ? 0.08 : 0.01;

  return { qps, loadDelta, riskDelta, banChance };
}

export function generateGrabPy(config: ScriptConfig): string {
  const targetsFormatted =
    config.targetSectionIds.length > 0
      ? config.targetSectionIds.map((id) => `    "${id}",`).join('\n')
      : '    # 在左侧勾选目标教学班，或在此处填入 sectionId';

  return `# -*- coding: utf-8 -*-
# 海上浇透大学抢课脚本沙盒 (纯本地前端模拟 · 无真实网络请求)
import asyncio

THREADS = ${Math.max(1, Math.min(64, Math.round(config.threads)))}
INTERVAL_MS = ${Math.max(20, Math.min(2000, Math.round(config.intervalMs)))}
AUTO_RETRY = ${config.autoRetry ? 'True' : 'False'}
BYPASS_CAPTCHA = ${config.bypassCaptcha ? 'True' : 'False'}

TARGETS = [
${targetsFormatted}
]

async def worker(wid: int):
    while True:
        for sec_id in TARGETS:
            # 模拟发送 POST /xsxk/zzxkyzb_xkBcZy.html (仅本地沙盒状态)
            resp = await fake_post("/xsxk/zzxkyzb_xkBcZy.html", jxb_id=sec_id)
            if resp.status == 200 and resp.ok:
                print(f"[W{wid}] 抢课成功 -> {sec_id}")
            elif resp.status == 429 and AUTO_RETRY:
                print(f"[W{wid}] 触发限流 429，继续重试...")
        await asyncio.sleep(INTERVAL_MS / 1000)

async def main():
    tasks = [asyncio.create_task(worker(i)) for i in range(THREADS)]
    await asyncio.gather(*tasks)
`;
}

export type ParseGrabPyResult =
  | { ok: true; config: ScriptConfig }
  | { ok: false; error: string };

export function parseGrabPy(code: string, validSectionIds: Set<string>): ParseGrabPyResult {
  const threadsMatch = code.match(/^\s*THREADS\s*=\s*(-?\d+)\s*$/m);
  if (!threadsMatch) {
    return { ok: false, error: 'SyntaxError: 缺少整数配置项 THREADS = <1..64>' };
  }
  const threads = Number(threadsMatch[1]);
  if (!Number.isInteger(threads) || threads < 1 || threads > 64) {
    return { ok: false, error: `ValueError: THREADS 必须在 1 到 64 之间（当前 ${threadsMatch[1]}）` };
  }

  const intervalMatch = code.match(/^\s*INTERVAL_MS\s*=\s*(-?\d+)\s*$/m);
  if (!intervalMatch) {
    return { ok: false, error: 'SyntaxError: 缺少整数配置项 INTERVAL_MS = <20..2000>' };
  }
  const intervalMs = Number(intervalMatch[1]);
  if (!Number.isInteger(intervalMs) || intervalMs < 20 || intervalMs > 2000) {
    return {
      ok: false,
      error: `ValueError: INTERVAL_MS 必须在 20 到 2000 ms 之间（当前 ${intervalMatch[1]}）`,
    };
  }

  const retryMatch = code.match(/^\s*AUTO_RETRY\s*=\s*(True|False)\s*$/m);
  if (!retryMatch) {
    return { ok: false, error: 'SyntaxError: AUTO_RETRY 必须是 True 或 False' };
  }
  const bypassMatch = code.match(/^\s*BYPASS_CAPTCHA\s*=\s*(True|False)\s*$/m);
  if (!bypassMatch) {
    return { ok: false, error: 'SyntaxError: BYPASS_CAPTCHA 必须是 True 或 False' };
  }

  const targetsMatch = code.match(/TARGETS\s*=\s*\[([\s\S]*?)\]/m);
  if (!targetsMatch) {
    return { ok: false, error: 'SyntaxError: 缺少 TARGETS = [...] 列表定义' };
  }

  const rawBody = targetsMatch[1]
    .split('\n')
    .map((line) => line.replace(/#.*$/, ''))
    .join('\n');
  const quoted = Array.from(rawBody.matchAll(/["']([^"']+)["']/g)).map((m) => m[1].trim());
  const deduped = Array.from(new Set(quoted)).filter(Boolean);

  for (const id of deduped) {
    if (!validSectionIds.has(id)) {
      return { ok: false, error: `ValueError: 未知教学班 ID "${id}"` };
    }
  }

  return {
    ok: true,
    config: {
      threads,
      intervalMs,
      targetSectionIds: deduped,
      autoRetry: retryMatch[1] === 'True',
      bypassCaptcha: bypassMatch[1] === 'True',
    },
  };
}
