"use client";

import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import dynamic from "next/dynamic";
import { BlogPostHeader } from "@/components/blog/blog-post-header";
import {
  DraftPanel,
  describeSaveState,
  secondaryButtonClass,
} from "@/components/blog/write/draft-panel";
import { MarkdownPreview } from "@/components/blog/write/markdown-preview";
import type { WysiwygMarkdownEditorHandle } from "@/components/blog/write/wysiwyg-markdown-editor";
import { SafeImage } from "@/components/ui/safe-image";
import { inferCategory, normalizeTags } from "@/lib/blog/category";
import {
  DraftSync,
  draftErrorMessage,
  readDraftBackups,
  type DraftSyncSnapshot,
} from "@/lib/blog/draft-sync";
import type { BlogPost } from "@/lib/blog/types";
import {
  createDefaultWriteDraft,
  isSameDraft,
  type DraftStorageKind,
  parseTagList,
  readStoredWriteDraft,
  serializeWriteDraft,
  slugifyTitle,
  storeWriteDraft,
  type WriteDraft,
} from "@/lib/blog/write-draft";
import {
  matchWriteShortcut,
  writeShortcutHints,
  type InsertKind,
} from "@/lib/blog/write-shortcuts";
import {
  collectImageFiles,
  imageAltFromFile,
  uploadBlogImage,
} from "@/lib/blog/write-image-upload";

const WysiwygMarkdownEditor = dynamic(
  () =>
    import("@/components/blog/write/wysiwyg-markdown-editor").then(
      (mod) => mod.WysiwygMarkdownEditor,
    ),
  {
    ssr: false,
    loading: () => (
      <p className="py-10 text-sm text-zinc-400">편집기를 불러오는 중…</p>
    ),
  },
);

type ViewMode = "unified" | "editor" | "preview";

const HISTORY_LIMIT = 80;
const HISTORY_COALESCE_MS = 450;

const toolbar: { kind: InsertKind; label: string }[] = [
  { kind: "h2", label: "H2" },
  { kind: "h3", label: "H3" },
  { kind: "bold", label: "굵게" },
  { kind: "italic", label: "기울임" },
  { kind: "underline", label: "밑줄" },
  { kind: "mark", label: "형광" },
  { kind: "strike", label: "취소선" },
  { kind: "sub", label: "아래첨자" },
  { kind: "sup", label: "위첨자" },
  { kind: "kbd", label: "키" },
  { kind: "small", label: "작은글" },
  { kind: "quote", label: "인용" },
  { kind: "ul", label: "목록" },
  { kind: "ol", label: "번호" },
  { kind: "code", label: "코드" },
  { kind: "fence", label: "블록" },
  { kind: "link", label: "링크" },
  { kind: "hr", label: "구분선" },
  { kind: "table", label: "표" },
];

