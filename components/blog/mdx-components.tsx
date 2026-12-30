import type { ComponentPropsWithoutRef } from "react";
import Link from "next/link";
import { BlogSizedImage } from "@/components/blog/blog-sized-image";
import {
  isUploadedBlogImage,
  parseBlogImageAlt,
} from "@/lib/blog/image-block-alt";
import { youtubeEmbedSrc } from "@/lib/blog/youtube";

function classNames(className?: string, extra?: { class?: string } | null) {
  return [className, extra?.class].filter(Boolean).join(" ");
}

function mergeClassName(
  base: string,
  props: { className?: string; class?: string },
) {
  return [base, props.className, props.class].filter(Boolean).join(" ");
}

function isBlockCode(className?: string) {
  return Boolean(className?.includes("language-"));
}

/** 게시 글과 글쓰기 미리보기가 같은 마크다운 스타일을 쓰도록 공유한다. */
export const mdxComponents = {
  a: ({ href, children, ...props }: ComponentPropsWithoutRef<"a">) => {
    if (href?.startsWith("/")) {
      return (
        <Link
          href={href}
          className="font-medium text-sky-600 underline-offset-2 hover:underline dark:text-sky-400"
          {...props}
        >
          {children}
        </Link>
      );
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-sky-600 underline-offset-2 hover:underline dark:text-sky-400"
        {...props}
      >
        {children}
      </a>
    );
  },
  h1: ({
    className,
    class: htmlClass,
    ...props
  }: ComponentPropsWithoutRef<"h1"> & { class?: string }) => (
    <h1
      className={mergeClassName(
        "mt-10 mb-10 scroll-mb-20 text-3xl font-bold tracking-tight first:mt-0 sm:text-4xl",
        { className, class: htmlClass },
      )}
      {...props}
    />
  ),
  h2: ({
    className,
    class: htmlClass,
    ...props
  }: ComponentPropsWithoutRef<"h2"> & { class?: string }) => (
    <h2
      className={mergeClassName(
        "mt-10 mb-3.5 scroll-mb-20 text-2xl font-bold tracking-tight first:mt-0 sm:text-3xl dark:border-zinc-800",
        { className, class: htmlClass },
      )}
      {...props}
    />
  ),
  h3: ({
    className,
    class: htmlClass,
    ...props
  }: ComponentPropsWithoutRef<"h3"> & { class?: string }) => (
    <h3
      className={mergeClassName(
        "mt-8 mb-3.5 scroll-mb-20 text-xl font-semibold tracking-tight first:mt-0 sm:text-2xl",
        { className, class: htmlClass },
      )}
      {...props}
    />
  ),
  h4: ({
    className,
    class: htmlClass,
    ...props
  }: ComponentPropsWithoutRef<"h4"> & { class?: string }) => (
    <h4
      className={mergeClassName(
        "mt-4 mb-3.5 scroll-mb-20 text-lg font-semibold first:mt-0",
        { className, class: htmlClass },
      )}
      {...props}
    />
  ),
  p: ({
    className,
    class: htmlClass,
    ...props
  }: ComponentPropsWithoutRef<"p"> & { class?: string }) => (
    <p
      className={mergeClassName(
        "mb-4 text-[1.05rem] leading-7 text-zinc-700 dark:text-zinc-300",
        { className, class: htmlClass },
      )}
      {...props}
    />
  ),
  ul: (props: ComponentPropsWithoutRef<"ul">) => (
    <ul
      className="mb-7 list-disc space-y-1 pl-8 text-zinc-700 dark:text-zinc-300"
      {...props}
    />
  ),
  ol: (props: ComponentPropsWithoutRef<"ol">) => (
    <ol
      className="mb-7 list-decimal space-y-1 pl-6 text-zinc-700 dark:text-zinc-300"
      {...props}
    />
  ),
  li: (props: ComponentPropsWithoutRef<"li">) => (
    <li className="leading-7" {...props} />
  ),
  blockquote: (props: ComponentPropsWithoutRef<"blockquote">) => (
    <blockquote
      className="my-6 border-l-4 border-sky-500/70 bg-zinc-50 py-3 pl-4 pr-3 text-[0.95rem] leading-relaxed text-zinc-600 dark:border-sky-400/60 dark:bg-zinc-900/50 dark:text-zinc-300 [&_p]:m-0 [&_ul]:m-0"
      {...props}
    />
  ),
  hr: (props: ComponentPropsWithoutRef<"hr">) => (
    <hr className="my-8 border-zinc-200 dark:border-zinc-800" {...props} />
  ),
  table: (props: ComponentPropsWithoutRef<"table">) => (
    <div className="mb-6 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table
        className="w-full min-w-[280px] border-collapse text-left text-sm"
        {...props}
      />
    </div>
  ),
  thead: (props: ComponentPropsWithoutRef<"thead">) => (
    <thead className="bg-zinc-50 dark:bg-zinc-900/60" {...props} />
  ),
  tbody: (props: ComponentPropsWithoutRef<"tbody">) => (
    <tbody
      className="[&_tr:last-child_td]:border-b-0 [&_tr:last-child_th]:border-b-0"
      {...props}
    />
  ),
  th: (props: ComponentPropsWithoutRef<"th">) => (
    <th
      className="border-b border-r border-zinc-200 px-4 py-2.5 font-semibold text-zinc-900 last:border-r-0 dark:border-zinc-800 dark:text-zinc-100"
      {...props}
    />
  ),
  td: (props: ComponentPropsWithoutRef<"td">) => (
    <td
      className="border-b border-r border-zinc-200 px-4 py-2.5 text-zinc-700 last:border-r-0 dark:border-zinc-800 dark:text-zinc-300"
      {...props}
    />
  ),
  tr: (props: ComponentPropsWithoutRef<"tr">) => (
    <tr className="even:bg-zinc-50/60 dark:even:bg-zinc-900/30" {...props} />
  ),
  pre: (props: ComponentPropsWithoutRef<"pre">) => <pre {...props} />,
  code: ({
    className,
    children,
    ...props
  }: ComponentPropsWithoutRef<"code">) => {
    if (isBlockCode(className)) {
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code
        className="mr-1 px-1 p-0.5 rounded-sm bg-sky-50 font-mono text-[0.875em] text-sky-800 dark:bg-sky-950/50 dark:text-sky-300"
        {...props}
      >
        {children}
      </code>
    );
  },
  strong: (props: ComponentPropsWithoutRef<"strong">) => (
    <strong
      className="font-semibold text-zinc-900 dark:text-zinc-100"
      {...props}
    />
  ),
  div: ({
    className,
    children,
    ...props
  }: ComponentPropsWithoutRef<"div"> & { class?: string }) => {
    const names = classNames(className, props);
    const cols = String(
      (props as { "data-cols"?: string; dataCols?: string })["data-cols"] ??
        (props as { dataCols?: string }).dataCols ??
        "2",
    );
    if (names.includes("jinlog-columns") || names.includes("jinlog-gallery")) {
      return (
        <div
          className={`my-6 grid gap-3 ${cols === "3" ? "grid-cols-3" : "grid-cols-2"}`}
        >
          {children}
        </div>
      );
    }
    if (names.includes("jinlog-column")) {
      return <div className="min-w-0">{children}</div>;
    }
    const { class: htmlClass, ...rest } = props;
    return (
      <div className={className ?? htmlClass} {...rest}>
        {children}
      </div>
    );
  },
  iframe: ({
    src,
    className,
    title,
    ...props
  }: ComponentPropsWithoutRef<"iframe"> & { class?: string }) => {
    const names = classNames(className, props);
    const embedSrc =
      typeof src === "string" && src.includes("youtube")
        ? src
        : typeof src === "string"
          ? src
          : "";
    if (!names.includes("jinlog-youtube") && !embedSrc.includes("youtube")) {
      return (
        <iframe src={src} className={className} title={title} {...props} />
      );
    }
    const videoId = embedSrc.split("/embed/")[1]?.split(/[?&]/)[0];
    return (
      <iframe
        src={videoId ? youtubeEmbedSrc(videoId) : embedSrc}
        title={title ?? "YouTube"}
        className="my-6 aspect-video w-full rounded-sm border-0 bg-zinc-950"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        loading="lazy"
      />
    );
  },
  img: ({
    src,
    alt,
    className,
    title,
    width,
    height,
  }: ComponentPropsWithoutRef<"img">) => {
    if (typeof src !== "string" || src.length === 0) return null;
    const parsed = parseBlogImageAlt(typeof alt === "string" ? alt : "");
    const inGallery =
      typeof className === "string" &&
      className.includes("jinlog-gallery__img");
    const widthPercent = Math.min(Math.max(parsed.ratio, 0.1), 1) * 100;
    // 편집기는 이미지 캡션을 title에 저장한다.
    const caption = inGallery ? "" : (title?.trim() ?? "");
    const imageClass = inGallery
      ? "block aspect-square h-full w-full rounded-sm object-cover"
      : `mx-auto ${caption ? "mt-6 mb-2" : "my-6"} block h-auto max-w-full rounded-sm border border-zinc-200 dark:border-zinc-800`;
    const image =
      !inGallery && (parsed.sized || isUploadedBlogImage(src)) ? (
        <BlogSizedImage
          src={src}
          alt={parsed.alt}
          ratio={parsed.ratio}
          naturalWidth={Number(width) || undefined}
          naturalHeight={Number(height) || undefined}
          className={imageClass}
        />
      ) : (
        // 미리보기·게시 본문 이미지는 외부 URL이 많아 일반 img로 맞춘다
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={parsed.alt}
          style={inGallery ? undefined : { width: `${widthPercent}%` }}
          className={imageClass}
        />
      );
    if (!caption) return image;
    // 이미지는 <p> 안에 있으므로 <figure> 대신 <span>을 쓴다.
    return (
      <>
        {image}
        <span className="mb-6 block text-center text-[0.95rem] leading-6 font-medium text-zinc-500 dark:text-zinc-400">
          {caption}
        </span>
      </>
    );
  },
  del: (props: ComponentPropsWithoutRef<"del">) => (
    <del className="text-zinc-500 line-through dark:text-zinc-400" {...props} />
  ),
  u: (props: ComponentPropsWithoutRef<"u">) => (
    <u
      className="underline decoration-[#5b8def]/70 underline-offset-2"
      {...props}
    />
  ),
  mark: (props: ComponentPropsWithoutRef<"mark">) => (
    <mark
      className="rounded-sm bg-[#fff3bf] px-0.5 text-zinc-900 dark:bg-[#5b8def]/30 dark:text-zinc-50"
      {...props}
    />
  ),
  sub: (props: ComponentPropsWithoutRef<"sub">) => (
    <sub className="text-[0.75em]" {...props} />
  ),
  sup: (props: ComponentPropsWithoutRef<"sup">) => (
    <sup className="text-[0.75em]" {...props} />
  ),
  kbd: (props: ComponentPropsWithoutRef<"kbd">) => (
    <kbd
      className="rounded-md border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.8em] text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
      {...props}
    />
  ),
  small: (props: ComponentPropsWithoutRef<"small">) => (
    <small
      className="text-[0.85em] text-zinc-500 dark:text-zinc-400"
      {...props}
    />
  ),
};
