import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {},
  webpack(config, { dev }) {
    if (dev) {
      // 초안을 저장할 때마다 개발 서버가 다시 빌드하지 않게 한다.
      const ignored = config.watchOptions?.ignored;
      const drafts = String.raw`.*[\\/]content[\\/]drafts([\\/].*)?$`;
      config.watchOptions = {
        ...config.watchOptions,
        ignored: new RegExp(
          ignored instanceof RegExp
            ? `(?:${ignored.source})|^${drafts}`
            : `^${drafts}`,
        ),
      };
    }
    return config;
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img1.daumcdn.net",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "blog.kakaocdn.net",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "t1.daumcdn.net",
        pathname: "/**",
      },
    ],
  },
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      // public에 없는 이미지는 초안 저장소에서 찾는다.
      fallback: [
        {
          source: "/images/blog/:slug/:filename",
          destination: "/api/blog/draft-images/:slug/:filename",
        },
      ],
    };
  },
  async redirects() {
    return [
      {
        source: "/blog/posts/tistory/:slug",
        destination: "/blog/posts/:slug",
        permanent: true,
      },
      {
        // 한글 경로는 인코딩된 형태로 비교된다.
        source: encodeURI("/blog/posts/2026년을-회고하며"),
        destination: "/blog/posts/2026-in-review",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
