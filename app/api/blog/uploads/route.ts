import {
  BLOG_UPLOAD_MAX_BYTES,
  createUploadFilename,
  detectImageType,
  sanitizeUploadSlug,
} from "@/lib/blog/blog-upload";
import { DraftStorageError, getDraftStorage } from "@/lib/blog/draft-storage";
import {
  guardWriteRequest,
  jsonError,
  jsonNoStore,
} from "@/lib/blog/write-auth";
import { slugifyTitle } from "@/lib/blog/write-draft";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const denied = await guardWriteRequest(request);
  if (denied) return denied;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError("업로드 형식이 올바르지 않습니다.", 400);
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return jsonError("이미지 파일이 필요합니다.", 400);
  }

  if (file.size <= 0) {
    return jsonError("빈 파일은 업로드할 수 없습니다.", 400);
  }

  if (file.size > BLOG_UPLOAD_MAX_BYTES) {
    return jsonError("이미지는 5MB 이하만 올릴 수 있습니다.", 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectImageType(bytes);
  if (!detected) {
    return jsonError("png, jpg, webp, gif 이미지만 올릴 수 있습니다.", 415);
  }

  const rawSlug = String(formData.get("slug") ?? "");
  const slug = sanitizeUploadSlug(rawSlug, slugifyTitle);
  const filename = createUploadFilename(detected);

  try {
    const storage = getDraftStorage();
    // Vercel 함수는 4.5MB가 넘는 응답을 보낼 수 없다.
    if (storage.kind === "github" && bytes.length > 4 * 1024 * 1024) {
      return jsonError("이 이미지는 4MB 이하만 올릴 수 있습니다.", 413);
    }
    await storage.writeImage(slug, filename, bytes);
  } catch (error) {
    if (error instanceof DraftStorageError) {
      return jsonError(error.message, error.status);
    }
    console.error(error);
    return jsonError("이미지를 저장하지 못했습니다.", 500);
  }

  const url = `/images/blog/${slug}/${filename}`;
  return jsonNoStore({ url, slug, filename });
}