function applyInsert(
  value: string,
  start: number,
  end: number,
  kind: InsertKind,
) {
  const selected = value.slice(start, end);
  const before = value.slice(0, start);
  const after = value.slice(end);

  const wrap = (prefix: string, suffix = prefix, fallback = "텍스트") => {
    const inner = selected || fallback;
    const next = `${before}${prefix}${inner}${suffix}${after}`;
    return {
      next,
      selectStart: start + prefix.length,
      selectEnd: start + prefix.length + inner.length,
    };
  };

  const linePrefix = (prefix: string, fallback: string) => {
    const inner = selected || fallback;
    const block = inner
      .split("\n")
      .map((line) => `${prefix}${line}`)
      .join("\n");
    const needsBreak = before.length > 0 && !before.endsWith("\n") ? "\n" : "";
    const next = `${before}${needsBreak}${block}${after}`;
    const selectStart = start + needsBreak.length;
    return {
      next,
      selectStart,
      selectEnd: selectStart + block.length,
    };
  };

  switch (kind) {
    case "h2":
      return linePrefix("## ", "섹션 제목");
    case "h3":
      return linePrefix("### ", "소제목");
    case "bold":
      return wrap("**");
    case "italic":
      return wrap("*");
    case "strike":
      return wrap("~~");
    case "underline":
      return wrap("<u>", "</u>");
    case "mark":
      return wrap("<mark>", "</mark>");
    case "sub":
      return wrap("<sub>", "</sub>");
    case "sup":
      return wrap("<sup>", "</sup>");
    case "kbd":
      return wrap("<kbd>", "</kbd>", "Ctrl");
    case "small":
      return wrap("<small>", "</small>");
    case "quote":
      return linePrefix("> ", "인용문");
    case "ul":
      return linePrefix("- ", "항목");
    case "ol":
      return linePrefix("1. ", "항목");
    case "code":
      return wrap("`", "`", "code");
    case "fence": {
      const inner = selected || "코드";
      const block = `\`\`\`tsx\n${inner}\n\`\`\``;
      const needsBreak =
        before.length > 0 && !before.endsWith("\n") ? "\n" : "";
      const next = `${before}${needsBreak}${block}${after}`;
      const selectStart = start + needsBreak.length + 6;
      return {
        next,
        selectStart,
        selectEnd: selectStart + inner.length,
      };
    }
    case "link":
      return wrap("[", "](https://)", "링크 텍스트");
    case "hr": {
      const block = "\n\n---\n\n";
      const next = `${before}${block}${after}`;
      return {
        next,
        selectStart: start + block.length,
        selectEnd: start + block.length,
      };
    }
    case "table": {
      const block =
        "\n\n| 항목 | 설명 |\n| --- | --- |\n| 내용 | 내용을 입력하세요 |\n\n";
      const next = `${before}${block}${after}`;
      return {
        next,
        selectStart: start + block.length,
        selectEnd: start + block.length,
      };
    }
  }
}

