interface FocusTimerProps {
  elapsed?: number;
  duration?: number;
}

export function FocusTimer({ elapsed = 0, duration = 0 }: FocusTimerProps) {
  const progress = duration > 0 ? Math.min(elapsed / (duration * 60 * 1000), 1) : 0;
  const remainingMin = Math.max(0, Math.ceil((duration * 60 - elapsed / 1000) / 60));
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);

  return (
    <div className="focus-timer">
      <svg width="100" height="100" viewBox="0 0 100 100">
        <circle
          cx="50" cy="50" r={radius}
          fill="none" stroke="#e0e0e0" strokeWidth="6"
        />
        <circle
          cx="50" cy="50" r={radius}
          fill="none" stroke="#ff6b6b" strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div className="focus-time">{remainingMin}分钟</div>
      {duration === 0 && <p className="empty">暂无专注会话</p>}
    </div>
  );
}
