/** Milkdown 이미지 블록과 같은 규칙으로 alt와 크기 비율을 읽는다. */

export type BlogImageAlt = {
  alt: string;
  ratio: number;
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
    };
  }

  const index = value.lastIndexOf("|");
  if (index !== -1) {
    const suffix = value.slice(index + 1);
    if (WRITTEN_RATIO.test(suffix) && formatRatio(Number(suffix)) !== null) {
      return { alt: value.slice(0, index), ratio: Number(suffix) };
    }
  }

  return { alt: value, ratio: DEFAULT_RATIO };
}
