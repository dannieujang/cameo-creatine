"use client";

import { RotateCcw, X } from "lucide-react";

export interface ToastMessage {
  id: number;
  text: string;
  tone?: "default" | "success" | "error";
  undoLabel?: string;
  onUndo?: () => void | Promise<void>;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  const toneStyle =
    toast.tone === "error"
      ? "border-rose-500/40 bg-rose-950/95 text-rose-100"
      : toast.tone === "success"
        ? "border-emerald-500/40 bg-emerald-950/95 text-emerald-100"
        : "border-zinc-700 bg-zinc-900/95 text-zinc-100";

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-md"
    >
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur ${toneStyle}`}
      >
        <p className="text-sm font-medium">{toast.text}</p>
        <div className="flex shrink-0 items-center gap-2">
          {toast.onUndo && (
            <button
              type="button"
              onClick={async () => {
                await toast.onUndo?.();
                onDismiss();
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 text-xs font-bold text-zinc-950 transition hover:bg-emerald-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {toast.undoLabel ?? "Undo"}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="rounded-md p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
