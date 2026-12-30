import React from 'react';

export const TUTORIAL_STEPS = [
  {
    title: '1 / 4 · 浏览器与多标签互踢',
    content: '顶部切换「自主选课」「SJTU选课社区」「海上浇透大学教务处」，支持前进/后退与锁图标查看站点信息。点「+」新开选课标签会触发 kickout=1 互踢下线。',
  },
  {
    title: '2 / 4 · 选课社区与教学班详情',
    content: '选课页保持纯净无评分，点击蓝色教学班号可看详情、点击「已选/容量」可排序；查评分分布、点赞与发点评请切到「SJTU选课社区」。',
  },
  {
    title: '3 / 4 · 右侧选课信息抽屉',
    content: '点击选课页面右侧竖条「选课信息」可查看已选列表、学分和个人黑白打印课表；刷新网页后回到开始页可恢复本地存档。',
  },
  {
    title: '4 / 4 · 任务栏与 F12 开发者工具',
    content: '阶段推进按钮放在底部任务栏左侧，右下角铃铛可回看历史通知；按 F12 或点地址栏 </> 可打开 Elements / Console / Network 三标签调试面板。',
  },
];

interface TutorialOverlayProps {
  step: number | null;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  step,
  onPrev,
  onNext,
  onClose,
}) => {
  if (step === null) return null;
  const item = TUTORIAL_STEPS[step];
  if (!item) return null;

  return (
    <div className="tutorial-toast">
      <div className="tutorial-toast-hdr">
        <strong>{item.title}</strong>
        <button type="button" className="tutorial-skip" onClick={onClose}>
          跳过
        </button>
      </div>
      <div className="tutorial-toast-body">{item.content}</div>
      <div className="tutorial-toast-ftr">
        {step > 0 ? (
          <button type="button" className="btn-zf-reset" onClick={onPrev}>
            上一步
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="btn-zf-query" onClick={onNext}>
          {step === TUTORIAL_STEPS.length - 1 ? '完成' : '下一步'}
        </button>
      </div>
    </div>
  );
};
