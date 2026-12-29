import React from 'react';

interface JAccountPageProps {
  studentId: string;
  isKickout: boolean;
  onLogin: () => void;
}

export const JAccountPage: React.FC<JAccountPageProps> = ({ studentId, isKickout, onLogin }) => {
  return (
    <div className="ja-shell">
      <div className="ja-topbar">
        <span className="ja-brand">海上浇透大学教学信息服务网</span>
      </div>
      <div className="ja-main">
        <div className="ja-card">
          <div className="ja-title">登录 Login</div>
          {isKickout && (
            <div className="ja-kickout">
              您的账号已在其他浏览器或标签页登录，当前会话已失效，请重新登录。
            </div>
          )}
          <div className="ja-field">
            <input type="text" value={studentId} readOnly aria-label="用户名" />
          </div>
          <div className="ja-field">
            <input type="password" value="••••••••••" readOnly aria-label="密码" />
          </div>
          <button type="button" className="ja-btn-primary" onClick={onLogin}>
            登 录
          </button>
          <div className="ja-divider">或</div>
          <button type="button" className="ja-btn-jaccount" onClick={onLogin}>
            通过jAccount登录
          </button>
        </div>
      </div>
    </div>
  );
};
