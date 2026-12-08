import type { BlogPost } from "@/lib/blog/types";
import Link from "next/link";
import { categoryLabels } from "@/lib/blog/constants";
import { formatDateLong } from "@/lib/blog/format";
import { getPostPath } from "@/lib/blog/url";

type BlogPostListProps = {
  posts: BlogPost[];
};

export function BlogPostList({ posts }: BlogPostListProps) {
  if (posts.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-12 text-center text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
        이 카테고리에 표시할 글이 없습니다.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {posts.map((post) => (
        <li key={post.slug}>
          <Link
            href={getPostPath(post.slug)}
            className="group block rounded-2xl border border-zinc-200/80 bg-white px-4 py-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition-[transform,border-color,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:border-[#5b8def]/35 hover:shadow-[0_16px_36px_rgba(15,23,42,0.1)] sm:px-5 dark:border-zinc-800 dark:bg-[#12151c] dark:shadow-[0_12px_32px_rgba(0,0,0,0.28)] dark:hover:border-[#7ba3f5]/35 dark:hover:shadow-[0_16px_36px_rgba(0,0,0,0.35)]"
          >
            <article>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex rounded-full bg-[#e8f0fe] px-2.5 py-0.5 font-bold text-[#5b8def] dark:bg-[rgba(91,141,239,0.16)] dark:text-[#7ba3f5]">
                  {categoryLabels[post.category]}
                </span>
              </div>
              <h2 className="mt-3 text-lg font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-[#5b8def] dark:group-hover:text-[#7ba3f5]">
                {post.title}
              </h2>
              <p className="mt-2 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-300">
                {post.description}
              </p>
              <div className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                <time dateTime={post.publishedAt}>
                  {formatDateLong(post.publishedAt)}
                </time>
              </div>
            </article>
          </Link>
        </li>
      ))}
    </ul>
  );
}
