"use client";

import { Crepe } from "@milkdown/crepe";
import type { Ctx } from "@milkdown/kit/ctx";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import {
  createEditorAlignPlugins,
  isTextAlignActive,
  setTextAlign,
} from "@/lib/blog/editor-align";
import { loosenColumnsMarkdown } from "@/lib/blog/columns";
import { insertColumns } from "@/lib/blog/editor-columns";
import {
  createEditorEmbedPlugins,
  insertYoutube,
} from "@/lib/blog/editor-embeds";
import { uploadBlogImage } from "@/lib/blog/write-image-upload";
import "@milkdown/crepe/theme/common/style.css";
import "@milkdown/crepe/theme/frame.css";
import "./wysiwyg-markdown-editor.css";

export type WysiwygMarkdownEditorHandle = {
  flush: () => string | null;
};

type WysiwygMarkdownEditorProps = {
  value: string;
  slug: string;
  onChange: (value: string) => void;
  onUploadStatus?: (message: string | null) => void;
  onUploadError?: (message: string | null) => void;
};

const GALLERY_TWO_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M4 5h7v14H4V5zm9 0h7v14h-7V5z"/></svg>`;
const GALLERY_THREE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M3 5h5v14H3V5zm6.5 0h5v14h-5V5zM16 5h5v14h-5V5z"/></svg>`;
const YOUTUBE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M10 8.5v7l6-3.5-6-3.5zM4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11z"/></svg>`;
const ALIGN_LEFT_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M3 5h18v2H3V5zm0 4h12v2H3V9zm0 4h18v2H3v-2zm0 4h12v2H3v-2z"/></svg>`;
const ALIGN_CENTER_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M3 5h18v2H3V5zm3 4h12v2H6V9zm-3 4h18v2H3v-2zm3 4h12v2H6v-2z"/></svg>`;
const ALIGN_RIGHT_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M3 5h18v2H3V5zm6 4h12v2H9V9zm-6 4h18v2H3v-2zm6 4h12v2H9v-2z"/></svg>`;

function readMarkdown(crepe: Crepe | null) {
  if (!crepe) return null;
  try {
    return crepe.getMarkdown();
  } catch {
    return null;
  }
}

export const WysiwygMarkdownEditor = forwardRef<
  WysiwygMarkdownEditorHandle,
  WysiwygMarkdownEditorProps
