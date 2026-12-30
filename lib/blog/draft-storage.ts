import { createHash } from "node:crypto";
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { normalizePostSlug } from "@/lib/blog/slug";
import {
  DRAFTS_DIR,
  createDraftId,
  isSameDraft,
  isValidDraftId,
  parseDraftFile,
  serializeDraftFile,
  type DraftStorageKind,
  type StoredDraft,
  type WriteDraft,
} from "@/lib/blog/write-draft";

export class DraftStorageError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

type StoredFile = {
  name: string;
  revision: string;
  content: string;
  modifiedAt?: string;
};

type Storage = {
  kind: Exclude<DraftStorageKind, "none">;
  list: () => Promise<StoredFile[]>;
  read: (name: string) => Promise<StoredFile | null>;
  /** revision이 null이면 새 파일을 만든다. 새 revision을 돌려준다. */
  write: (
    name: string,
    content: string,
    revision: string | null,
  ) => Promise<string>;
  remove: (name: string, revision: string) => Promise<void>;
  writeImage: (
    slug: string,
    filename: string,
    bytes: Uint8Array,
  ) => Promise<void>;
  readImage: (slug: string, filename: string) => Promise<Uint8Array | null>;
};

const conflict = () =>
  new DraftStorageError("다른 곳에서 이 초안이 먼저 수정되었습니다.", 409);

function gitBlobSha(content: string) {
  const bytes = Buffer.from(content, "utf8");
  return createHash("sha1")
    .update(`blob ${bytes.length}\0`)
    .update(bytes)
    .digest("hex");
}

function isMissing(error: unknown) {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}

function inside(root: string, ...parts: string[]) {
  const target = path.resolve(root, ...parts);
  const relative = path.relative(root, target);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new DraftStorageError("저장 경로가 올바르지 않습니다.", 400);
  }
  return target;
}

