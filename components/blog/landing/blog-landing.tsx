"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import enter from "@/components/blog/blog-enter.module.css";
import type { BlogCategoryFilter, BlogPost } from "@/lib/blog/types";
import { categoryLabels } from "@/lib/blog/constants";
import { BlogLandingCard } from "./blog-landing-card";
import { BlogLandingHero } from "./blog-landing-hero";
import { BlogLandingSidebar } from "./blog-landing-sidebar";
import styles from "./blog-landing.module.css";

const LANDING_POST_LIMIT = 9;

const filters: BlogCategoryFilter[] = [
  "all",
  "react",
  "nextjs",
  "python",
  "retrospective",
];

function filterByCategory(posts: BlogPost[], category: BlogCategoryFilter) {
  if (category === "all") return posts;
  return posts.filter((post) => post.category === category);
}

type BlogLandingProps = {
  posts: BlogPost[];
  heroImageSrc: string;
  profileImageSrc: string;
};

export function BlogLanding({
  posts,
  heroImageSrc,
  profileImageSrc,
}: BlogLandingProps) {
  const [category, setCategory] = useState<BlogCategoryFilter>("all");

  const visiblePosts = useMemo(() => {
    return filterByCategory(posts, category).slice(0, LANDING_POST_LIMIT);
  }, [posts, category]);

  const moreHref =
    category === "all" ? "/blog/posts" : `/blog/posts?category=${category}`;

  return (
    <div className={styles.root}>
      <div className={styles.page}>
        <BlogLandingHero imageSrc={heroImageSrc} />

        <div className={styles.body}>
          <BlogLandingSidebar
            posts={posts}
            category={category}
            onCategoryChange={setCategory}
            profileImageSrc={profileImageSrc}
          />

          <section className={styles.main} aria-label="블로그 글">
            <div
              className={`${styles.toolbar} ${enter.enter}`}
              style={{ animationDelay: "0.2s" }}
            >
              <div
                className={styles.pills}
                role="tablist"
                aria-label="카테고리"
              >
                {filters.map((key) => {
                  const active = category === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`${styles.pill} ${active ? styles.pillActive : ""}`}
                      onClick={() => setCategory(key)}
                    >
                      {categoryLabels[key]}
                    </button>
                  );
                })}
              </div>
              <span className={styles.sortLabel}>최신순</span>
            </div>

            {visiblePosts.length === 0 ? (
              <p
                key={`empty-${category}`}
                className={`${styles.empty} ${enter.enter}`}
              >
                이 카테고리에 표시할 글이 없습니다.
              </p>
            ) : (
              <div key={category} className={styles.grid}>
                {visiblePosts.map((post, index) => (
                  <div
                    key={post.slug}
                    className={`${enter.enter} ${styles.gridItem}`}
                    style={{ animationDelay: `${0.06 + index * 0.05}s` }}
                  >
                    <BlogLandingCard post={post} />
                  </div>
                ))}
              </div>
            )}

            <div
              className={`${styles.moreWrap} ${enter.enter}`}
              style={{ animationDelay: "0.42s" }}
            >
              <Link href={moreHref} className={styles.moreLink}>
                더 많은 글 보기
                <span aria-hidden>→</span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