>(function WysiwygMarkdownEditor(
  { value, slug, onChange, onUploadStatus, onUploadError },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const crepeRef = useRef<Crepe | null>(null);
  const valueRef = useRef(value);
  const slugRef = useRef(slug);
  const onChangeRef = useRef(onChange);
  const onUploadStatusRef = useRef(onUploadStatus);
  const onUploadErrorRef = useRef(onUploadError);
  const lastLocalMarkdownRef = useRef(value);
  const composingRef = useRef(false);
  const compositionBaseRef = useRef(value);
  const pendingHostValueRef = useRef<string | null>(null);
  // 고치지 않은 글은 편집기가 다시 쓴 마크다운 대신 원본을 돌려준다.
  const baselineRef = useRef<{ host: string; editor: string } | null>(null);

  const readCurrent = (crepe: Crepe | null) => {
    const markdown = readMarkdown(crepe);
    const baseline = baselineRef.current;
    if (markdown != null && baseline && markdown === baseline.editor) {
      return baseline.host;
    }
    return markdown;
  };

  const markBaseline = (crepe: Crepe, host: string) => {
    const editor = readMarkdown(crepe);
    baselineRef.current = editor == null ? null : { host, editor };
  };

  useEffect(() => {
    valueRef.current = value;
    slugRef.current = slug;
    onChangeRef.current = onChange;
    onUploadStatusRef.current = onUploadStatus;
    onUploadErrorRef.current = onUploadError;
  });

  const emitLocalMarkdown = (markdown: string) => {
    lastLocalMarkdownRef.current = markdown;
    if (markdown !== valueRef.current) {
      onChangeRef.current(markdown);
    }
  };

  const applyHostMarkdown = (markdown: string) => {
    const crepe = crepeRef.current;
    if (!crepe) return;
    const current = readMarkdown(crepe);
    const prepared = loosenColumnsMarkdown(markdown);
    if (current === markdown || current === prepared) {
      lastLocalMarkdownRef.current = current ?? prepared;
      markBaseline(crepe, markdown);
      return;
    }
    crepe.setMarkdown(prepared, { origin: "host" });
    lastLocalMarkdownRef.current = prepared;
    markBaseline(crepe, markdown);
  };

  const flush = () => {
    const markdown = readCurrent(crepeRef.current);
    if (markdown == null) return null;
    emitLocalMarkdown(markdown);
    return markdown;
  };

  useImperativeHandle(ref, () => ({ flush }));

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let cancelled = false;
    const crepe = new Crepe({
      root,
      defaultValue: loosenColumnsMarkdown(valueRef.current),
      preserveSource: true,
      ariaLabel: "본문",
      features: {
        [Crepe.Feature.Latex]: false,
        [Crepe.Feature.AI]: false,
        [Crepe.Feature.Frontmatter]: false,
      },
      featureConfigs: {
        [Crepe.Feature.Placeholder]: {
          text: "글을 쓰면 바로 미리보기처럼 보입니다. / 로 블록을 넣을 수 있습니다.",
        },
        [Crepe.Feature.ImageBlock]: {
          onUpload: async (file) => {
            onUploadErrorRef.current?.(null);
            onUploadStatusRef.current?.("이미지 업로드 중…");
            try {
              const uploaded = await uploadBlogImage(file, slugRef.current);
              onUploadStatusRef.current?.("이미지를 저장했습니다.");
              return uploaded.url;
            } catch (error) {
              const message =
                error instanceof Error
                  ? error.message
                  : "이미지를 저장하지 못했습니다.";
              onUploadStatusRef.current?.(null);
              onUploadErrorRef.current?.(message);
              throw error;
            }
          },
        },
        [Crepe.Feature.Toolbar]: {
          buildToolbar: (builder) => {
            builder
              .addGroup("align", "정렬")
              .addItem("align-left", {
                icon: ALIGN_LEFT_ICON,
                label: "왼쪽 정렬",
                active: (ctx: Ctx) => isTextAlignActive(ctx, "left"),
                onRun: (ctx: Ctx) => setTextAlign(ctx, "left"),
              })
              .addItem("align-center", {
                icon: ALIGN_CENTER_ICON,
                label: "가운데 정렬",
                active: (ctx: Ctx) => isTextAlignActive(ctx, "center"),
                onRun: (ctx: Ctx) => setTextAlign(ctx, "center"),
              })
              .addItem("align-right", {
                icon: ALIGN_RIGHT_ICON,
                label: "오른쪽 정렬",
                active: (ctx: Ctx) => isTextAlignActive(ctx, "right"),
                onRun: (ctx: Ctx) => setTextAlign(ctx, "right"),
              });
          },
        },
        [Crepe.Feature.BlockEdit]: {
          buildMenu: (builder) => {
            const advanced = builder.getGroup("advanced");
            advanced.addItem("columns-2", {
              label: "2열",
              icon: GALLERY_TWO_ICON,
              onRun: (ctx) => insertColumns(ctx, 2),
            });
            advanced.addItem("columns-3", {
              label: "3열",
              icon: GALLERY_THREE_ICON,
              onRun: (ctx) => insertColumns(ctx, 3),
            });
            advanced.addItem("youtube", {
              label: "유튜브",
              icon: YOUTUBE_ICON,
              onRun: (ctx) => insertYoutube(ctx),
            });
          },
        },
      },
    });

    crepe.editor.use(createEditorAlignPlugins());
    crepe.editor.use(createEditorEmbedPlugins());

    crepe.on((listener) => {
      listener.markdownUpdated((_ctx, markdown, _prev, info) => {
        if (
          info.origins.length > 0 &&
          info.origins.every((origin) => origin === "host")
        ) {
          return;
        }
        const baseline = baselineRef.current;
        emitLocalMarkdown(
          baseline && markdown === baseline.editor ? baseline.host : markdown,
        );
      });
    });

    const handleCompositionStart = () => {
      composingRef.current = true;
      compositionBaseRef.current = lastLocalMarkdownRef.current;
    };

    const handleCompositionEnd = () => {
      composingRef.current = false;
      const markdown = readCurrent(crepeRef.current);
      if (markdown != null) emitLocalMarkdown(markdown);

      const pending = pendingHostValueRef.current;
      pendingHostValueRef.current = null;
      if (
        pending != null &&
        pending !== compositionBaseRef.current &&
        pending !== markdown
      ) {
        applyHostMarkdown(pending);
      }
    };

    root.addEventListener("compositionstart", handleCompositionStart);
    root.addEventListener("compositionend", handleCompositionEnd);

    void crepe.create().then(() => {
      if (cancelled) {
        void crepe.destroy();
        return;
      }
      crepeRef.current = crepe;
      lastLocalMarkdownRef.current = valueRef.current;
      if (crepe.getMarkdown() !== valueRef.current) {
        applyHostMarkdown(valueRef.current);
      }
      markBaseline(crepe, valueRef.current);
    });

    return () => {
      cancelled = true;
      const markdown = crepeRef.current ? readCurrent(crepe) : null;
      if (markdown != null) emitLocalMarkdown(markdown);
      root.removeEventListener("compositionstart", handleCompositionStart);
      root.removeEventListener("compositionend", handleCompositionEnd);
      crepeRef.current = null;
      void crepe.destroy();
    };
  }, []);

  useEffect(() => {
    const crepe = crepeRef.current;
    if (!crepe) return;
    if (composingRef.current) {
      pendingHostValueRef.current = value;
      return;
    }
    if (
      value === lastLocalMarkdownRef.current ||
      loosenColumnsMarkdown(value) === lastLocalMarkdownRef.current
    ) {
      return;
    }
    applyHostMarkdown(value);
  }, [value]);

  return <div ref={rootRef} className="jinlog-wysiwyg min-h-[28rem]" />;
});
