"use client";

import { useState } from "react";
import type { DraftSyncSnapshot, SaveState } from "@/lib/blog/draft-sync";
import { DRAFTS_DIR, type DraftStorageKind } from "@/lib/blog/write-draft";

export const secondaryButtonClass =
  "rounded-full border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition-colors hover:border-[#5b8def]/40 hover:text-[#5b8def] disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200";

const smallButtonClass =
  "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50";

function formatTime(iso: string, withDate = false) {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return "";
  const sameDay = date.toDateString() === new Date().toDateString();
  return date.toLocaleString("ko-KR", {
    ...(withDate || !sameDay ? { month: "short", day: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function describeSaveState(save: SaveState) {
  switch (save.status) {
    case "idle":
      return "새 초안";
    case "pending":
      return "저장 대기 중";
    case "saving":
      return "저장 중…";
    case "saved":
      return `초안 저장 ${formatTime(save.at)}`.trim();
    case "error":
      return "저장 실패";
  }
}

export function DraftPanel({
  storage,
  snapshot,
  busy,
  actionError,
  onOpen,
  onDelete,
  onSave,
  onSaveCopy,
  onDiscard,
}: {
  storage: DraftStorageKind;
  snapshot: DraftSyncSnapshot;
  busy: boolean;
  actionError: string | null;
  onOpen: (id: string | null) => void;
  onDelete: (id: string) => void;
  onSave: () => void;
  onSaveCopy: () => void;
  onDiscard: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const { drafts, activeId, save, notice } = snapshot;
  const active = drafts.find((item) => item.id === activeId);
  const location = storage === "github" ? `GitHub ${DRAFTS_DIR}` : DRAFTS_DIR;

  return (
    <section
      aria-label="초안 관리"
      className="rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-[0_10px_30px_rgba(15,23,42,0.06)] dark:border-zinc-800 dark:bg-[#12151c] dark:shadow-[0_12px_32px_rgba(0,0,0,0.28)]"
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded((value) => !value);
            setConfirming(null);
          }}
          className={secondaryButtonClass}
        >
          초안 목록 {drafts.length} {expanded ? "▴" : "▾"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setExpanded(false);
            onOpen(null);
          }}
          className={secondaryButtonClass}
        >
          새 초안
        </button>
        <p
          className="min-w-0 flex-1 basis-40 truncate text-xs text-zinc-400"
          title={active ? `${location}/${active.id}.mdx` : location}
        >
          {active ? `${location}/${active.id}.mdx` : location}
        </p>
      </div>

      {expanded ? (
        drafts.length > 0 ? (
          <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto border-t border-zinc-200/80 pt-3 dark:border-zinc-800">
            {drafts.map((item) => {
              const title = item.draft.title.trim() || "제목 없음";
              const selected = item.id === activeId;
              return (
                <li
                  key={item.id}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 ${
                    selected
                      ? "bg-[#e8f0fe] dark:bg-[rgba(91,141,239,0.16)]"
                      : "hover:bg-zinc-50 dark:hover:bg-zinc-900"
                  }`}
                >
                  <button
                    type="button"
                    disabled={busy}
                    aria-current={selected ? "true" : undefined}
                    onClick={() => {
                      setExpanded(false);
                      if (!selected) onOpen(item.id);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-sm font-medium text-zinc-800 dark:text-zinc-100">
                      {title}
                    </span>
                    <span className="block text-xs text-zinc-400">
                      {formatTime(item.updatedAt, true)}
                    </span>
                  </button>
                  {confirming === item.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setConfirming(null);
                          onDelete(item.id);
                        }}
                        className={`${smallButtonClass} bg-red-600 text-white hover:bg-red-700`}
                      >
                        정말 삭제
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirming(null)}
                        className={`${smallButtonClass} text-zinc-500`}
                      >
                        취소
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`${title} 삭제`}
                      onClick={() => setConfirming(item.id)}
                      className={`${smallButtonClass} text-zinc-400 hover:text-red-600`}
                    >
                      삭제
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 border-t border-zinc-200/80 px-1 pt-3 text-sm text-zinc-400 dark:border-zinc-800">
            저장된 초안이 없습니다. 글을 쓰기 시작하면 자동으로 저장됩니다.
          </p>
        )
      ) : null}

      {notice ? (
        <p role="status" className="mt-3 px-1 text-sm text-[#5b8def]">
          {notice}
        </p>
      ) : null}

      {save.status === "error" ? (
        <div
          role="alert"
          className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
        >
          <p>
            {save.message} 작성 중인 내용은 이 브라우저에 보관되어 있습니다.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {save.conflict ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onSaveCopy}
                  className={secondaryButtonClass}
                >
                  사본으로 저장
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onDiscard}
                  className={secondaryButtonClass}
                >
                  내 변경 버리고 불러오기
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={onSave}
                className={secondaryButtonClass}
              >
                다시 저장
              </button>
            )}
          </div>
        </div>
      ) : null}

      {actionError ? (
        <p
          role="alert"
          className="mt-3 px-1 text-sm text-red-600 dark:text-red-400"
        >
          {actionError}
        </p>
      ) : null}
    </section>
  );
}
