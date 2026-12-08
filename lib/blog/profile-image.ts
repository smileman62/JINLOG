import fs from "node:fs";
import path from "node:path";
import { REPLACE_IMAGE } from "@/lib/images";

const PROFILE_DIR = path.join(
  process.cwd(),
  "public",
  "images",
  "blog",
  "profile",
);

const IMAGE_EXT = /\.(avif|gif|jpe?g|png|webp)$/i;

/** `public/images/blog/profile`에서 첫 번째 프로필 이미지 경로를 고른다. */
export function getBlogProfileImage(): string {
  if (!fs.existsSync(PROFILE_DIR)) return REPLACE_IMAGE;

  const files = fs
    .readdirSync(PROFILE_DIR)
    .filter((name) => IMAGE_EXT.test(name))
    .sort((a, b) => a.localeCompare(b));

  const preferred =
    files.find((name) => /^avatar\./i.test(name)) ?? files[0];

  return preferred ? `/images/blog/profile/${preferred}` : REPLACE_IMAGE;
}
