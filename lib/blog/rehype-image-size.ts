import { readFile } from "node:fs/promises";
import path from "node:path";
import { getImageMetadata } from "velite";
import { isUploadedBlogImage, parseBlogImageAlt } from "./image-block-alt";

type HastNode = {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

function collect(node: HastNode, found: Record<string, unknown>[] = []) {
  if (node.type === "element" && node.tagName === "img" && node.properties) {
    found.push(node.properties);
  }
  node.children?.forEach((child) => collect(child, found));
  return found;
}

async function readSize(src: string) {
  const root = path.join(process.cwd(), "public");
  try {
    const file = path.resolve(root, `.${decodeURIComponent(src)}`);
    if (!file.startsWith(root + path.sep)) return undefined;
    return await getImageMetadata(await readFile(file));
  } catch {
    // 크기를 읽지 못하면 브라우저에서 잰다.
    return undefined;
  }
}

/** 빌드할 때 원본 크기를 넣어 두어 첫 화면부터 편집기와 같은 크기로 그린다. */
export default function rehypeImageSize() {
  return async (tree: HastNode) => {
    await Promise.all(
      collect(tree).map(async (properties) => {
        const { src, alt } = properties;
        if (typeof src !== "string" || !src.startsWith("/")) return;
        const { sized } = parseBlogImageAlt(typeof alt === "string" ? alt : "");
        if (!sized && !isUploadedBlogImage(src)) return;
        const size = await readSize(src);
        if (!size) return;
        properties.width = size.width;
        properties.height = size.height;
      }),
    );
  };
}
