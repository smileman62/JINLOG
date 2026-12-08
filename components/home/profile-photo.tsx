"use client";

import { SafeImage } from "@/components/ui/safe-image";

export function ProfilePhoto() {
  return (
    <SafeImage
      src="/images/profile.png"
      alt="김진성 프로필"
      fill
      className="object-cover"
      sizes="200px"
      priority
    />
  );
}
