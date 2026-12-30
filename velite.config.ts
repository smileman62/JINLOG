import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineCollection, defineConfig, s } from "velite";
import rehypePrettyCode from "rehype-pretty-code";
import rehypeRaw from "rehype-raw";
import remarkBreaks from "remark-breaks";
import rehypeImageBreaks from "./lib/blog/rehype-image-breaks";
import rehypeImageSize from "./lib/blog/rehype-image-size";
import rehypeKeepCodeMeta from "./lib/blog/rehype-keep-code-meta";
import remarkBlogEmbeds from "./lib/blog/remark-blog-embeds";

const jinlogLight = JSON.parse(
  readFileSync(join(process.cwd(), "lib/shiki/jinlog-light.json"), "utf-8"),
);
const jinlogDark = JSON.parse(
  readFileSync(join(process.cwd(), "lib/shiki/jinlog-dark.json"), "utf-8"),
);

const posts = defineCollection({
  name: "Post",
  pattern: "posts/**/*.mdx",
  schema: s
    .object({
      title: s.string(),
      description: s.string(),
      date: s.isodate(),
      tags: s.array(s.string()),
      published: s.boolean(),
      cover: s.string().optional(),
      body: s.mdx(),
      slug: s.path(),
    })
    .transform((data) => {
      const segments = data.slug.split("/").filter(Boolean);
      const fileSlug = segments[segments.length - 1] ?? data.slug;

      return {
        ...data,
        slug: fileSlug,
      };
    }),
});

export default defineConfig({
  root: "content",
  output: {
    data: ".velite",
    clean: false,
  },
  mdx: {
    // 편집기·미리보기와 같이 일반 마크다운으로 해석한다. 출력은 그대로 React 코드다.
    format: "md",
    // 한 번 줄바꿈 → <br>, 빈 줄 → 새 <p>
    remarkPlugins: [remarkBreaks, remarkBlogEmbeds],
    rehypePlugins: [
      rehypeKeepCodeMeta,
      rehypeRaw,
      rehypeImageBreaks,
      rehypeImageSize,
      [
        rehypePrettyCode,
        {
          theme: {
            light: jinlogLight,
            dark: jinlogDark,
          },
          keepBackground: false,
          defaultLang: "plaintext",
          bypassInlineCode: true,
          grid: true,
        },
      ],
    ],
  },
  collections: { posts },
});
