import type { Metadata } from "next";
import { BlogWriteStudio } from "@/components/blog/write/blog-write-studio";
import { WriteLogin } from "@/components/blog/write/write-login";
import { getDraftStorageKind } from "@/lib/blog/draft-storage";
import {
  hasWriteSession,
  isWritePasswordConfigured,
} from "@/lib/blog/write-auth";

export const metadata: Metadata = {
  title: "글쓰기",
  description: "JINLOG 마크다운 초안 작성·미리보기",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function BlogWritePage() {
  if (!(await hasWriteSession())) {
    return (
      <WriteLogin
        configured={isWritePasswordConfigured()}
        showSetupHint={process.env.NODE_ENV === "development"}
      />
    );
  }
  return <BlogWriteStudio storage={getDraftStorageKind()} />;
}
