"use client";

import Link from "next/link";
import type { BlogPost, PostCategory } from "@/lib/blog/types";
import { categoryLabels } from "@/lib/blog/constants";
import { formatDateDot } from "@/lib/blog/format";
import { getPostPath } from "@/lib/blog/url";
import styles from "./blog-landing.module.css";

const tagTone: Record<PostCategory, { background: string; color: string }> = {
  react: { background: "#e0f2fe", color: "#0369a1" },
  nextjs: { background: "#dbeafe", color: "#1d4ed8" },
  python: { background: "#fef3c7", color: "#b45309" },
  retrospective: { background: "#ede9fe", color: "#6d28d9" },
};

type BlogLandingCardProps = {
  post: BlogPost;
};

export function BlogLandingCard({ post }: BlogLandingCardProps) {
  const tone = tagTone[post.category];

  return (
    <article className={styles.card}>
      <Link href={getPostPath(post.slug)} className="flex h-full flex-col">
        <div className={styles.cardBody}>
          <span
            className={styles.cardTag}
            style={{ background: tone.background, color: tone.color }}
          >
            {categoryLabels[post.category]}
          </span>
          <h2 className={`${styles.cardTitle} line-clamp-2 break-keep`}>
            {post.title}
          </h2>
          <p className={`${styles.cardDescription} line-clamp-3 break-keep`}>
            {post.description}
          </p>
          <div className={styles.cardFooter}>
            <time dateTime={post.publishedAt}>
              {formatDateDot(post.publishedAt)}
            </time>
          </div>
        </div>
      </Link>
    </article>
  );
}
