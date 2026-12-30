import type { Ctx } from "@milkdown/kit/ctx";
import { editorViewCtx } from "@milkdown/kit/core";
import type { Node as ProseNode } from "@milkdown/kit/prose/model";
import { Plugin, PluginKey } from "@milkdown/kit/prose/state";
import type { EditorView, NodeViewConstructor } from "@milkdown/kit/prose/view";
import { $nodeSchema, $prose, $remark, $view } from "@milkdown/kit/utils";
import { createEditorColumnPlugins } from "@/lib/blog/editor-columns";
import {
  parseYoutubeEmbedHtml,
  parseYoutubeUrl,
  youtubeEmbedSrc,
  youtubeIframeHtml,
} from "@/lib/blog/youtube";

type MdNode = {
  type: string;
  value?: string;
  url?: string;
  children?: MdNode[];
  videoId?: string;
};

function walk(
  node: MdNode,
  visit: (node: MdNode, parent: MdNode | null, index: number) => void,
) {
  const children = node.children;
  if (!children) return;
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];
    if (!child) continue;
    visit(child, node, index);
    walk(child, visit);
  }
}

function paragraphYoutube(node: MdNode) {
  if (node.type !== "paragraph" || !node.children?.length) return null;
  const meaningful = node.children.filter((child) => {
    if (child.type === "text") return Boolean(child.value?.trim());
    return child.type !== "break";
  });
  if (meaningful.length !== 1) return null;
  const only = meaningful[0];
  if (!only) return null;
  if (only.type === "text") return parseYoutubeUrl(only.value ?? "");
  if (only.type === "link") return parseYoutubeUrl(only.url ?? "");
  return null;
}

function youtubeFromHtml(value: string) {
  const youtube = parseYoutubeEmbedHtml(value);
  if (!youtube) return null;
  return {
    type: "jinlog-youtube",
    url: youtube.url,
    videoId: youtube.id,
  } satisfies MdNode;
}

function embedFromHtml(value: string) {
  return youtubeFromHtml(value);
}

function isEmbedNode(node: MdNode) {
  return node.type === "jinlog-youtube";
}

function liftEmbedsFromParagraphs(node: MdNode) {
  if (!node.children) return;
  node.children = node.children.flatMap((child) => {
    liftEmbedsFromParagraphs(child);
    if (
      child.type === "paragraph" &&
      child.children?.length === 1 &&
      child.children[0] &&
      isEmbedNode(child.children[0])
    ) {
      return [child.children[0]];
    }
    return [child];
  });
}

export const remarkEditorEmbeds = $remark(
  "remark-jinlog-embeds",
  () => () => (tree: MdNode) => {
    walk(tree, (node, parent, index) => {
      if (!parent?.children) return;

      if (node.type === "html") {
        const embed = embedFromHtml(node.value ?? "");
        if (embed) parent.children[index] = embed;
        return;
      }

      if (
        node.type === "paragraph" &&
        node.children?.length === 1 &&
        node.children[0]?.type === "html"
      ) {
        const embed = embedFromHtml(node.children[0].value ?? "");
        if (embed) parent.children[index] = embed;
        return;
      }

      const youtube = paragraphYoutube(node);
      if (!youtube) return;
      parent.children[index] = {
        type: "jinlog-youtube",
        url: youtube.url,
        videoId: youtube.id,
      };
    });
    liftEmbedsFromParagraphs(tree);
  },
);

export const youtubeSchema = $nodeSchema("jinlog-youtube", () => ({
  group: "block",
  atom: true,
  isolating: true,
  selectable: true,
  draggable: true,
  attrs: {
    url: { default: "" },
    videoId: { default: "" },
  },
  parseDOM: [
    {
      tag: 'div[data-type="jinlog-youtube"]',
      getAttrs: (dom) => {
        if (!(dom instanceof HTMLElement)) return false;
        return {
          url: dom.dataset.url ?? "",
          videoId: dom.dataset.videoId ?? "",
        };
      },
    },
  ],
  toDOM: (node) => [
    "div",
    {
      "data-type": "jinlog-youtube",
      "data-url": node.attrs.url,
      "data-video-id": node.attrs.videoId,
    },
  ],
  parseMarkdown: {
    match: ({ type }) => type === "jinlog-youtube",
    runner: (state, node, type) => {
      state.addNode(type, {
        url: String(node.url ?? ""),
        videoId: String(node.videoId ?? ""),
      });
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === "jinlog-youtube",
    runner: (state, node) => {
      const videoId = String(node.attrs.videoId ?? "");
      if (!videoId) return;
      state.addNode("html", undefined, youtubeIframeHtml(videoId));
    },
  },
}));

function setNodeAttrs(
  view: EditorView,
  getPos: () => number | undefined,
  attrs: Record<string, unknown>,
) {
  const pos = getPos();
  if (pos == null) return;
  const node = view.state.doc.nodeAt(pos);
  if (!node) return;
  view.dispatch(
    view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs }),
  );
}

