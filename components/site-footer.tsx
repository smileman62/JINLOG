import { siteName } from "@/lib/site";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto w-full border-t border-zinc-100 dark:border-zinc-800/80">
      <div className="mx-auto flex w-full max-w-[104rem] flex-col items-center justify-center gap-1 px-4 py-8 sm:px-8 lg:px-16 lg:py-10">
        <p className="text-[13px] text-zinc-400 dark:text-zinc-500">
          © {year} {siteName}. All rights reserved.
        </p>
        <p className="break-keep text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Designed &amp; developed by 김진성
        </p>
      </div>
    </footer>
  );
}
