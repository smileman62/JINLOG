"use client";

import Giscus from "@giscus/react";
import { useTheme } from "@wrksz/themes/client";
import { useEffect, useState } from "react";

type GiscusConfig = {
  repo: `${string}/${string}`;
  repoId: string;
  category: string;
  categoryId: string;
};

function readGiscusConfig(): GiscusConfig | null {
  const repo = process.env.NEXT_PUBLIC_GISCUS_REPO;
  const repoId = process.env.NEXT_PUBLIC_GISCUS_REPO_ID;
  const category = process.env.NEXT_PUBLIC_GISCUS_CATEGORY;
  const categoryId = process.env.NEXT_PUBLIC_GISCUS_CATEGORY_ID;

  if (!repo || !repoId || !category || !categoryId) return null;
  if (!repo.includes("/")) return null;

  return {
    repo: repo as `${string}/${string}`,
    repoId,
    category,
    categoryId,
  };
}

export function BlogGiscus() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const config = readGiscusConfig();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!config) {
    return (
      <section
        aria-labelledby="comments-heading"
        className="rounded-2xl border border-dashed border-zinc-200 px-4 py-8 text-center dark:border-zinc-800"
      >
        <h2
          id="comments-heading"
          className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
        >
          댓글 · 반응
        </h2>
        <p className="mt-2 break-keep text-sm text-zinc-500 dark:text-zinc-400">
          Giscus 환경변수가 아직 설정되지 않았습니다. GitHub Discussions를 켠 뒤{" "}
          <a
            href="https://giscus.app"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#5b8def] underline-offset-2 hover:underline"
          >
            giscus.app
          </a>
          에서 값을 받아 `.env.local`에 넣어 주세요.
        </p>
      </section>
    );
  }

  const theme =
    mounted && resolvedTheme === "dark" ? "noborder_dark" : "noborder_light";

  return (
    <section aria-labelledby="comments-heading" className="space-y-4">
      <h2
        id="comments-heading"
        className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
      >
        댓글 · 반응
      </h2>
      <Giscus
        id="blog-giscus"
        repo={config.repo}
        repoId={config.repoId}
        category={config.category}
        categoryId={config.categoryId}
        mapping="pathname"
        strict="1"
        reactionsEnabled="1"
        emitMetadata="0"
        inputPosition="bottom"
        theme={theme}
        lang="ko"
        loading="lazy"
      />
    </section>
  );
}
