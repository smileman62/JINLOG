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

/** seed가 있으면 같은 값을 유지하고, 없으면 랜덤. 이미지 없으면 대체 이미지. */
export function pickLandingHeroImage(seed?: string | null): string {
  const images = getLandingHeroImages();
  if (images.length === 0) return REPLACE_IMAGE;

  if (seed == null || seed === "") {
    return images[Math.floor(Math.random() * images.length)] ?? REPLACE_IMAGE;
  }

  const parsed = Number.parseInt(seed, 10);
  const index = Number.isFinite(parsed)
    ? Math.abs(parsed) % images.length
    : 0;
  return images[index] ?? REPLACE_IMAGE;
}
