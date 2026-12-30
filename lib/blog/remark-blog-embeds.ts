import { parseGalleryHtml } from "./gallery";
import {
  parseYoutubeEmbedHtml,
  parseYoutubeUrl,
  youtubeIframeHtml,
} from "./youtube";

type MdNode = {
  type: string;
  value?: string;
  url?: string;
  children?: MdNode[];
};

function paragraphYoutubeId(node: MdNode) {
  if (node.type !== "paragraph" || !node.children?.length) return null;

  const meaningful = node.children.filter((child) => {
    if (child.type === "text") return Boolean(child.value?.trim());
    return child.type !== "break";
  });
  if (meaningful.length !== 1) return null;

  const only = meaningful[0];
  if (!only) return null;
  if (only.type === "text")
    return parseYoutubeUrl(only.value ?? "")?.id ?? null;
  if (only.type === "link") return parseYoutubeUrl(only.url ?? "")?.id ?? null;
  return null;
}

function transform(node: MdNode) {
  if (!node.children) return;

  node.children = node.children.map((child) => {
    if (child.type === "html" && parseGalleryHtml(child.value ?? "")) {
      return child;
    }
    if (child.type === "html") {
      const embed = parseYoutubeEmbedHtml(child.value ?? "");
      if (embed) return { type: "html", value: youtubeIframeHtml(embed.id) };
    }

    const videoId = paragraphYoutubeId(child);
    if (videoId) {
      return { type: "html", value: youtubeIframeHtml(videoId) };
    }

    transform(child);
    return child;
  });
}

/** 미리보기와 게시 글에서 단독 유튜브 링크를 임베드로 바꾼다. */
export default function remarkBlogEmbeds() {
  return (tree: MdNode) => {
    transform(tree);
  };
}
