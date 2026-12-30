export const WRITE_DRAFT_STORAGE_KEY = "jinlog-write-draft";

export type WriteDraft = {
  title: string;
  description: string;
  date: string;
  tags: string;
  published: boolean;
  cover: string;
  slug: string;
  body: string;
};

export function todayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseTagList(tags: string) {
  return tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export function slugifyTitle(title: string) {
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "untitled";
}

function yamlQuote(value: string) {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

export function serializeWriteDraft(draft: WriteDraft) {
  const tags = parseTagList(draft.tags);
  const tagYaml =
    tags.length > 0
      ? `[${tags.map((tag) => yamlQuote(tag)).join(", ")}]`
      : "[]";
  const coverLine = draft.cover.trim()
    ? `cover: ${yamlQuote(draft.cover.trim())}\n`
    : "";

  return `---
title: ${yamlQuote(draft.title.trim() || "글 제목을 입력하세요")}
description: ${yamlQuote(draft.description.trim() || "글 설명을 입력하세요")}
date: ${yamlQuote(draft.date || todayIsoDate())}
tags: ${tagYaml}
published: ${draft.published}
${coverLine}---

${draft.body.replace(/^\n+/, "")}
`;
}

export function createDefaultWriteDraft(): WriteDraft {
  return {
    title: "",
    description: "",
    date: todayIsoDate(),
    tags: "nextjs, react",
    published: false,
    cover: "",
    slug: "",
    body: `# 글 제목을 입력하세요

도입부를 2~3문장으로 작성해 보세요.

## 섹션 제목

본문 내용을 작성하세요.
한 번만 줄을 바꾸면 글 상세와 같이 줄바꿈이 유지됩니다.

### 코드 예시

\`\`\`tsx
export default function Example() {
  return <div>hello</div>;
}
\`\`\`

## 마무리

핵심 요약과 다음 글 예고를 적어두면 좋습니다.
`,
  };
}

export function readStoredWriteDraft(): WriteDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WRITE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WriteDraft>;
    return {
      ...createDefaultWriteDraft(),
      ...parsed,
    };
  } catch {
    return null;
  }
}

export function storeWriteDraft(draft: WriteDraft) {
  window.localStorage.setItem(WRITE_DRAFT_STORAGE_KEY, JSON.stringify(draft));
}

export const DRAFTS_DIR = "content/drafts";
export const DRAFT_MAX_LENGTH = 500_000;

export type DraftStorageKind = "local" | "github" | "none";

export type StoredDraft = {
  id: string;
  revision: string;
  updatedAt: string;
  draft: WriteDraft;
};

export function isValidDraftId(id: string) {
  return /^[\p{L}\p{N}_-]{1,80}$/u.test(id);
}

export function createDraftId(draft: WriteDraft) {
  const base = slugifyTitle(draft.slug.trim() || draft.title)
    .slice(0, 60)
    .replace(/-+$/, "");
  const suffix = Math.random().toString(36).slice(2, 8).padEnd(6, "0");
  const name = base === "untitled" ? `draft-${todayIsoDate()}` : base;
  return `${name}-${suffix}`;
}

export function normalizeWriteDraft(value: unknown): WriteDraft | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const text = (key: keyof WriteDraft) =>
    typeof raw[key] === "string" ? (raw[key] as string) : "";
  return {
    title: text("title"),
    description: text("description"),
    date: text("date"),
    tags: text("tags"),
    published: raw.published === true,
    cover: text("cover"),
    slug: text("slug"),
    body: text("body"),
  };
}

export function isSameDraft(a: WriteDraft, b: WriteDraft) {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.date === b.date &&
    parseTagList(a.tags).join(",") === parseTagList(b.tags).join(",") &&
    a.published === b.published &&
    a.cover === b.cover &&
    a.slug === b.slug &&
    a.body.trimEnd() === b.body.trimEnd()
  );
}

/** 처음 열리는 예시 글을 고치지 않은 상태인지 확인한다. */
export function isUntouchedDraft(draft: WriteDraft) {
  return isSameDraft(draft, { ...createDefaultWriteDraft(), date: draft.date });
}

export function serializeDraftFile(draft: WriteDraft, updatedAt: string) {
  const lines = [
    "---",
    `title: ${JSON.stringify(draft.title)}`,
    `description: ${JSON.stringify(draft.description)}`,
    `date: ${JSON.stringify(draft.date)}`,
    `tags: ${JSON.stringify(parseTagList(draft.tags))}`,
    `published: ${draft.published}`,
    `cover: ${JSON.stringify(draft.cover)}`,
    `slug: ${JSON.stringify(draft.slug)}`,
    `updatedAt: ${JSON.stringify(updatedAt)}`,
    "---",
  ];
  return `${lines.join("\n")}\n\n${draft.body}`;
}

function parseFrontmatterValue(raw: string): unknown {
  const value = raw.trim();
  try {
    return JSON.parse(value);
  } catch {
    if (value.startsWith("[") && value.endsWith("]")) {
      return value
        .slice(1, -1)
        .split(",")
        .map((item) => String(parseFrontmatterValue(item)));
    }
    return value.replace(/^(['"])(.*)\1$/, "$2");
  }
}

export function parseDraftFile(source: string) {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)(\n?)/);
  const fields: Record<string, unknown> = {};

  for (const line of match?.[1]?.split("\n") ?? []) {
    const field = line.match(/^(\w+):\s*(.*)$/);
    if (field?.[1]) fields[field[1]] = parseFrontmatterValue(field[2] ?? "");
  }

  const tags = Array.isArray(fields.tags)
    ? fields.tags.join(", ")
    : String(fields.tags ?? "");
  const asText = (key: string) =>
    fields[key] == null ? "" : String(fields[key]);

  const draft: WriteDraft = {
    title: asText("title"),
    description: asText("description"),
    date: asText("date"),
    tags,
    published: fields.published === true,
    cover: asText("cover"),
    slug: asText("slug"),
    body: match ? text.slice(match[0].length) : text,
  };
  return { draft, updatedAt: asText("updatedAt") };
}