function downloadDraft(draft: WriteDraft) {
  const slug = draft.slug.trim() || slugifyTitle(draft.title);
  const blob = new Blob([serializeWriteDraft(draft)], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slug}.mdx`;
  anchor.click();
  URL.revokeObjectURL(url);
}

const storageDescriptions: Record<DraftStorageKind, string> = {
  local: "초안은 이 컴퓨터의 content/drafts 폴더에 자동으로 저장됩니다.",
  github: "초안은 비공개 GitHub 저장소에 자동으로 저장됩니다.",
  none: "초안 저장소가 연결되지 않아 이 브라우저에만 저장됩니다.",
};

export function BlogWriteStudio({ storage }: { storage: DraftStorageKind }) {
  const studioRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editorRef = useRef<WysiwygMarkdownEditorHandle>(null);
  const draftRef = useRef<WriteDraft | null>(null);
  const historyRef = useRef<WriteDraft[]>([]);
  const historyIndexRef = useRef(0);
  const applyingHistoryRef = useRef(false);
  const lastHistoryAtRef = useRef(0);
  const [draft, setDraft] = useState<WriteDraft | null>(null);
  const [view, setView] = useState<ViewMode>("unified");
  const [copied, setCopied] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const deferredBody = useDeferredValue(draft?.body ?? "");
  const pendingShortcutRef = useRef<InsertKind | null>(null);
  const syncRef = useRef<DraftSync | null>(null);
  const sessionRef = useRef(0);
  const [session, setSession] = useState(0);
  const [snapshot, setSnapshot] = useState<DraftSyncSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const showDraft = (next: WriteDraft) => {
    // 이전 편집기가 닫히며 보내는 내용이 새 초안에 섞이지 않게 한다.
    sessionRef.current += 1;
    setSession(sessionRef.current);
    historyRef.current = [next];
    historyIndexRef.current = 0;
    lastHistoryAtRef.current = 0;
    draftRef.current = next;
    setDraft(next);
    setUploadStatus(null);
    setUploadError(null);
  };

  useEffect(() => {
    if (storage === "none") {
      showDraft(readStoredWriteDraft() ?? createDefaultWriteDraft());
      return;
    }
    let cancelled = false;
    const sync = new DraftSync(storage, (next) => {
      if (!cancelled) setSnapshot(next);
    });
    syncRef.current = sync;
    sync.load().then(
      (initial) => {
        if (!cancelled) showDraft(initial);
      },
      (error: unknown) => {
        if (!cancelled) setLoadError(draftErrorMessage(error));
      },
    );
    return () => {
      cancelled = true;
      // 편집기가 닫히며 보내는 마지막 내용도 받을 수 있게 참조를 남긴다.
      sync.dispose();
    };
  }, [storage, loadAttempt]);

  const pushHistory = (next: WriteDraft) => {
    if (applyingHistoryRef.current) return;
    const now = Date.now();
    const history = historyRef.current.slice(0, historyIndexRef.current + 1);
    const coalesce =
      history.length > 1 &&
      now - lastHistoryAtRef.current < HISTORY_COALESCE_MS;

    if (coalesce) {
      history[history.length - 1] = next;
    } else {
      history.push(next);
      if (history.length > HISTORY_LIMIT) history.shift();
    }

    historyRef.current = history;
    historyIndexRef.current = history.length - 1;
    lastHistoryAtRef.current = now;
  };

  const restoreHistory = (direction: "undo" | "redo") => {
    const history = historyRef.current;
    const nextIndex =
      direction === "undo"
        ? historyIndexRef.current - 1
        : historyIndexRef.current + 1;
    const snapshot = history[nextIndex];
    if (!snapshot) return;

    applyingHistoryRef.current = true;
    historyIndexRef.current = nextIndex;
    lastHistoryAtRef.current = 0;
    draftRef.current = snapshot;
    syncRef.current?.update(snapshot);
    setDraft(snapshot);
    requestAnimationFrame(() => {
      applyingHistoryRef.current = false;
    });
  };

  const commitDraft = (next: WriteDraft) => {
    const current = draftRef.current;
    draftRef.current = next;
    pushHistory(next);
    if (!current || !isSameDraft(current, next)) syncRef.current?.update(next);
    setDraft(next);
  };

  const flushEditorBody = () => {
    const current = draftRef.current;
    if (!current) return current;
    const markdown = editorRef.current?.flush() ?? null;
    const latest = draftRef.current ?? current;
    if (markdown == null || markdown === latest.body) return latest;
    const next = { ...latest, body: markdown };
    commitDraft(next);
    return next;
  };

  const saveDraftNow = () => {
    flushEditorBody();
    setActionError(null);
    void syncRef.current?.flush({ create: true });
  };

  const runDraftAction = async (
    action: (sync: DraftSync) => Promise<WriteDraft | null>,
  ) => {
    const sync = syncRef.current;
    if (!sync || busy) return;
    flushEditorBody();
    setBusy(true);
    setActionError(null);
    try {
      const next = await action(sync);
      if (next) showDraft(next);
    } catch (error) {
      setActionError(draftErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    const current = flushEditorBody();
    if (storage === "none" && current) storeWriteDraft(current);
    setBusy(true);
    setActionError(null);
    try {
      if (syncRef.current && !(await syncRef.current.flush())) {
        setActionError(
          "초안을 저장하지 못해 로그아웃하지 않았습니다. 먼저 저장 문제를 해결해 주세요.",
        );
        setBusy(false);
        return;
      }
      const response = await fetch("/api/blog/write-auth", {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("logout failed");
      window.location.reload();
    } catch {
      setActionError("로그아웃하지 못했습니다. 다시 시도해 주세요.");
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!draft || storage !== "none") return;
    const timer = window.setTimeout(() => {
      storeWriteDraft(draft);
      setSavedAt(
        new Date().toLocaleTimeString("ko-KR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draft, storage]);

  useEffect(() => {
    const saveNow = () => {
      const current = draftRef.current;
      if (!current) return;
      const markdown = editorRef.current?.flush() ?? current.body;
      const latest = draftRef.current ?? current;
      const next =
        markdown === latest.body ? latest : { ...latest, body: markdown };
      draftRef.current = next;
      if (storage === "none") {
        storeWriteDraft(next);
        return;
      }
      const sync = syncRef.current;
      if (!sync) return;
      if (!isSameDraft(latest, next)) {
        sync.update(next);
        setDraft(next);
      }
      void sync.flush({ keepalive: true });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") saveNow();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (storage === "none" || !(event.ctrlKey || event.metaKey)) return;
      if (
        event.shiftKey ||
        event.altKey ||
        (event.code !== "KeyS" && event.key.toLowerCase() !== "s")
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      editorRef.current?.flush();
      setActionError(null);
      void syncRef.current?.flush({ create: true });
    };

    window.addEventListener("pagehide", saveNow);
    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", saveNow);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [storage]);

  const tags = useMemo(
    () => normalizeTags(parseTagList(draft?.tags ?? "")),
    [draft?.tags],
  );
  const previewPost: BlogPost | null = draft
    ? {
        slug: draft.slug.trim() || slugifyTitle(draft.title),
        title: draft.title.trim() || "글 제목을 입력하세요",
        description: draft.description.trim() || "글 설명을 입력하세요",
        tags,
        cover: draft.cover.trim() || undefined,
        category: inferCategory(tags),
        publishedAt: draft.date,
        body: deferredBody,
      }
    : null;

  const update = <K extends keyof WriteDraft>(key: K, value: WriteDraft[K]) => {
    const prev = draftRef.current;
    if (!prev || session !== sessionRef.current || prev[key] === value) return;
    commitDraft({ ...prev, [key]: value });
  };

  const patchBody = (updater: (body: string) => string) => {
    const prev = draftRef.current;
    if (!prev || session !== sessionRef.current) return;
    const nextBody = updater(prev.body);
    if (nextBody === prev.body) return;
    commitDraft({ ...prev, body: nextBody });
  };

  const insertMarkdown = (kind: InsertKind) => {
    const textarea = textareaRef.current;
    if (!draft) return;
    const start = textarea?.selectionStart ?? draft.body.length;
    const end = textarea?.selectionEnd ?? draft.body.length;
    const result = applyInsert(draft.body, start, end, kind);
    update("body", result.next);
    requestAnimationFrame(() => {
      const node = textareaRef.current;
      if (!node) return;
      node.focus();
      node.setSelectionRange(result.selectStart, result.selectEnd);
    });
  };

  const handleShortcut = (event: ReactKeyboardEvent | KeyboardEvent) => {
    const action = matchWriteShortcut(event);
    if (!action) return;

    const target = event.target as HTMLElement | null;
    const inBody = target === textareaRef.current;
    const inWysiwyg = Boolean(
      target?.closest(".jinlog-wysiwyg, .milkdown, .ProseMirror"),
    );
    const inStudio = Boolean(
      studioRef.current && target && studioRef.current.contains(target),
    );
    if (!inStudio) return;
    if (inWysiwyg) return;

    event.preventDefault();

    if (action === "undo" || action === "redo") {
      restoreHistory(action);
      return;
    }

    if (view === "preview") {
      flushEditorBody();
      setView("editor");
    }

    if (!inBody) {
      pendingShortcutRef.current = action;
      return;
    }
    insertMarkdown(action);
  };

  useEffect(() => {
    const action = pendingShortcutRef.current;
    if (!action) return;
    const node = textareaRef.current;
    if (!node) return;
    pendingShortcutRef.current = null;
    node.focus();
    insertMarkdown(action);
  });

  const copyMdx = async () => {
    const current = flushEditorBody() ?? draft;
    if (!current) return;
    await navigator.clipboard.writeText(serializeWriteDraft(current));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const downloadMdx = () => {
    const current = flushEditorBody() ?? draft;
    if (current) downloadDraft(current);
  };

  const changeView = (next: ViewMode) => {
    flushEditorBody();
    setView(next);
  };

  const insertUploadedImages = async (
    files: File[],
    start: number,
    end: number,
  ) => {
    if (!draft || files.length === 0) return;

    const slug = draft.slug.trim() || slugifyTitle(draft.title);
    const jobs = files.map((file) => ({
      file,
      token: `[[이미지 업로드 중 ${crypto.randomUUID().slice(0, 8)}]]`,
    }));
    const insertion = jobs.map((job) => job.token).join("");

    patchBody(
      (body) => `${body.slice(0, start)}${insertion}${body.slice(end)}`,
    );
    setUploadError(null);
    setUploadStatus(
      jobs.length > 1
        ? `이미지 ${jobs.length}장 업로드 중…`
        : "이미지 업로드 중…",
    );

    requestAnimationFrame(() => {
      const node = textareaRef.current;
      if (!node) return;
      const cursor = start + insertion.length;
      node.focus();
      node.setSelectionRange(cursor, cursor);
    });

    let failed = 0;
    for (const job of jobs) {
      try {
        const uploaded = await uploadBlogImage(job.file, slug);
        const markdown = `![${imageAltFromFile(job.file)}](${uploaded.url})`;
        patchBody((body) => body.replace(job.token, markdown));
      } catch (error) {
        failed += 1;
        patchBody((body) => body.replace(job.token, ""));
        setUploadError(
          error instanceof Error
            ? error.message
            : "이미지를 저장하지 못했습니다.",
        );
      }
    }

    setUploadStatus(
      failed === 0
        ? jobs.length > 1
          ? `이미지 ${jobs.length}장을 저장했습니다.`
          : "이미지를 저장했습니다."
        : null,
    );
  };

  const handleBodyPaste = (event: ReactClipboardEvent<HTMLTextAreaElement>) => {
    const files = collectImageFiles(event.clipboardData);
    if (files.length === 0) return;
    event.preventDefault();
    void insertUploadedImages(
      files,
      event.currentTarget.selectionStart,
      event.currentTarget.selectionEnd,
    );
  };

  const handleBodyDragOver = (event: ReactDragEvent<HTMLTextAreaElement>) => {
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDragging(true);
  };

  const handleBodyDragLeave = () => {
    setDragging(false);
  };

  const handleBodyDrop = (event: ReactDragEvent<HTMLTextAreaElement>) => {
    const files = collectImageFiles(event.dataTransfer);
    setDragging(false);
    if (files.length === 0) return;
    event.preventDefault();
    void insertUploadedImages(
      files,
      event.currentTarget.selectionStart,
      event.currentTarget.selectionEnd,
    );
  };

  if (loadError) {
    const legacy = readStoredWriteDraft();
    const kept = [
      ...readDraftBackups().map((backup) => backup.draft),
      ...(legacy ? [legacy] : []),
    ];
    return (
      <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-zinc-200/80 bg-white px-6 py-12 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:bg-[#12151c] dark:text-zinc-300">
        <p role="alert">{loadError}</p>
        {kept.length > 0 ? (
          <p className="text-zinc-500 dark:text-zinc-400">
            이 브라우저에 남아 있는 초안은 그대로 보관되어 있습니다.
          </p>
        ) : null}
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setLoadError(null);
              setLoadAttempt((value) => value + 1);
            }}
            className={secondaryButtonClass}
          >
            다시 시도
          </button>
          {kept.map((item, index) => (
            <button
              key={index}
              type="button"
              onClick={() => downloadDraft(item)}
              className={secondaryButtonClass}
            >
              {item.title.trim() || "제목 없음"} .mdx 받기
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!draft || !previewPost) {
    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-white px-4 py-16 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-[#12151c] dark:text-zinc-400">
        초안을 불러오는 중…
      </div>
    );
  }

  const studioWidth = view === "editor" ? "max-w-5xl" : "max-w-2xl";

  return (
    <div
      ref={studioRef}
      className={`mx-auto w-full space-y-6 ${studioWidth}`}
      onKeyDown={handleShortcut}
    >
      <div className="flex flex-col gap-4">
        <div>
          <div className="flex items-center justify-between">
            <p className="font-[family-name:var(--font-space-mono)] text-[0.72rem] tracking-[0.16em] text-[#5b8def] uppercase">
              Write
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={logout}
              className="text-xs text-zinc-400 transition-colors hover:text-[#5b8def] disabled:opacity-50"
            >
              로그아웃
            </button>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            글쓰기
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            통합뷰에서는 마크다운으로 글을 쓰면 바로 미리보기처럼 보이고, 그
            화면에서 이어서 고칠 수 있습니다. 필요하면 편집기나 미리보기로 바꿀
            수 있습니다. {storageDescriptions[storage]}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {snapshot ? (
            <button
              type="button"
              disabled={busy}
              onClick={saveDraftNow}
              title="Ctrl+S"
              className={secondaryButtonClass}
            >
              저장
            </button>
          ) : null}
          <button
            type="button"
            onClick={copyMdx}
            className={secondaryButtonClass}
          >
            {copied ? "복사됨" : "MDX 복사"}
          </button>
          <button
            type="button"
            onClick={downloadMdx}
            className="rounded-full bg-[#5b8def] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#4a7adf]"
          >
            .mdx 받기
          </button>
          <span aria-live="polite" className="ml-1 text-xs text-zinc-400">
            {snapshot
              ? describeSaveState(snapshot.save)
              : savedAt
                ? `초안 저장 ${savedAt}`
                : "초안 준비 중"}
          </span>
        </div>
      </div>

      {snapshot ? (
        <DraftPanel
          storage={storage}
          snapshot={snapshot}
          busy={busy}
          actionError={actionError}
          onOpen={(id) => void runDraftAction((sync) => sync.open(id))}
          onDelete={(id) => void runDraftAction((sync) => sync.remove(id))}
          onSave={saveDraftNow}
          onSaveCopy={() => void runDraftAction((sync) => sync.saveAsCopy())}
          onDiscard={() =>
            void runDraftAction((sync) => sync.discardAndReload())
          }
        />
      ) : (
        <div className="space-y-2 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <p>
            배포 환경에 <code>BLOG_DRAFTS_GITHUB_REPO</code>와{" "}
            <code>BLOG_DRAFTS_GITHUB_TOKEN</code>을 설정하면 초안과 이미지를
            서버에 저장할 수 있습니다.
          </p>
          {actionError ? <p role="alert">{actionError}</p> : null}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <PaneTab
          active={view === "unified"}
          onClick={() => changeView("unified")}
          label="통합뷰"
        />
        <PaneTab
          active={view === "editor"}
          onClick={() => changeView("editor")}
          label="편집기"
        />
        <PaneTab
          active={view === "preview"}
          onClick={() => changeView("preview")}
          label="미리보기"
        />
      </div>

      {view !== "preview" ? (
        <MetadataForm draft={draft} onChange={update} />
      ) : null}

      {view === "editor" ? (
        <EditorPane
          body={draft.body}
          dragging={dragging}
          uploadStatus={uploadStatus}
          uploadError={uploadError}
          textareaRef={textareaRef}
          onInsert={insertMarkdown}
          onChange={(value) => update("body", value)}
          onPaste={handleBodyPaste}
          onDragOver={handleBodyDragOver}
          onDragLeave={handleBodyDragLeave}
          onDrop={handleBodyDrop}
        />
      ) : null}

      {view === "preview" ? (
        <PreviewArticle post={previewPost} body={deferredBody} />
      ) : null}

      {view === "unified" ? (
        <article className="space-y-8">
          <BlogPostHeader post={previewPost} />
          {previewPost.cover ? <CoverImage post={previewPost} /> : null}
          {uploadStatus || uploadError ? (
            <p
              className={`text-sm ${
                uploadError
                  ? "text-red-600 dark:text-red-400"
                  : "text-zinc-500 dark:text-zinc-400"
              }`}
            >
              {uploadError ?? uploadStatus}
            </p>
          ) : null}
          <WysiwygMarkdownEditor
            key={session}
            ref={editorRef}
            value={draft.body}
            slug={previewPost.slug}
            onChange={(value) => update("body", value)}
            onUploadStatus={setUploadStatus}
            onUploadError={setUploadError}
          />
        </article>
      ) : null}
    </div>
  );
}

function MetadataForm({
  draft,
  onChange,
}: {
  draft: WriteDraft;
  onChange: <K extends keyof WriteDraft>(key: K, value: WriteDraft[K]) => void;
}) {
  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.06)] sm:p-5 dark:border-zinc-800 dark:bg-[#12151c] dark:shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
      <p className="mb-4 text-sm font-medium text-zinc-700 dark:text-zinc-200">
        글 정보
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="제목">
          <input
            value={draft.title}
            onChange={(event) => onChange("title", event.target.value)}
            placeholder="글 제목을 입력하세요"
            className={fieldClass}
          />
        </Field>
        <Field label="파일명(slug)">
          <input
            value={draft.slug}
            onChange={(event) => onChange("slug", event.target.value)}
            placeholder={slugifyTitle(draft.title)}
            className={fieldClass}
          />
        </Field>
        <Field label="설명" className="sm:col-span-2">
          <input
            value={draft.description}
            onChange={(event) => onChange("description", event.target.value)}
            placeholder="검색 결과에 노출될 요약을 입력하세요"
            className={fieldClass}
          />
        </Field>
        <Field label="날짜">
          <input
            type="date"
            value={draft.date}
            onChange={(event) => onChange("date", event.target.value)}
            className={fieldClass}
          />
        </Field>
        <Field label="태그">
          <input
            value={draft.tags}
            onChange={(event) => onChange("tags", event.target.value)}
            placeholder="react, nextjs"
            className={fieldClass}
          />
        </Field>
        <Field label="커버 이미지" className="sm:col-span-2">
          <input
            value={draft.cover}
            onChange={(event) => onChange("cover", event.target.value)}
            placeholder="/images/example/cover.webp 또는 https://"
            className={fieldClass}
          />
        </Field>
      </div>
      <label className="mt-3 inline-flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={draft.published}
          onChange={(event) => onChange("published", event.target.checked)}
          className="size-4 rounded border-zinc-300 text-[#5b8def]"
        />
        게시됨(published)
      </label>
    </section>
  );
}

function EditorPane({
  body,
  dragging,
  uploadStatus,
  uploadError,
  textareaRef,
  onInsert,
  onChange,
  onPaste,
  onDragOver,
  onDragLeave,
  onDrop,
  compact = false,
}: {
  body: string;
  dragging: boolean;
  uploadStatus: string | null;
  uploadError: string | null;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onInsert: (kind: InsertKind) => void;
  onChange: (value: string) => void;
  onPaste: (event: ReactClipboardEvent<HTMLTextAreaElement>) => void;
  onDragOver: (event: ReactDragEvent<HTMLTextAreaElement>) => void;
  onDragLeave: () => void;
  onDrop: (event: ReactDragEvent<HTMLTextAreaElement>) => void;
  compact?: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)] dark:border-zinc-800 dark:bg-[#12151c] dark:shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
      <div className="flex flex-wrap gap-1.5 border-b border-zinc-200/80 px-3 py-2.5 dark:border-zinc-800">
        {toolbar.map((item) => (
          <button
            key={item.kind}
            type="button"
            onClick={() => onInsert(item.kind)}
            className="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-[#e8f0fe] hover:text-[#5b8def] dark:text-zinc-300 dark:hover:bg-[rgba(91,141,239,0.16)] dark:hover:text-[#7ba3f5]"
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="border-b border-zinc-200/80 px-3 py-2 text-[0.7rem] leading-5 text-zinc-400 dark:border-zinc-800">
        {writeShortcutHints.join(" · ")} · 이미지 붙여넣기/드롭
      </p>
      {uploadStatus || uploadError ? (
        <p
          className={`border-b px-3 py-2 text-[0.75rem] leading-5 ${
            uploadError
              ? "border-red-200/80 text-red-600 dark:border-red-900/60 dark:text-red-400"
              : "border-zinc-200/80 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400"
          }`}
        >
          {uploadError ?? uploadStatus}
        </p>
      ) : null}
      <textarea
        ref={textareaRef}
        value={body}
        onChange={(event) => onChange(event.target.value)}
        onPaste={onPaste}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        spellCheck={false}
        className={`${compact ? "min-h-[50vh]" : "min-h-[70vh]"} w-full resize-y bg-transparent px-4 py-4 font-mono text-[0.86rem] leading-7 text-zinc-800 outline-none dark:text-zinc-100 ${
          dragging ? "bg-[#e8f0fe]/70 dark:bg-[rgba(91,141,239,0.12)]" : ""
        }`}
        placeholder="마크다운으로 본문을 작성하세요. 이미지는 붙여넣거나 끌어다 놓을 수 있습니다."
      />
    </section>
  );
}

function CoverImage({ post }: { post: BlogPost }) {
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-sm border border-zinc-200 dark:border-zinc-800">
      <SafeImage
        src={post.cover ?? ""}
        alt={`${post.title} 대표 이미지`}
        fill
        className="object-cover"
        sizes="(max-width: 768px) 100vw, 672px"
      />
    </div>
  );
}

function PreviewArticle({ post, body }: { post: BlogPost; body: string }) {
  return (
    <article className="space-y-8">
      <BlogPostHeader post={post} />
      {post.cover ? <CoverImage post={post} /> : null}
      <MarkdownPreview source={body} />
    </article>
  );
}

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-[#5b8def]/50 focus:bg-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-950";

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block space-y-1.5 ${className ?? ""}`}>
      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
        {label}
      </span>
      {children}
    </label>
  );
}

function PaneTab({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
        active
          ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
          : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
      }`}
    >
      {label}
    </button>
  );
}
