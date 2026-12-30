import {
  BLOG_UPLOAD_MAX_BYTES,
  isAllowedUploadFile,
} from "@/lib/blog/blog-upload";

export type BlogImageUploadResult = {
  url: string;
  slug: string;
  filename: string;
};

export function collectImageFiles(data: DataTransfer | null) {
  if (!data) return [];

  const fromFiles = Array.from(data.files).filter(
    (file) => file.type.startsWith("image/") || isAllowedUploadFile(file),
  );
  if (fromFiles.length > 0) return fromFiles;

  return Array.from(data.items)
    .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
    .map((item) => item.getAsFile())
    .filter((file): file is File => Boolean(file));
}

export function imageAltFromFile(file: File) {
  const base = file.name.replace(/\.[^.]+$/, "").trim();
  if (!base || /^image$/i.test(base) || /^untitled$/i.test(base))
    return "이미지";
  return base.replace(/[\[\]]/g, "");
}

/** Vercel 함수의 요청 크기 한도(4.5MB) 안에 들어가도록 큰 이미지를 줄인다. */
const SHRINK_ABOVE_BYTES = 4 * 1024 * 1024;

async function shrinkImage(file: File): Promise<File> {
  if (file.size <= SHRINK_ABOVE_BYTES || file.type === "image/gif") {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    let scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas
        .getContext("2d")
        ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.88),
      );
      if (blob && blob.size <= SHRINK_ABOVE_BYTES) {
        const ext = blob.type === "image/webp" ? "webp" : "png";
        const base = file.name.replace(/\.[^.]+$/, "") || "image";
        return new File([blob], `${base}.${ext}`, { type: blob.type });
      }
      scale *= 0.75;
    }
  } catch {
    // 줄이지 못하면 원본으로 시도한다.
  }
  return file;
}

export async function uploadBlogImage(original: File, slug: string) {
  const file = await shrinkImage(original);
  if (!isAllowedUploadFile(file) && !file.type.startsWith("image/")) {
    throw new Error("png, jpg, webp, gif 이미지만 올릴 수 있습니다.");
  }
  if (file.size > BLOG_UPLOAD_MAX_BYTES) {
    throw new Error("이미지는 5MB 이하만 올릴 수 있습니다.");
  }

  const body = new FormData();
  body.set("file", file);
  body.set("slug", slug);

  const response = await fetch("/api/blog/uploads", {
    method: "POST",
    body,
  });

  const payload = (await response.json().catch(() => null)) as
    BlogImageUploadResult | { error?: string } | null;

  if (!response.ok) {
    const message =
      payload && "error" in payload && payload.error
        ? payload.error
        : "이미지를 저장하지 못했습니다.";
    throw new Error(message);
  }

  if (!payload || !("url" in payload) || !payload.url) {
    throw new Error("이미지를 저장하지 못했습니다.");
  }

  return payload;
}
