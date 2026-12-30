import {
  WRITE_DRAFT_STORAGE_KEY,
  createDefaultWriteDraft,
  createDraftId,
  isSameDraft,
  isUntouchedDraft,
  isValidDraftId,
  normalizeWriteDraft,
  readStoredWriteDraft,
  type DraftStorageKind,
  type StoredDraft,
  type WriteDraft,
} from "@/lib/blog/write-draft";

const BACKUP_PREFIX = "jinlog-write-backup:";
const LEGACY_BACKUP_KEY = "jinlog-write-draft-legacy";
const LAST_OPEN_KEY = "jinlog-write-last-open";

type Backup = {
  id: string;
  revision: string | null;
  draft: WriteDraft;
  /** 보냈지만 응답을 받지 못한 내용 */
  sent?: WriteDraft | null;
};

export type SaveState =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "saving" }
  | { status: "saved"; at: string }
  | { status: "error"; message: string; conflict: boolean };

export type DraftSyncSnapshot = {
  drafts: StoredDraft[];
  activeId: string;
  save: SaveState;
  notice: string | null;
};

class DraftRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const isConflict = (error: unknown) =>
  error instanceof DraftRequestError && error.status === 409;

export function draftErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "초안을 저장하지 못했습니다.";
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new DraftRequestError("서버에 연결하지 못했습니다.", 0);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    throw new DraftRequestError(
      payload?.error ?? "초안 저장소 요청에 실패했습니다.",
      response.status,
    );
  }
  return payload as T;
}

const draftUrl = (id: string) => `/api/blog/drafts/${encodeURIComponent(id)}`;

async function fetchDrafts() {
  const { drafts } = await request<{ drafts: StoredDraft[] }>(
    "/api/blog/drafts",
  );
  return drafts;
}

function putDraft(
  id: string,
  draft: WriteDraft,
  revision: string | null,
  keepalive = false,
) {
  const body = JSON.stringify({ draft, revision });
  return request<StoredDraft>(draftUrl(id), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body,
    // keepalive 요청은 64KB까지만 보낼 수 있다.
    keepalive: keepalive && new Blob([body]).size < 60_000,
  });
}

function storageGet(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // 브라우저 저장 공간이 없어도 서버 저장은 계속한다.
  }
}

export function readDraftBackups(): Backup[] {
  const backups: Backup[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key?.startsWith(BACKUP_PREFIX)) continue;
      try {
        const raw = JSON.parse(localStorage.getItem(key) ?? "null");
        const draft = normalizeWriteDraft(raw?.draft);
        if (!draft || typeof raw.id !== "string" || !isValidDraftId(raw.id)) {
          continue;
        }
        backups.push({
          id: raw.id,
          revision: typeof raw.revision === "string" ? raw.revision : null,
          draft,
          sent: normalizeWriteDraft(raw.sent),
        });
      } catch {
        // 읽을 수 없는 항목은 건드리지 않는다.
      }
    }
  } catch {
    return backups;
  }
  return backups;
}

const writeBackup = (backup: Backup) =>
  storageSet(BACKUP_PREFIX + backup.id, JSON.stringify(backup));
const clearBackup = (id: string) => storageSet(BACKUP_PREFIX + id, null);

function copyOf(draft: WriteDraft): WriteDraft {
  return { ...draft, title: `${draft.title.trim() || "제목 없음"} (사본)` };
}

type Loaded = {
  drafts: StoredDraft[];
  target: StoredDraft | null;
  notice: string | null;
};

let loading: Promise<Loaded> | null = null;

