import React, { useCallback, useEffect, useRef, useState } from 'react';
import { playError } from '../utils/sound';

interface JAccountPageProps {
  studentId: string;
  isKickout: boolean;
  sessionDropped?: boolean;
  loginError?: string | null;
  onLogin: () => void;
}

const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCaptchaCode(len = 4): string {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += CAPTCHA_CHARS[Math.floor(Math.random() * CAPTCHA_CHARS.length)];
  }
  return out;
}

function drawCaptcha(canvas: HTMLCanvasElement, code: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;

  ctx.fillStyle = '#f3f5f8';
  ctx.fillRect(0, 0, width, height);

  // subtle noise dots
  for (let i = 0; i < 48; i += 1) {
    ctx.fillStyle = `rgba(${100 + Math.random() * 100}, ${100 + Math.random() * 100}, ${100 + Math.random() * 100}, 0.45)`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // interference lines
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = `rgba(${70 + Math.random() * 120}, ${70 + Math.random() * 120}, ${70 + Math.random() * 120}, 0.55)`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.random() * width * 0.4, Math.random() * height);
    ctx.bezierCurveTo(
      width * 0.35,
      Math.random() * height,
      width * 0.65,
      Math.random() * height,
      width * 0.6 + Math.random() * width * 0.4,
      Math.random() * height
    );
    ctx.stroke();
  }

  // rotated characters
  const colors = ['#1f2937', '#8b1e24', '#1d4ed8', '#065f46', '#7c2d12'];
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const x = 18 + i * 24 + (Math.random() * 4 - 2);
    const y = height / 2 + (Math.random() * 6 - 3);
    const angle = (Math.random() * 34 - 17) * (Math.PI / 180);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.font = `bold ${20 + Math.floor(Math.random() * 4)}px Georgia, Consolas, monospace`;
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }
}

export const JAccountPage: React.FC<JAccountPageProps> = ({
  studentId,
  isKickout,
  sessionDropped = false,
  loginError = null,
  onLogin,
}) => {
  const [captcha, setCaptcha] = useState<string>(() => generateCaptchaCode(4));
  const [captchaInput, setCaptchaInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const refreshCaptcha = useCallback(() => {
    setCaptcha(generateCaptchaCode(4));
    setCaptchaInput('');
  }, []);

  useEffect(() => {
    if (canvasRef.current) {
      drawCaptcha(canvasRef.current, captcha);
    }
  }, [captcha]);

  const handleSubmit = () => {
    if (captchaInput.trim().toLowerCase() !== captcha.toLowerCase()) {
      playError();
      setLocalError('验证码错误，请重新输入。');
      refreshCaptcha();
      inputRef.current?.focus();
      return;
    }
    setLocalError(null);
    onLogin();
  };

  const alertMessage = localError
    ? localError
    : loginError
    ? loginError
    : isKickout
    ? '您的账号已在其他浏览器或标签页登录，当前会话已失效，请重新登录。'
    : sessionDropped
    ? '当前登录会话已失效或与服务器连接中断，请重新登录。'
    : null;

  return (
    <div className="ja-shell">
      <div className="ja-topbar">
        <span className="ja-brand">海上浇透大学教学信息服务网</span>
      </div>
      <div className="ja-main">
        <div className="ja-card">
          <div className="ja-title">登录 Login</div>
          {alertMessage && <div className="ja-kickout">{alertMessage}</div>}
          <div className="ja-field">
            <input type="text" value={studentId} readOnly aria-label="用户名" />
          </div>
          <div className="ja-field">
            <input type="password" value="••••••••••" readOnly aria-label="密码" />
          </div>
          <div className="ja-field ja-captcha-row">
            <input
              ref={inputRef}
              type="text"
              value={captchaInput}
              maxLength={4}
              placeholder="请输入验证码"
              aria-label="验证码"
              onChange={(e) => {
                setCaptchaInput(e.target.value);
                if (localError) setLocalError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmit();
              }}
            />
            <canvas
              ref={canvasRef}
              width={110}
              height={36}
              className="ja-captcha-canvas"
              title="点击刷新验证码"
              onClick={refreshCaptcha}
            />
            <button
              type="button"
              className="ja-captcha-refresh"
              onClick={refreshCaptcha}
              title="换一张"
            >
              换一张
            </button>
          </div>
          <button type="button" className="ja-btn-primary" onClick={handleSubmit}>
            登 录
          </button>
          <div className="ja-divider">或</div>
          <button type="button" className="ja-btn-jaccount" onClick={handleSubmit}>
            通过jAccount登录
          </button>
        </div>
      </div>
    </div>
  );
};
