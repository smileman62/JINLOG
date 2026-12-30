import {
  DraftStorageError,
  deleteDraft,
  saveDraft,
} from "@/lib/blog/draft-storage";
import { normalizePostSlug } from "@/lib/blog/slug";
import {
  guardWriteRequest,
  jsonError,
  jsonNoStore,
} from "@/lib/blog/write-auth";
import { DRAFT_MAX_LENGTH, normalizeWriteDraft } from "@/lib/blog/write-draft";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

function failure(error: unknown) {
  if (error instanceof DraftStorageError) {
    return jsonError(error.message, error.status);
  }
  console.error(error);
  return jsonError("초안을 저장하지 못했습니다.", 500);
}

export async function PUT(request: Request, { params }: Context) {
  const denied = await guardWriteRequest(request);
  if (denied) return denied;

  const id = normalizePostSlug((await params).id);
  const text = await request.text();
  if (text.length > DRAFT_MAX_LENGTH) {
    return jsonError("초안이 너무 길어 저장할 수 없습니다.", 413);
  }

  let payload: { draft?: unknown; revision?: unknown } | null = null;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = null;
  }
  const draft = normalizeWriteDraft(payload?.draft);
  if (!draft) return jsonError("초안 형식이 올바르지 않습니다.", 400);
  const revision =
    typeof payload?.revision === "string" ? payload.revision : null;

  try {
    return jsonNoStore(await saveDraft(id, draft, revision));
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const denied = await guardWriteRequest(request);
  if (denied) return denied;

  try {
    await deleteDraft(normalizePostSlug((await params).id));
    return jsonNoStore({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
