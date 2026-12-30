export const BLOG_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

export const BLOG_UPLOAD_ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export type BlogUploadImageType = (typeof BLOG_UPLOAD_ALLOWED_TYPES)[number];

const EXT_BY_TYPE: Record<BlogUploadImageType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

const RESERVED_SLUGS = new Set(["landing", "profile"]);

export function isBlogUploadImageType(
  value: string,
): value is BlogUploadImageType {
  return (BLOG_UPLOAD_ALLOWED_TYPES as readonly string[]).includes(value);
}

export function extensionForUploadType(type: BlogUploadImageType) {
  return EXT_BY_TYPE[type];
}

/** 경로 조작을 막기 위해 slugify 결과와 예약 폴더만 검사한다. */
export function sanitizeUploadSlug(
  raw: string,
  slugify: (value: string) => string,
) {
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("\0")
  ) {
    return "untitled";
  }
  const slug = slugify(raw);
  if (!slug || RESERVED_SLUGS.has(slug)) return "untitled";
  if (slug.includes("..") || slug.includes("/") || slug.includes("\\")) {
    return "untitled";
  }
  return slug;
}

export function detectImageType(bytes: Uint8Array): BlogUploadImageType | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function createUploadFilename(
  type: BlogUploadImageType,
  now = new Date(),
) {
  const pad = (value: number, size = 2) => String(value).padStart(size, "0");
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    "-",
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("");
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${stamp}-${suffix}.${extensionForUploadType(type)}`;
}

export function isAllowedUploadFile(file: File) {
  if (file.size <= 0 || file.size > BLOG_UPLOAD_MAX_BYTES) return false;
  if (file.type && isBlogUploadImageType(file.type)) return true;
  return /\.(png|jpe?g|webp|gif)$/i.test(file.name);
}
