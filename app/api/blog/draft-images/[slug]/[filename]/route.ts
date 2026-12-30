import { detectImageType, sanitizeUploadSlug } from "@/lib/blog/blog-upload";
import { getDraftStorage, getDraftStorageKind } from "@/lib/blog/draft-storage";
import { normalizePostSlug } from "@/lib/blog/slug";
import { hasWriteSession } from "@/lib/blog/write-auth";
import { slugifyTitle } from "@/lib/blog/write-draft";

export const runtime = "nodejs";

type Context = { params: Promise<{ slug: string; filename: string }> };

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/** public에 없는 /images/blog 이미지를 초안 저장소에서 찾아 로그인한 사용자에게만 보여준다. */
export async function GET(_request: Request, { params }: Context) {
  if (getDraftStorageKind() !== "github" || !(await hasWriteSession())) {
    return notFound();
  }

  const raw = await params;
  const slug = normalizePostSlug(raw.slug);
  const filename = normalizePostSlug(raw.filename);
  if (
    sanitizeUploadSlug(slug, slugifyTitle) !== slug ||
    !/^[\w-]+\.(png|jpg|webp|gif)$/.test(filename)
  ) {
    return notFound();
  }

  try {
    const bytes = await getDraftStorage().readImage(slug, filename);
    const type = bytes && detectImageType(bytes);
    if (!bytes || !type) return notFound();
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(error);
    return notFound();
  }
}
