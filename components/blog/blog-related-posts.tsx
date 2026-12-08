import Link from "next/link";
import type { BlogPost } from "@/lib/blog/types";
import { categoryLabels } from "@/lib/blog/constants";
import { formatDateDot } from "@/lib/blog/format";
import { getPostPath } from "@/lib/blog/url";

type BlogRelatedPostsProps = {
  posts: BlogPost[];
};

export function BlogRelatedPosts({ posts }: BlogRelatedPostsProps) {
  if (posts.length === 0) return null;

  return (
    <section aria-labelledby="related-posts-heading" className="space-y-4">
      <h2
        id="related-posts-heading"
        className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50"
      >
        관련 글
      </h2>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {posts.map((post) => (
          <li key={post.slug}>
            <Link
              href={getPostPath(post.slug)}
              className="flex h-full flex-col gap-2 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-[#5b8def]/35 dark:border-zinc-800 dark:bg-[#12151c] dark:shadow-[0_12px_32px_rgba(0,0,0,0.28)]"
            >
              <span className="inline-flex w-fit rounded-full bg-[#e8f0fe] px-2.5 py-0.5 text-[0.7rem] font-bold text-[#5b8def] dark:bg-[rgba(91,141,239,0.16)] dark:text-[#7ba3f5]">
                {categoryLabels[post.category]}
              </span>
              <h3 className="line-clamp-2 break-keep text-[1.05rem] font-extrabold leading-snug tracking-[-0.03em] text-zinc-900 dark:text-zinc-50">
                {post.title}
              </h3>
              <p className="line-clamp-2 flex-1 break-keep text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                {post.description}
              </p>
              <time
                dateTime={post.publishedAt}
                className="mt-auto pt-1 text-xs text-zinc-400 dark:text-zinc-500"
              >
                {formatDateDot(post.publishedAt)}
              </time>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