async function loadDrafts(): Promise<Loaded> {
  let drafts = await fetchDrafts();
  let target: StoredDraft | null = null;
  let notice: string | null = null;
  const remember = (stored: StoredDraft) => {
    drafts = [stored, ...drafts.filter((d) => d.id !== stored.id)];
    target = stored;
  };

  for (const backup of readDraftBackups()) {
    const server = drafts.find((d) => d.id === backup.id);
    const ours =
      (server?.revision ?? null) === backup.revision ||
      Boolean(server && backup.sent && isSameDraft(server.draft, backup.sent));
    if (server && isSameDraft(server.draft, backup.draft)) {
      target = server;
    } else if (ours) {
      remember(
        await putDraft(backup.id, backup.draft, server?.revision ?? null),
      );
    } else {
      const copy = copyOf(backup.draft);
      remember(await putDraft(createDraftId(copy), copy, null));
      notice =
        "다른 곳에서 수정된 초안이 있어, 이 브라우저에 남아 있던 내용을 사본으로 저장했습니다.";
    }
    clearBackup(backup.id);
  }

  const legacy = normalizeWriteDraft(readStoredWriteDraft());
  if (legacy) {
    if (!isUntouchedDraft(legacy)) {
      const existing = drafts.find((d) => isSameDraft(d.draft, legacy));
      remember(
        existing ?? (await putDraft(createDraftId(legacy), legacy, null)),
      );
      notice = "브라우저에 있던 초안을 초안 폴더로 옮겼습니다.";
      storageSet(LEGACY_BACKUP_KEY, JSON.stringify(legacy));
    }
    storageSet(WRITE_DRAFT_STORAGE_KEY, null);
  }

  const lastId = storageGet(LAST_OPEN_KEY);
  return {
    drafts,
    target: target ?? drafts.find((d) => d.id === lastId) ?? drafts[0] ?? null,
    notice,
  };
}

/** 초안 하나를 열어 두고 서버 저장소와 맞춘다. */
export class DraftSync {
  private drafts: StoredDraft[] = [];
  private id = "";
  private revision: string | null = null;
  private saved: WriteDraft = createDefaultWriteDraft();
  private current: WriteDraft = this.saved;
  private sent: WriteDraft | null = null;
  private save: SaveState = { status: "idle" };
  private notice: string | null = null;
  private timer: number | undefined;
  private dirtySince = 0;
  private inflight: Promise<boolean> | null = null;
  private readonly delay: number;
  private readonly maxWait: number;

  constructor(
    kind: DraftStorageKind,
    private readonly onChange: (snapshot: DraftSyncSnapshot) => void,
  ) {
    // GitHub는 저장할 때마다 커밋이 생기므로 간격을 길게 둔다.
    this.delay = kind === "github" ? 15_000 : 2_000;
    this.maxWait = kind === "github" ? 60_000 : 10_000;
  }

  private emit() {
    this.onChange({
      drafts: this.drafts,
      activeId: this.id,
      save: this.save,
      notice: this.notice,
    });
  }

  get dirty() {
    return !isSameDraft(this.current, this.saved);
  }

  private get conflicted() {
    return this.save.status === "error" && this.save.conflict;
  }

  private backup() {
    writeBackup({
      id: this.id,
      revision: this.revision,
      draft: this.current,
      sent: this.sent,
    });
  }

  private settledState(): SaveState {
    const stored = this.drafts.find((d) => d.id === this.id);
    return stored && this.revision
      ? { status: "saved", at: stored.updatedAt }
      : { status: "idle" };
  }

  private schedule() {
    window.clearTimeout(this.timer);
    const now = Date.now();
    if (!this.dirtySince) this.dirtySince = now;
    const wait = Math.max(
      0,
      Math.min(this.delay, this.dirtySince + this.maxWait - now),
    );
    this.timer = window.setTimeout(() => void this.flush(), wait);
  }

  private remember(stored: StoredDraft) {
    this.drafts = [stored, ...this.drafts.filter((d) => d.id !== stored.id)];
  }

  private activate(stored: StoredDraft | null) {
    window.clearTimeout(this.timer);
    this.dirtySince = 0;
    this.sent = null;
    this.current = stored?.draft ?? createDefaultWriteDraft();
    this.saved = this.current;
    this.id = stored?.id ?? createDraftId(this.current);
    this.revision = stored?.revision ?? null;
    this.save = this.settledState();
    if (stored) storageSet(LAST_OPEN_KEY, stored.id);
    this.emit();
    return this.current;
  }

  async load() {
    loading ??= loadDrafts().finally(() => {
      loading = null;
    });
    const { drafts, target, notice } = await loading;
    this.drafts = drafts;
    this.notice = notice;
    return this.activate(target);
  }

  update(draft: WriteDraft) {
    if (!this.id) return;
    this.current = draft;
    if (!this.dirty && !this.inflight && !this.sent) {
      window.clearTimeout(this.timer);
      this.dirtySince = 0;
      clearBackup(this.id);
      this.save = this.settledState();
      this.emit();
      return;
    }
    this.backup();
    if (this.conflicted || this.inflight) return;
    if (this.save.status !== "pending") {
      this.save = { status: "pending" };
      this.emit();
    }
    this.schedule();
  }

