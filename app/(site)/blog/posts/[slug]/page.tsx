import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogGiscus } from "@/components/blog/blog-giscus";
import { BlogPostHeader } from "@/components/blog/blog-post-header";
import { BlogRelatedPosts } from "@/components/blog/blog-related-posts";
import { MDXContent } from "@/components/blog/mdx-content";
import { getAllPosts } from "@/lib/blog/data";
import { getRelatedPosts } from "@/lib/blog/related";
import { normalizePostSlug } from "@/lib/blog/slug";
import { getPostPath } from "@/lib/blog/url";

type BlogDetailPageProps = {
  params: Promise<{ slug: string }>;
};

function getPostBySlug(slug: string | string[]) {
  const postSlug = normalizePostSlug(slug);
  return getAllPosts().find((post) => post.slug === postSlug);
}

export async function generateMetadata(
  props: BlogDetailPageProps,
): Promise<Metadata> {
  const { slug } = await props.params;
  const post = getPostBySlug(slug);
  if (!post) return {};

  const path = getPostPath(post.slug);

  return {
    title: post.title,
    description: post.description,
    alternates: {
      canonical: path,
    },
    openGraph: {
      title: post.title,
      description: post.description,
      url: path,
      type: "article",
      publishedTime: post.publishedAt,
      tags: post.tags,
    },
  };
}

export function generateStaticParams() {
  return getAllPosts().map((post) => ({
    slug: post.slug,
  }));
}

export default async function BlogDetailPage(props: BlogDetailPageProps) {
  const { slug } = await props.params;
  const post = getPostBySlug(slug);

  if (!post) notFound();

  const relatedPosts = getRelatedPosts(post, getAllPosts());

  return (
    <article className="mx-auto max-w-2xl">
      <Link
        href="/blog"
        className="inline-flex items-center gap-1 text-sm text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      >
        <span aria-hidden>←</span>
        블로그 목록으로
      </Link>

      <div className="mt-6 space-y-8">
        <BlogPostHeader post={post} />

        {post.cover ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-sm border border-zinc-200 dark:border-zinc-800">
            <Image
              src={post.cover}
              alt={`${post.title} 대표 이미지`}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 768px"
              priority
            />
          </div>
        ) : null}

        <div>
          <MDXContent code={post.body} />
        </div>

        <div className="space-y-10 border-t border-zinc-200 pt-10 pb-12 dark:border-zinc-800">
          <BlogRelatedPosts posts={relatedPosts} />
          <BlogGiscus />
        </div>
      </div>
    </article>
  );
}
