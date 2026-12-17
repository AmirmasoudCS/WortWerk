import { useEffect, useState } from "react";

type Props = {
  seconds: number;
  onEnd: () => void;
};

function formatLeft(seconds: number): string {
  if (seconds < 60) {
    return `${seconds}s`;
  }

  const minutes = Math.floor(seconds / 60);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);

  return [days && `${days}d`, (days || hours) && `${hours}h`, `${minutes % 60}m`]
    .filter(Boolean)
    .join(" ");
}

/** Time left, redrawn each minute and each second during the last minute. */
export default function Countdown({ seconds, onEnd }: Props) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    const end = Date.now() + seconds * 1000;
    let timer = 0;

    function tick() {
      const ms = Math.max(0, end - Date.now());

      setLeft(Math.floor(ms / 1000));

      if (ms === 0) {
        onEnd();
        return;
      }

      // Wake up just after the shown value changes.
      const step = ms >= 60_000 ? 60_000 : 1000;
      timer = window.setTimeout(tick, (ms % step) + 1);
    }

    tick();

    return () => window.clearTimeout(timer);
  }, [seconds, onEnd]);

  return <span>{formatLeft(left)} left</span>;
}