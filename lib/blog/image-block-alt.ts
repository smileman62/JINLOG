/** Milkdown 이미지 블록과 같은 규칙으로 alt와 크기 비율을 읽는다. */

export type BlogImageAlt = {
  alt: string;
  ratio: number;
  /** 편집기가 크기 비율을 기록한 이미지인지 */
  sized: boolean;
};

const DEFAULT_RATIO = 1;
const WHOLE_ALT_RATIO = /^\d+\.\d+$/;
const WRITTEN_RATIO = /^\d+\.\d{2}$/;

function formatRatio(ratio: number) {
  const formatted = ratio.toFixed(2);
  return WRITTEN_RATIO.test(formatted) && Number(formatted) > 0
    ? formatted
    : null;
}

export function parseBlogImageAlt(value: string): BlogImageAlt {
  if (WHOLE_ALT_RATIO.test(value)) {
    const written = formatRatio(Number(value));
    return {
      alt: "",
      ratio: written === null ? DEFAULT_RATIO : Number(written),
      sized: true,
    };
  }

  const index = value.lastIndexOf("|");
  if (index !== -1) {
    const suffix = value.slice(index + 1);
    if (WRITTEN_RATIO.test(suffix) && formatRatio(Number(suffix)) !== null) {
      return {
        alt: value.slice(0, index),
        ratio: Number(suffix),
        sized: true,
      };
    }
  }

  return { alt: value, ratio: DEFAULT_RATIO, sized: false };
}

const UPLOADED_IMAGE =
  /^\/images\/blog\/[^/]+\/\d{8}-\d{6}-[\w-]*\.(?:png|jpg|webp|gif)$/;

/** 편집기에서 올린 이미지는 비율이 생략돼 있어도 편집기 규칙을 따른다. */
export function isUploadedBlogImage(src: string) {
  return UPLOADED_IMAGE.test(src);
}

/**
 * 편집기와 같은 너비를 구한다.
 * 원본 너비와 본문 너비 중 작은 값에 비율을 곱한다.
 */
export function blogImageWidth(ratio: number, naturalWidth?: number) {
  const relative = `${Number((ratio * 100).toFixed(2))}%`;
  if (!naturalWidth) return relative;
  const absolute = `${Number((naturalWidth * ratio).toFixed(2))}px`;
  return `min(${absolute}, ${relative})`;
}
