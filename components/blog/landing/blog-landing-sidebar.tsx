"use client";

import { useMemo } from "react";
import enter from "@/components/blog/blog-enter.module.css";
import type {
  BlogCategoryFilter,
  BlogPost,
  PostCategory,
} from "@/lib/blog/types";
import { categoryLabels } from "@/lib/blog/constants";
import { BlogLandingProfilePhoto } from "./blog-landing-profile-photo";
import styles from "./blog-landing.module.css";

const ratioCategories: PostCategory[] = [
  "react",
  "nextjs",
  "python",
  "retrospective",
];

const categoryDot: Record<PostCategory, string> = {
  react: "#3b82f6",
  nextjs: "#374151",
  python: "#f59e0b",
  retrospective: "#ec4899",
};

type BlogLandingSidebarProps = {
  posts: BlogPost[];
  category: BlogCategoryFilter;
  onCategoryChange: (category: BlogCategoryFilter) => void;
  profileImageSrc: string;
};

export function BlogLandingSidebar({
  posts,
  category,
  onCategoryChange,
  profileImageSrc,
}: BlogLandingSidebarProps) {
  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.tags) {
        const key = tag.toLowerCase();
        if (key === "intro") continue;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 12)
      .map(([tag]) => tag);
  }, [posts]);

  const categoryStats = useMemo(() => {
    const total = Math.max(posts.length, 1);
    return ratioCategories.map((key) => {
      const count = posts.filter((post) => post.category === key).length;
      return {
        key,
        count,
        ratio: Math.round((count / total) * 100),
      };
    });
  }, [posts]);

  return (
    <aside className={styles.sidebarStack} aria-label="블로그 사이드바">
      <div
        className={`${styles.sideCard} ${enter.enter}`}
        style={{ animationDelay: "0.16s" }}
      >
        <div className={styles.profilePhoto}>
          <BlogLandingProfilePhoto src={profileImageSrc} />
        </div>
        <p className={styles.profileName}>김진성</p>

        <div className={styles.statRow}>
          <div className={styles.statBox}>
            <p className={styles.statValue}>{posts.length}</p>
            <p className={styles.statLabel}>전체 글</p>
          </div>
          <div className={styles.statBox}>
            <p className={styles.statValue}>{ratioCategories.length}</p>
            <p className={styles.statLabel}>카테고리</p>
          </div>
        </div>

        <a
          href="https://github.com/smileman62"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.githubButton}
        >
          <GitHubIcon />
          GitHub
        </a>
      </div>

      <div
        className={`${styles.sideCard} ${enter.enter}`}
        style={{ animationDelay: "0.22s" }}
      >
        <p className={styles.sideCardTitle}>CATEGORY</p>
        <div className={styles.ratioList}>
          {categoryStats.map((item) => {
            const active = category === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`${styles.ratioItem} ${active ? styles.ratioItemActive : ""}`}
                onClick={() => onCategoryChange(item.key)}
              >
                <div className={styles.ratioHeader}>
                  <span className={styles.ratioLabel}>
                    <span
                      className={styles.categoryDot}
                      style={{ background: categoryDot[item.key] }}
                      aria-hidden
                    />
                    {categoryLabels[item.key]}
                  </span>
                  <span className={styles.ratioMeta}>
                    {item.count} · {item.ratio}%
                  </span>
                </div>
                <div className={styles.ratioTrack} aria-hidden>
                  <span
                    className={styles.ratioFill}
                    style={{
                      width: `${item.ratio}%`,
                      background: categoryDot[item.key],
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {tags.length > 0 ? (
        <div
          className={`${styles.sideCard} ${enter.enter}`}
          style={{ animationDelay: "0.28s" }}
        >
          <p className={styles.sideCardTitle}>TAGS</p>
          <ul className={styles.tagList}>
            {tags.map((tag) => (
              <li key={tag} className={styles.tagChip}>
                #{tag}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}

function GitHubIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M12 .5C5.73.5.5 5.74.5 12.02c0 5.1 3.29 9.42 7.86 10.95.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.53-1.36-1.3-1.72-1.3-1.72-1.06-.73.08-.72.08-.72 1.17.08 1.79 1.2 1.79 1.2 1.04 1.8 2.73 1.28 3.4.98.1-.76.41-1.28.74-1.57-2.55-.29-5.23-1.29-5.23-5.73 0-1.27.45-2.3 1.19-3.11-.12-.3-.52-1.48.11-3.09 0 0 .97-.31 3.18 1.19a11.1 11.1 0 0 1 2.9-.39c.98 0 1.97.13 2.9.39 2.2-1.5 3.17-1.19 3.17-1.19.64 1.61.24 2.79.12 3.09.74.81 1.18 1.84 1.18 3.11 0 4.45-2.69 5.43-5.25 5.72.42.37.79 1.09.79 2.2 0 1.59-.01 2.87-.01 3.26 0 .31.21.68.8.56A10.54 10.54 0 0 0 23.5 12C23.5 5.74 18.27.5 12 .5Z" />
    </svg>
  );
}
