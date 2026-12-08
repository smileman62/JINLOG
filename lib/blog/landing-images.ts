import fs from "node:fs";
import path from "node:path";
import { REPLACE_IMAGE } from "@/lib/images";

const LANDING_IMAGE_DIR = path.join(
  process.cwd(),
  "public",
  "images",
  "blog",
  "landing",
);

const IMAGE_EXT = /\.(avif|gif|jpe?g|png|webp)$/i;

/** `public/images/blog/landing` 안의 히어로 이미지 경로 목록 */
export function getLandingHeroImages(): string[] {
  if (!fs.existsSync(LANDING_IMAGE_DIR)) return [];

  return fs
    .readdirSync(LANDING_IMAGE_DIR)
    .filter((file) => IMAGE_EXT.test(file))
    .sort((a, b) => a.localeCompare(b))
    .map((file) => `/images/blog/landing/${file}`);
}

/** 요청마다 히어로 이미지 하나를 랜덤으로 고른다. 없으면 대체 이미지. */
export function pickLandingHeroImage(): string {
  const images = getLandingHeroImages();
  if (images.length === 0) return REPLACE_IMAGE;
  return images[Math.floor(Math.random() * images.length)] ?? REPLACE_IMAGE;
}
