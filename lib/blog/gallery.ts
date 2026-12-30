export type GalleryImage = {
  src: string;
  alt: string;
};

export type GalleryBlock = {
  cols: 2 | 3;
  images: GalleryImage[];
};

const GALLERY_OPEN = /^<div\s+class="jinlog-gallery"\s+data-cols="([23])"\s*>/i;
const IMG_TAG = /<img\b([^>]*)\/?>/gi;

function decodeAttr(value: string) {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function encodeAttr(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
}

function readAttr(attrs: string, name: string) {
  const match = attrs.match(
    new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"),
  );
  return decodeAttr(match?.[2] ?? match?.[3] ?? "");
}

export function parseGalleryHtml(value: string): GalleryBlock | null {
  const html = value.trim();
  const open = html.match(GALLERY_OPEN);
  if (!open || !html.endsWith("</div>")) return null;

  const images: GalleryImage[] = [];
  for (const match of html.matchAll(IMG_TAG)) {
    const attrs = match[1] ?? "";
    const src = readAttr(attrs, "src");
    if (!src) continue;
    images.push({ src, alt: readAttr(attrs, "alt") });
  }

  const cols = Number(open[1]) === 3 ? 3 : 2;
  return { cols, images };
}

export function serializeGalleryHtml(block: GalleryBlock) {
  const images = block.images.filter((image) => image.src);
  const cols = images.length >= 3 ? 3 : 2;
  const tags = images
    .map(
      (image) =>
        `<img class="jinlog-gallery__img" src="${encodeAttr(image.src)}" alt="${encodeAttr(image.alt)}" />`,
    )
    .join("\n");
  return `<div class="jinlog-gallery" data-cols="${cols}">\n${tags}\n</div>`;
}

export function filledGalleryImages(images: GalleryImage[]) {
  return images.filter((image) => image.src.trim().length > 0);
}
