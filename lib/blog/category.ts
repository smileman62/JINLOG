import type { PostCategory } from "./types";

const CATEGORY_PRIORITY: PostCategory[] = [
  "retrospective",
  "python",
  "nextjs",
  "react",
];

/** 태그로 글 카테고리를 추론한다. 게시 목록과 글쓰기 미리보기가 같은 규칙을 쓴다. */
export function inferCategory(tags: string[]): PostCategory {
  const loweredTags = new Set(tags.map((tag) => tag.toLowerCase()));
  const matched = CATEGORY_PRIORITY.find((category) =>
    loweredTags.has(category),
  );
  return matched ?? "react";
}
