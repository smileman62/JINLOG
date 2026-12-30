import type { PostCategory } from "./types";

const CATEGORY_PRIORITY: PostCategory[] = [
  "retrospective",
  "python",
  "nextjs",
  "react",
];

const RETROSPECTIVE_TAG = "회고";

/** 예전에 쓰던 retrospective 태그도 "회고"로 보여 준다. */
export function normalizeTags(tags: string[]): string[] {
  return [
    ...new Set(
      tags.map((tag) =>
        tag.toLowerCase() === "retrospective" ? RETROSPECTIVE_TAG : tag,
      ),
    ),
  ];
}

export function hasCategoryTag(tags: string[], category: PostCategory) {
  const expected = category === "retrospective" ? RETROSPECTIVE_TAG : category;
  return normalizeTags(tags).some((tag) => tag.toLowerCase() === expected);
}

/** 태그로 글 카테고리를 추론한다. 게시 목록과 글쓰기 미리보기가 같은 규칙을 쓴다. */
export function inferCategory(tags: string[]): PostCategory {
  const matched = CATEGORY_PRIORITY.find((category) =>
    hasCategoryTag(tags, category),
  );
  return matched ?? "react";
}