function createLocalStorage(): Storage {
  const draftsRoot = path.join(process.cwd(), "content", "drafts");
  const imagesRoot = path.join(process.cwd(), "public", "images", "blog");

  const read = async (name: string): Promise<StoredFile | null> => {
    const file = inside(draftsRoot, name);
    try {
      const [content, info] = await Promise.all([
        readFile(file, "utf8"),
        stat(file),
      ]);
      return {
        name,
        revision: gitBlobSha(content),
        content,
        modifiedAt: info.mtime.toISOString(),
      };
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  };

  return {
    kind: "local",
    read,
    list: async () => {
      await mkdir(draftsRoot, { recursive: true });
      const names = (await readdir(draftsRoot)).filter((name) =>
        name.endsWith(".mdx"),
      );
      const files = await Promise.all(names.map(read));
      return files.filter((file): file is StoredFile => file !== null);
    },
    write: async (name, content, revision) => {
      const current = await read(name);
      if ((current?.revision ?? null) !== revision) throw conflict();
      await mkdir(draftsRoot, { recursive: true });
      await writeFile(inside(draftsRoot, name), content, "utf8");
      return gitBlobSha(content);
    },
    remove: async (name) => {
      await rm(inside(draftsRoot, name), { force: true });
    },
    writeImage: async (slug, filename, bytes) => {
      await mkdir(inside(imagesRoot, slug), { recursive: true });
      await writeFile(inside(imagesRoot, slug, filename), bytes);
    },
    readImage: async (slug, filename) => {
      try {
        return new Uint8Array(
          await readFile(inside(imagesRoot, slug, filename)),
        );
      } catch (error) {
        if (isMissing(error)) return null;
        throw error;
      }
    },
  };
}

const verifiedRepos = new Map<string, number>();

function createGithubStorage(repo: string, token: string): Storage {
  const [owner = "", name = ""] = repo.split("/");
  const branch = process.env.BLOG_DRAFTS_GITHUB_BRANCH?.trim() || "";
  const api = "https://api.github.com";

  const call = async (
    endpoint: string,
    init: RequestInit & { accept?: string } = {},
  ) => {
    const { accept, ...rest } = init;
    const response = await fetch(`${api}${endpoint}`, {
      ...rest,
      cache: "no-store",
      headers: {
        Accept: accept ?? "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "jinlog-write",
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
      },
    });
    if (response.status === 401) {
      throw new DraftStorageError(
        "GitHub 토큰이 만료되었거나 올바르지 않습니다.",
        502,
      );
    }
    if (response.status === 403 || response.status === 429) {
      throw new DraftStorageError(
        "GitHub 저장소 권한이 없거나 요청 한도를 넘었습니다.",
        502,
      );
    }
    return response;
  };

  const fail = (response: Response) =>
    new DraftStorageError(
      `GitHub 저장소 요청에 실패했습니다. (${response.status})`,
      502,
    );

  /** 초안이 공개 저장소에 올라가지 않도록 막는다. */
  const ensurePrivate = async () => {
    if ((verifiedRepos.get(repo) ?? 0) > Date.now()) return;
    const response = await call(`/repos/${repo}`);
    if (response.status === 404) {
      throw new DraftStorageError(
        "GitHub 초안 저장소를 찾을 수 없습니다. 저장소 이름과 토큰 권한을 확인해 주세요.",
        502,
      );
    }
    if (!response.ok) throw fail(response);
    const info = (await response.json()) as { private?: boolean };
    if (!info.private) {
      throw new DraftStorageError(
        "초안은 비공개 GitHub 저장소에만 저장할 수 있습니다.",
        502,
      );
    }
    verifiedRepos.set(repo, Date.now() + 5 * 60 * 1000);
  };

  const contents = (filePath: string) =>
    `/repos/${repo}/contents/${filePath.split("/").map(encodeURIComponent).join("/")}`;
  const ref = branch ? `?ref=${encodeURIComponent(branch)}` : "";
  const branchBody = branch ? { branch } : {};

  const readRaw = async (filePath: string) => {
    const response = await call(contents(filePath) + ref, {
      accept: "application/vnd.github.raw+json",
    });
    if (response.status === 404) return null;
    if (!response.ok) throw fail(response);
    return new Uint8Array(await response.arrayBuffer());
  };

  const read = async (fileName: string): Promise<StoredFile | null> => {
    await ensurePrivate();
    const filePath = `${DRAFTS_DIR}/${fileName}`;
    const response = await call(contents(filePath) + ref);
    if (response.status === 404) return null;
    if (!response.ok) throw fail(response);
    const file = (await response.json()) as { sha: string; content?: string };
    const content = file.content
      ? Buffer.from(file.content, "base64").toString("utf8")
      : Buffer.from((await readRaw(filePath)) ?? []).toString("utf8");
    return { name: fileName, revision: file.sha, content };
  };

  const put = async (
    filePath: string,
    bytes: Uint8Array,
    message: string,
    sha: string | null,
  ) => {
    await ensurePrivate();
    const body = JSON.stringify({
      message,
      content: Buffer.from(bytes).toString("base64"),
      ...(sha ? { sha } : {}),
      ...branchBody,
    });
    for (let attempt = 0; ; attempt += 1) {
      const response = await call(contents(filePath), { method: "PUT", body });
      if (response.ok) {
        const result = (await response.json()) as {
          content: { sha: string };
        };
        return result.content.sha;
      }
      if (response.status !== 409 && response.status !== 422) {
        throw fail(response);
      }
      // 다른 파일과 동시에 커밋하면 409가 날 수 있어 한 번 더 시도한다.
      if (response.status === 409 && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        continue;
      }
      throw conflict();
    }
  };

  return {
    kind: "github",
    read,
    list: async () => {
      await ensurePrivate();
      const response = await call("/graphql", {
        method: "POST",
        body: JSON.stringify({
          query: `query($owner: String!, $name: String!, $expr: String!) {
            repository(owner: $owner, name: $name) {
              object(expression: $expr) {
                ... on Tree {
                  entries { name oid type object { ... on Blob { text isTruncated } } }
                }
              }
            }
          }`,
          variables: {
            owner,
            name,
            expr: `${branch || "HEAD"}:${DRAFTS_DIR}`,
          },
        }),
      });
      if (!response.ok) throw fail(response);
      const result = (await response.json()) as {
        data?: {
          repository?: {
            object?: {
              entries?: {
                name: string;
                oid: string;
                type: string;
                object?: { text?: string | null; isTruncated?: boolean };
              }[];
            } | null;
          } | null;
        };
      };
      const repository = result.data?.repository;
      if (!repository) {
        throw new DraftStorageError("GitHub 초안 목록을 읽지 못했습니다.", 502);
      }
      const entries = (repository.object?.entries ?? []).filter(
        (entry) => entry.type === "blob" && entry.name.endsWith(".mdx"),
      );
      const files = await Promise.all(
        entries.map(async (entry): Promise<StoredFile | null> => {
          const text = entry.object?.text;
          if (text == null || entry.object?.isTruncated) {
            return read(entry.name);
          }
          return { name: entry.name, revision: entry.oid, content: text };
        }),
      );
      return files.filter((file): file is StoredFile => file !== null);
    },
    write: (fileName, content, revision) =>
      put(
        `${DRAFTS_DIR}/${fileName}`,
        Buffer.from(content, "utf8"),
        `draft: ${fileName}`,
        revision,
      ),
    remove: async (fileName, revision) => {
      await ensurePrivate();
      const response = await call(contents(`${DRAFTS_DIR}/${fileName}`), {
        method: "DELETE",
        body: JSON.stringify({
          message: `draft: delete ${fileName}`,
          sha: revision,
          ...branchBody,
        }),
      });
      if (response.status === 409) throw conflict();
      if (!response.ok && response.status !== 404) throw fail(response);
    },
    writeImage: async (slug, filename, bytes) => {
      await put(
        `public/images/blog/${slug}/${filename}`,
        bytes,
        `draft image: ${slug}/${filename}`,
        null,
      );
    },
    readImage: async (slug, filename) => {
      await ensurePrivate();
      return readRaw(`public/images/blog/${slug}/${filename}`);
    },
  };
}

function githubConfig() {
  const repo = process.env.BLOG_DRAFTS_GITHUB_REPO?.trim() ?? "";
  const token = process.env.BLOG_DRAFTS_GITHUB_TOKEN?.trim() ?? "";
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token) return null;
  return { repo, token };
}

