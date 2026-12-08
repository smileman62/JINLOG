import type { BlogPost } from "./types";

const RELATED_LIMIT = 3;

function tagOverlap(a: BlogPost, b: BlogPost) {
  const tags = new Set(a.tags.map((tag) => tag.toLowerCase()));
  return b.tags.reduce(
    (count, tag) => (tags.has(tag.toLowerCase()) ? count + 1 : count),
    0,
  );
}

/** 같은 카테고리·태그 유사도·최신순으로 관련글 최대 3개를 고른다. */
export function getRelatedPosts(post: BlogPost, allPosts: BlogPost[]) {
  return allPosts
    .filter((candidate) => candidate.slug !== post.slug)
    .map((candidate) => {
      const categoryScore = candidate.category === post.category ? 2 : 0;
      const tagScore = tagOverlap(post, candidate);
      return {
        post: candidate,
        score: categoryScore + tagScore,
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.post.publishedAt < b.post.publishedAt
        ? 1
        : a.post.publishedAt > b.post.publishedAt
          ? -1
          : 0;
    })
    .slice(0, RELATED_LIMIT)
    .map((item) => item.post);
}
