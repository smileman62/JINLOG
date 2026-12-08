import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { BlogLanding } from "@/components/blog/landing/blog-landing";
import { JsonLd } from "@/components/seo/json-ld";
import { getAllPosts } from "@/lib/blog/data";
import { pickLandingHeroImage } from "@/lib/blog/landing-images";
import { getBlogProfileImage } from "@/lib/blog/profile-image";
import { blogPageJsonLd } from "@/lib/seo";
import { siteName } from "@/lib/site";
import {
  LANDING_HERO_COOKIE,
  LANDING_HERO_HEADER,
} from "@/lib/blog/landing-hero-session";

export const metadata: Metadata = {
  title: "블로그",
  description:
    "김진성(JINLOG)의 React, Next.js, TypeScript 학습·프로젝트 기록. 프론트엔드 개발 블로그.",
  keywords: [
    "김진성 블로그",
    "JINLOG",
    "React 블로그",
    "Next.js 블로그",
    "프론트엔드",
    "TypeScript",
  ],
  alternates: {
    canonical: "/blog",
  },
  openGraph: {
    title: `블로그 · ${siteName}`,
    description:
      "React, Next.js, TypeScript를 다루는 김진성의 기술 블로그.",
    url: "/blog",
    type: "website",
  },
};

export default async function BlogLandingPage() {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const seed =
    cookieStore.get(LANDING_HERO_COOKIE)?.value ??
    headerStore.get(LANDING_HERO_HEADER);

  const posts = getAllPosts();
  const heroImageSrc = pickLandingHeroImage(seed);
  const profileImageSrc = getBlogProfileImage();

  return (
    <>
      <JsonLd data={blogPageJsonLd()} />
      <BlogLanding
        posts={posts}
        heroImageSrc={heroImageSrc}
        profileImageSrc={profileImageSrc}
      />
    </>
  );
}
