import React from 'react';

export const TUTORIAL_STEPS = [
  {
    title: '1 / 4 · 浏览器三个标签页',
    content: '顶部切换「自主选课」「SJTU选课社区」「上海交通大学教务处」三个原生标签页。点「+」新开第二个选课标签会触发真实的 kickout=1 互踢下线。',
  },
  {
    title: '2 / 4 · 先查评价再选课',
    content: '选课界面本身完全纯净，请切到「SJTU选课社区」标签页搜索老师或课程名查看评分和评价。',
  },
  {
    title: '3 / 4 · 右侧选课信息抽屉',
    content: '点击选课页面右侧竖条「选课信息」可查看已选列表、学分和个人黑白打印课表。',
  },
  {
    title: '4 / 4 · 底部任务栏推进时间',
    content: '所有阶段推进按钮均放在底部任务栏左侧，确保网页内部干净拟真。按 F12 或点地址栏右侧 </> 可打开开发者工具。',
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
