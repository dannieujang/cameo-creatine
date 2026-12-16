"use client";

import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { useEffect, useState } from "react";

const PRESETS = [90, 120, 180];

export function RestTimer() {
  const [duration, setDuration] = useState(120);
  const [remaining, setRemaining] = useState(120);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running]);

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const formatted = `${mins}:${String(secs).padStart(2, "0")}`;
  const pct = duration > 0 ? Math.round((remaining / duration) * 100) : 0;

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              remaining === 0
                ? "bg-emerald-400 text-zinc-950"
                : "bg-emerald-400/15 text-emerald-400"
            }`}
          >
            <Timer className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Rest Timer
            </p>
            <p
              className={`font-mono text-xl font-extrabold ${
                remaining === 0 ? "text-emerald-300" : "text-white"
              }`}
            >
              {remaining === 0 ? "GO!" : formatted}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {PRESETS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => {
                setDuration(sec);
                setRemaining(sec);
                setRunning(false);
              }}
              className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
                duration === sec
                  ? "bg-zinc-700 text-white"
                  : "bg-zinc-950 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {sec}s
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              if (remaining === 0) setRemaining(duration);
              setRunning((r) => !r);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-300"
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? "Pause" : "Start"}
          </button>
          <button
            type="button"
            aria-label="Reset rest timer"
            onClick={() => {
              setRunning(false);
              setRemaining(duration);
            }}
            className="rounded-xl border border-zinc-700 p-1.5 text-zinc-300 hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className="h-full rounded-full bg-emerald-400 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
