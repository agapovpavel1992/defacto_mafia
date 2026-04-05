"use client";

import { useEffect, useState } from "react";

export default function Timer({ endsAt }: { endsAt?: number }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const tick = () => {
      if (!endsAt) return setSeconds(0);
      const diff = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSeconds(diff);
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [endsAt]);

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return <div className="timer">{mm}:{ss}</div>;
}