  private async put(id: string, draft: WriteDraft, keepalive: boolean) {
    const previous = this.sent;
    this.sent = draft;
    this.backup();
    try {
      return await putDraft(id, draft, this.revision, keepalive);
    } catch (error) {
      if (!isConflict(error)) throw error;
      this.sent = previous;
      if (!previous) throw error;
      // 앞서 보낸 저장이 반영됐는데 응답만 못 받았다면 이어서 저장한다.
      const server = (await fetchDrafts()).find((d) => d.id === id);
      if (!server || !isSameDraft(server.draft, previous)) throw error;
      this.revision = server.revision;
      this.sent = draft;
      this.backup();
      return putDraft(id, draft, server.revision);
    }
  }

  /** 남은 변경을 저장한다. 실패하면 false. */
  async flush({ keepalive = false, create = false } = {}): Promise<boolean> {
    window.clearTimeout(this.timer);
    while (this.inflight) {
      if (!(await this.inflight)) return false;
      window.clearTimeout(this.timer);
    }
    const needsSave =
      this.dirty || this.sent !== null || (create && this.revision === null);
    if (!needsSave) return true;
    if (this.conflicted) return false;

    // 첫 저장 때 제목으로 파일 이름을 정한다.
    if (this.revision === null && !this.sent) {
      clearBackup(this.id);
      this.id = createDraftId(this.current);
    }
    const id = this.id;
    const draft = this.current;
    this.dirtySince = 0;
    this.save = { status: "saving" };
    this.emit();

    this.inflight = this.put(id, draft, keepalive)
      .then((stored) => {
        this.revision = stored.revision;
        this.saved = draft;
        this.sent = null;
        this.remember(stored);
        storageSet(LAST_OPEN_KEY, id);
        if (this.dirty) {
          this.backup();
          this.save = { status: "pending" };
          this.schedule();
        } else {
          clearBackup(id);
          this.save = this.settledState();
        }
        return true;
      })
      .catch((error: unknown) => {
        this.backup();
        this.save = {
          status: "error",
          message: draftErrorMessage(error),
          conflict: isConflict(error),
        };
        return false;
      })
      .finally(() => {
        this.inflight = null;
        this.emit();
      });

    if (!(await this.inflight)) return false;
    return this.dirty ? this.flush({ keepalive }) : true;
  }

  async saveAsCopy() {
    const copy = copyOf(this.current);
    const stored = await putDraft(createDraftId(copy), copy, null);
    clearBackup(this.id);
    this.drafts = await fetchDrafts().catch(() => this.drafts);
    this.remember(stored);
    this.notice = "작성하던 내용을 사본으로 저장했습니다.";
    return this.activate(stored);
  }

  /** 충돌한 내 변경을 버리고 저장된 최신 내용을 연다. */
  async discardAndReload() {
    this.drafts = await fetchDrafts();
    clearBackup(this.id);
    this.notice = null;
    return this.activate(
      this.drafts.find((d) => d.id === this.id) ?? this.drafts[0] ?? null,
    );
  }

  async open(id: string | null) {
    if (!(await this.flush())) return null;
    if (id === null) {
      this.notice = null;
      return this.activate(null);
    }
    // 다른 기기에서 고친 내용을 반영하도록 다시 읽는다.
    this.drafts = await fetchDrafts();
    if (!(await this.flush())) return null;
    const target = this.drafts.find((d) => d.id === id);
    this.notice = target ? null : "초안을 찾을 수 없습니다.";
    return this.activate(target ?? this.drafts[0] ?? null);
  }

  /** 열려 있던 초안을 지웠으면 다음에 열 초안을 돌려준다. */
  async remove(id: string) {
    const active = id === this.id;
    if (active) {
      window.clearTimeout(this.timer);
      await this.inflight;
      window.clearTimeout(this.timer);
    }
    try {
      await request(draftUrl(id), { method: "DELETE" });
    } catch (error) {
      if (active && this.dirty) this.schedule();
      throw error;
    }
    clearBackup(id);
    this.drafts = this.drafts.filter((d) => d.id !== id);
    if (!active) {
      this.emit();
      return null;
    }
    this.notice = null;
    return this.activate(this.drafts[0] ?? null);
  }

  dispose() {
    window.clearTimeout(this.timer);
    if (this.dirty && !this.conflicted) void this.flush({ keepalive: true });
  }
}
