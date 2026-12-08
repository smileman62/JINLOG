"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useState } from "react";
import { REPLACE_IMAGE } from "@/lib/images";

type SafeImageProps = Omit<ImageProps, "src" | "onError"> & {
  src?: ImageProps["src"] | null;
};

function resolveSrc(src: SafeImageProps["src"]): string {
  if (!src) return REPLACE_IMAGE;
  if (typeof src === "string") {
    const trimmed = src.trim();
    return trimmed.length > 0 ? trimmed : REPLACE_IMAGE;
  }
  return src.src || REPLACE_IMAGE;
}

/** src가 없거나 로드에 실패하면 `replaceImage.png`로 대체한다. */
export function SafeImage({ src, alt, ...props }: SafeImageProps) {
  const resolved = resolveSrc(src);
  const [current, setCurrent] = useState(resolved);

  useEffect(() => {
    setCurrent(resolveSrc(src));
  }, [src]);

  return (
    <Image
      {...props}
      alt={alt}
      src={current}
      onError={() => {
        if (current !== REPLACE_IMAGE) {
          setCurrent(REPLACE_IMAGE);
        }
      }}
    />
  );
}
