function decodeSlugPart(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

/** 라우트 params → 단일 글 slug */
export function normalizePostSlug(slug: string | string[]): string {
  const parts =
    typeof slug === "string"
      ? slug.split("/").filter(Boolean)
      : slug.length === 1 && slug[0].includes("/")
        ? slug[0].split("/").filter(Boolean)
        : slug;

  const decoded = parts.map(decodeSlugPart);
  return decoded[decoded.length - 1] ?? "";
}
