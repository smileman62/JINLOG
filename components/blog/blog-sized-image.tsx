"use client";

import { useEffect, useRef, useState } from "react";
import { blogImageWidth } from "@/lib/blog/image-block-alt";

type BlogSizedImageProps = {
  src: string;
  alt: string;
  ratio: number;
  naturalWidth?: number;
  naturalHeight?: number;
  className: string;
};

/** 편집기에서 정한 크기 그대로 이미지를 보여 준다. */
export function BlogSizedImage({
  src,
  alt,
  ratio,
  naturalWidth,
  naturalHeight,
  className,
}: BlogSizedImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [measured, setMeasured] = useState<{ src: string; width: number }>();
  const width =
    naturalWidth || (measured?.src === src ? measured.width : undefined);

  // 하이드레이션 전에 이미 로드된 이미지는 onLoad가 오지 않는다.
  useEffect(() => {
    const image = ref.current;
    if (!naturalWidth && image?.complete && image.naturalWidth) {
      setMeasured({ src, width: image.naturalWidth });
    }
  }, [src, naturalWidth]);

  return (
    // 미리보기·게시 본문 이미지는 외부 URL이 많아 일반 img로 맞춘다
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      width={naturalWidth}
      height={naturalHeight}
      onLoad={
        naturalWidth
          ? undefined
          : (event) =>
              setMeasured({ src, width: event.currentTarget.naturalWidth })
      }
      style={{ width: blogImageWidth(ratio, width) }}
      className={className}
    />
  );
}
