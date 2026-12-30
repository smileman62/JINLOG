import { DraftStorageError, listDrafts } from "@/lib/blog/draft-storage";
import {
  guardWriteRequest,
  jsonError,
  jsonNoStore,
} from "@/lib/blog/write-auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await guardWriteRequest(request);
  if (denied) return denied;

  try {
    return jsonNoStore({ drafts: await listDrafts() });
  } catch (error) {
    if (error instanceof DraftStorageError) {
      return jsonError(error.message, error.status);
    }
    console.error(error);
    return jsonError("초안 목록을 불러오지 못했습니다.", 500);
  }
}
