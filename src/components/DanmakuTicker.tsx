import React from 'react';
import { RoundPhase } from '../types';

interface DanmakuTickerProps {
  phase: RoundPhase;
  enabled: boolean;
  onToggle: () => void;
}

const MESSAGES_BY_PHASE: Record<string, string[]> = {
  story_haixuan: [
    '「宋浩又 140/55 了，这波海选纯看脸」',
    '「罗翔已经爆成啥样了？张三都排不到号」',
    '「马保国选到就是赢，讲武德啊！」',
    '「别忘了点老师名字看选课社区评价，华强电工实验快跑」',
  ],
  story_2045_crash: [
    '「我这边也卡崩了，你死等吧」',
    '「绝b有脚本哥高频请求给服务器打穿了！」',
    '「ERR_EMPTY_RESPONSE 梦回去年期末周」',
    '「教务处土豆服务器里的土豆熟了吗」',
    '「别刷了！再刷全员进 WAF 小黑屋了」',
  ],
  story_repair_window: [
    '「主修课标签怎么直接没了？？？」',
    '「点不了选课但能看余量，赶紧截图记下来」',
    '「教务处居然改成两次海选 + 跨年夜 20:45 抢选…」',
    '「给你带来不变敬请谅解哈哈哈」',
  ],
  story_re_haixuan_1: [
    '「满额班全消失了，原来这轮只能抽剩下的」',
    '「孙笑川基础日语还有捡漏的吗？！」',
    '「马原记得留个兜底班别掉进宇将军」',
  ],
  story_re_haixuan_2: [
    '「最后一轮海选！别贪了快选能稳中的班」',
    '「第二次海选再不中只能跨年夜拼手速了」',
  ],
  story_final_grab: [
    '「跨年夜不倒数，在这蹲 20:45 捡漏！」',
    '「刚刚谁退了一个雷军名额？！秒没！」',
    '「怎么又 kickout=1 了，别开多标签啊！」',
  ],
  speedrun_live: [
    '「90 秒生死时速！先抢小班雷军和马保国！」',
    '「狂点会被 WAF 判定脚本哥冷却！」',
    '「有人退课了快捡漏！」',
  ],
};

export const DanmakuTicker: React.FC<DanmakuTickerProps> = ({ phase, enabled, onToggle }) => {
  const list = MESSAGES_BY_PHASE[phase] ?? MESSAGES_BY_PHASE.story_haixuan;
  const line = list.join('　　|　　');

  if (!enabled) return null;

  return (
    <div className="ticker-bar">
      <span className="ticker-label">💬 水群实况</span>
      <div className="ticker-track">
        <div className="ticker-scroll">
          <span>{line}　　|　　{line}</span>
        </div>
      </div>
      <button type="button" className="ticker-close" onClick={onToggle} title="关闭滚动吐槽">
        ×
      </button>
    </div>
  );
};
