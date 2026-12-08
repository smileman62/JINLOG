"use client";

import { SafeImage } from "@/components/ui/safe-image";

type BlogLandingProfilePhotoProps = {
  src: string;
};

export function BlogLandingProfilePhoto({ src }: BlogLandingProfilePhotoProps) {
  return (
    <SafeImage
      src={src}
      alt="김진성 프로필"
      fill
      className="object-cover"
      sizes="160px"
      priority
    />
  );
}