function replaceNode(
  view: EditorView,
  getPos: () => number | undefined,
  next: ProseNode[],
) {
  const pos = getPos();
  if (pos == null) return;
  const node = view.state.doc.nodeAt(pos);
  if (!node) return;
  const paragraph = view.state.schema.nodes.paragraph;
  const replacement =
    next.length > 0 ? next : paragraph ? [paragraph.create()] : [];
  view.dispatch(
    view.state.tr.replaceWith(pos, pos + node.nodeSize, replacement),
  );
}

export const youtubeView = $view(
  youtubeSchema.node,
  (): NodeViewConstructor => {
    return (initialNode, view, getPos) => {
      const dom = document.createElement("div");
      dom.className = "jinlog-youtube-block";

      const render = (node: ProseNode) => {
        const videoId = String(node.attrs.videoId ?? "");
        const url = String(node.attrs.url ?? "");
        dom.replaceChildren();

        if (videoId) {
          const frame = document.createElement("iframe");
          frame.src = youtubeEmbedSrc(videoId);
          frame.title = "YouTube";
          frame.allow =
            "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
          frame.allowFullscreen = true;
          frame.loading = "lazy";
          const remove = document.createElement("button");
          remove.type = "button";
          remove.className = "jinlog-youtube-block__remove";
          remove.textContent = "삭제";
          remove.addEventListener("click", (event) => {
            event.preventDefault();
            replaceNode(view, getPos, []);
          });
          dom.append(frame, remove);
          return;
        }

        const form = document.createElement("form");
        form.className = "jinlog-youtube-block__form";
        const field = document.createElement("input");
        field.type = "url";
        field.placeholder = "https://youtu.be/...";
        field.value = url;
        const submit = document.createElement("button");
        submit.type = "submit";
        submit.textContent = "임베드";
        form.append(field, submit);
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const parsed = parseYoutubeUrl(field.value);
          if (!parsed) {
            field.setCustomValidity("유튜브 링크를 넣어 주세요.");
            field.reportValidity();
            return;
          }
          field.setCustomValidity("");
          setNodeAttrs(view, getPos, { url: parsed.url, videoId: parsed.id });
        });
        dom.append(form);
        queueMicrotask(() => field.focus());
      };

      render(initialNode);
      return {
        dom,
        update: (node) => {
          if (node.type !== initialNode.type) return false;
          render(node);
          return true;
        },
        stopEvent: () => true,
        ignoreMutation: () => true,
      };
    };
  },
);

function convertYoutubeParagraph(view: EditorView) {
  const { state } = view;
  const { $from } = state.selection;
  if (!$from.parent.isTextblock) return false;
  const parsed = parseYoutubeUrl($from.parent.textContent);
  if (!parsed) return false;
  const type = state.schema.nodes["jinlog-youtube"];
  if (!type) return false;
  view.dispatch(
    state.tr.replaceWith(
      $from.before(),
      $from.after(),
      type.create({ url: parsed.url, videoId: parsed.id }),
    ),
  );
  return true;
}

export const embedInputPlugin = $prose(() => {
  return new Plugin({
    key: new PluginKey("jinlog-embed-input"),
    props: {
      handlePaste(view, event) {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        const parsed = parseYoutubeUrl(text);
        if (!parsed) return false;
        const { $from } = view.state.selection;
        if (!$from.parent.isTextblock) return false;
        const current = $from.parent.textContent.trim();
        if (current && current !== text.trim()) return false;
        const type = view.state.schema.nodes["jinlog-youtube"];
        if (!type) return false;
        view.dispatch(
          view.state.tr.replaceWith(
            $from.before(),
            $from.after(),
            type.create({ url: parsed.url, videoId: parsed.id }),
          ),
        );
        return true;
      },
      handleKeyDown(view, event) {
        if (event.key !== "Enter" || event.shiftKey) return false;
        return convertYoutubeParagraph(view);
      },
    },
  });
});

function replaceCurrentBlock(ctx: Ctx, node: ProseNode) {
  const view = ctx.get(editorViewCtx);
  const { state } = view;
  const { $from } = state.selection;
  const from = $from.before();
  const to = $from.after();
  view.dispatch(state.tr.replaceWith(from, to, node).scrollIntoView());
}

export function insertYoutube(ctx: Ctx) {
  const view = ctx.get(editorViewCtx);
  const type = view.state.schema.nodes["jinlog-youtube"];
  if (!type) return;
  replaceCurrentBlock(ctx, type.create({ url: "", videoId: "" }));
}

export function createEditorEmbedPlugins() {
  return [
    remarkEditorEmbeds,
    youtubeSchema,
    youtubeView,
    embedInputPlugin,
    createEditorColumnPlugins(),
  ].flat();
}
