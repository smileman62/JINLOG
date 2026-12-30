"use client";

import type { Components } from "react-markdown";
import { MarkdownHooks } from "react-markdown";
import rehypePrettyCode from "rehype-pretty-code";
import rehypeRaw from "rehype-raw";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { mdxComponents } from "@/components/blog/mdx-components";
import { loosenColumnsMarkdown } from "@/lib/blog/columns";
import rehypeImageBreaks from "@/lib/blog/rehype-image-breaks";
import rehypeKeepCodeMeta from "@/lib/blog/rehype-keep-code-meta";
import remarkBlogEmbeds from "@/lib/blog/remark-blog-embeds";
import jinlogDark from "@/lib/shiki/jinlog-dark.json";
import jinlogLight from "@/lib/shiki/jinlog-light.json";

const previewComponents = mdxComponents as Components;

type MarkdownPreviewProps = {
  source: string;
};

export function MarkdownPreview({ source }: MarkdownPreviewProps) {
  return (
    <MarkdownHooks
      remarkPlugins={[remarkGfm, remarkBreaks, remarkBlogEmbeds]}
      rehypePlugins={[
        rehypeKeepCodeMeta,
        rehypeRaw,
        rehypeImageBreaks,
        [
          rehypePrettyCode,
          {
            theme: {
              light: jinlogLight,
              dark: jinlogDark,
            },
            keepBackground: false,
            defaultLang: "plaintext",
            bypassInlineCode: true,
            grid: true,
          },
        ],
      ]}
      components={previewComponents}
      fallback={
        <p className="text-sm text-zinc-400">미리보기를 준비하는 중…</p>
      }
    >
      {loosenColumnsMarkdown(source)}
    </MarkdownHooks>
  );
}