export function getDraftStorageKind(): DraftStorageKind {
  if (githubConfig()) return "github";
  return process.env.NODE_ENV === "development" ? "local" : "none";
}

export function getDraftStorage(): Storage {
  const github = githubConfig();
  if (github) return createGithubStorage(github.repo, github.token);
  if (process.env.NODE_ENV === "development") return createLocalStorage();
  throw new DraftStorageError("초안 저장소가 설정되지 않았습니다.", 503);
}

function fileNameOf(id: string) {
  if (!isValidDraftId(id)) {
    throw new DraftStorageError("초안 이름이 올바르지 않습니다.", 400);
  }
  return `${id}.mdx`;
}

function toStoredDraft(file: StoredFile): StoredDraft {
  const { draft, updatedAt } = parseDraftFile(file.content);
  return {
    id: file.name.slice(0, -".mdx".length),
    revision: file.revision,
    updatedAt: updatedAt || file.modifiedAt || "",
    draft,
  };
}

function syncsLocalToGithub(storage: Storage) {
  return storage.kind === "github" && process.env.NODE_ENV === "development";
}

/** 로컬에만 있는 초안 이미지를 GitHub로 올려 배포 사이트에서도 보이게 한다. */
async function uploadLocalImages(storage: Storage, content: string) {
  const local = createLocalStorage();
  const pattern =
    /\/images\/blog\/([^/\s)"'<>]+)\/(\d{8}-\d{6}-[\w-]*\.(?:png|jpg|webp|gif))/g;
  const seen = new Set<string>();
  for (const [match, rawSlug = "", filename = ""] of content.matchAll(
    pattern,
  )) {
    if (seen.has(match)) continue;
    seen.add(match);
    const slug = normalizePostSlug(rawSlug);
    if (!/^[\p{L}\p{N}-]+$/u.test(slug)) continue;
    const bytes = await local.readImage(slug, filename);
    if (!bytes || (await storage.readImage(slug, filename))) continue;
    await storage.writeImage(slug, filename, bytes);
  }
}

let migration: Promise<void> | null = null;

/** 로컬 폴더에 남아 있던 초안을 GitHub로 옮기고 원본은 migrated에 보관한다. */
async function migrateLocalDrafts(storage: Storage, remote: StoredFile[]) {
  const local = createLocalStorage();
  const root = path.join(process.cwd(), "content", "drafts");
  for (const file of await local.list()) {
    const stored = toStoredDraft(file);
    if (!isValidDraftId(stored.id)) continue;
    const existing = remote.find((item) => item.name === file.name);
    if (
      !existing ||
      !isSameDraft(toStoredDraft(existing).draft, stored.draft)
    ) {
      await uploadLocalImages(storage, file.content);
      const name = existing
        ? fileNameOf(createDraftId(stored.draft))
        : file.name;
      const revision = await storage.write(name, file.content, null);
      remote.push({ name, revision, content: file.content });
    }
    await mkdir(path.join(root, "migrated"), { recursive: true });
    await rename(
      path.join(root, file.name),
      path.join(root, "migrated", file.name),
    );
  }
}

export async function listDrafts() {
  const storage = getDraftStorage();
  if (migration) await migration.catch(() => undefined);
  const files = await storage.list();
  if (syncsLocalToGithub(storage)) {
    if (migration) {
      await migration;
      files.splice(0, files.length, ...(await storage.list()));
    } else {
      migration = migrateLocalDrafts(storage, files).finally(() => {
        migration = null;
      });
      await migration;
    }
  }
  return files
    .map(toStoredDraft)
    .filter((item) => isValidDraftId(item.id))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveDraft(
  id: string,
  draft: WriteDraft,
  revision: string | null,
): Promise<StoredDraft> {
  const storage = getDraftStorage();
  const name = fileNameOf(id);
  const current = await storage.read(name);

  if (current) {
    const stored = toStoredDraft(current);
    // 응답만 유실된 재시도는 충돌로 보지 않는다.
    if (isSameDraft(stored.draft, draft)) return stored;
    if (current.revision !== revision) throw conflict();
  } else if (revision) {
    throw new DraftStorageError("다른 곳에서 이 초안이 삭제되었습니다.", 409);
  }

  const updatedAt = new Date().toISOString();
  const content = serializeDraftFile(draft, updatedAt);
  if (!current && syncsLocalToGithub(storage)) {
    await uploadLocalImages(storage, content);
  }
  const next = await storage.write(name, content, current?.revision ?? null);
  return { id, revision: next, updatedAt, draft };
}

export async function deleteDraft(id: string) {
  const storage = getDraftStorage();
  const name = fileNameOf(id);
  const current = await storage.read(name);
  if (current) await storage.remove(name, current.revision);
}
