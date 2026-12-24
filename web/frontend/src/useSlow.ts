import { useEffect, useState } from "react";

/** True once something has been loading for longer than the delay. */
export function useSlow(loading: boolean, delayMs = 4000): boolean {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!loading) {
      return;
    }

    const timer = window.setTimeout(() => setSlow(true), delayMs);

    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [loading, delayMs]);

  return loading && slow;
}