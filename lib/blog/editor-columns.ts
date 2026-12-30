import type { Ctx, MilkdownPlugin } from "@milkdown/kit/ctx";
import { editorViewCtx } from "@milkdown/kit/core";
import { blockContainerTypes } from "@milkdown/kit/preset/commonmark";
import type { Node as ProseNode } from "@milkdown/kit/prose/model";
import type { EditorView, NodeViewConstructor } from "@milkdown/kit/prose/view";
import { $nodeSchema, $remark, $view } from "@milkdown/kit/utils";
import {
  columnOpenHtml,
  columnsOpenHtml,
  divCloseHtml,
  isColumnOpen,
  isDivClose,
  loosenColumnsMarkdown,
  parseColumnsOpen,
  type ColumnCount,
} from "@/lib/blog/columns";
import { parseGalleryHtml, type GalleryImage } from "@/lib/blog/gallery";

type MdNode = {
  type: string;
  value?: string;
  url?: string;
  alt?: string | null;
  title?: string | null;
  cols?: ColumnCount;
  children?: MdNode[];
};

function htmlValue(node: MdNode) {
  if (node.type === "html") return node.value ?? "";
  if (
    node.type === "paragraph" &&
    node.children?.length === 1 &&
    node.children[0]?.type === "html"
  ) {
    return node.children[0].value ?? "";
  }
  return null;
}

function emptyParagraph(): MdNode {
  return { type: "paragraph", children: [] };
}

function imageBlockFromGallery(image: GalleryImage): MdNode {
  return {
    type: "image-block",
    url: image.src,
    alt: image.alt,
    title: "",
  };
}

function columnNode(children: MdNode[]): MdNode {
  return {
    type: "jinlog-column",
    children: children.length > 0 ? children : [emptyParagraph()],
  };
}

const IMAGE_MARKDOWN = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/;

function blocksFromColumnMarkdown(markdown: string): MdNode[] {
  const chunks = markdown
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
  const lines =
    chunks.length > 1
      ? chunks
      : markdown
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
  if (lines.length === 0) return [emptyParagraph()];

  return lines.map((line) => {
    const image = line.match(IMAGE_MARKDOWN);
    if (image) {
      return {
        type: "image-block",
        url: image[2],
        alt: image[1] ?? "",
        title: image[3] ?? "",
      };
    }
    return {
      type: "paragraph",
      children: [{ type: "text", value: line }],
    };
  });
}

function columnsFromBlob(html: string): MdNode | null {
  const trimmed = html.trim();
  if (
    parseColumnsOpen(trimmed) ||
    isColumnOpen(trimmed) ||
    isDivClose(trimmed)
  ) {
    return null;
  }
  const open = trimmed.match(
    /^<div\s+class="jinlog-columns"\s+data-cols="([23])"\s*>/i,
  );
  if (!open || !trimmed.toLowerCase().endsWith("</div>")) return null;

  const loosened = loosenColumnsMarkdown(trimmed);
  const cols: ColumnCount = open[1] === "3" ? 3 : 2;
  const columns: MdNode[] = [];
  const columnPattern = /<div\s+class="jinlog-column"\s*>([\s\S]*?)<\/div>/gi;

  for (const match of loosened.matchAll(columnPattern)) {
    columns.push(columnNode(blocksFromColumnMarkdown(match[1] ?? "")));
  }

  if (columns.length === 0) return null;
  while (columns.length < cols) columns.push(columnNode([]));
  return {
    type: "jinlog-columns",
    cols,
    children: columns.slice(0, cols),
  };
}

function columnsFromGallery(html: string): MdNode | null {
  const parsed = parseGalleryHtml(html);
  if (!parsed || parsed.images.length < 2) return null;
  const cols: ColumnCount = parsed.images.length >= 3 ? 3 : 2;
  return {
    type: "jinlog-columns",
    cols,
    children: parsed.images
      .slice(0, cols)
      .map((image) => columnNode([imageBlockFromGallery(image)])),
  };
}

function assembleChildren(children: MdNode[]): MdNode[] {
  const next: MdNode[] = [];

  for (let index = 0; index < children.length; index += 1) {
    const child = children[index];
    if (!child) continue;

    const html = htmlValue(child);
    if (html) {
      const gallery = columnsFromGallery(html);
      if (gallery) {
        next.push(gallery);
        continue;
      }

      const blob = columnsFromBlob(html);
      if (blob) {
        next.push(blob);
        continue;
      }

      const cols = parseColumnsOpen(html);
      if (cols) {
        const columns: MdNode[][] = [];
        let current: MdNode[] | null = null;
        let cursor = index + 1;
        let closed = false;

        while (cursor < children.length) {
          const item = children[cursor];
          if (!item) break;
          const itemHtml = htmlValue(item);

          if (itemHtml && parseColumnsOpen(itemHtml)) break;

          if (itemHtml && isColumnOpen(itemHtml)) {
            current = [];
            columns.push(current);
            cursor += 1;
            continue;
          }

          if (itemHtml && isDivClose(itemHtml)) {
            if (current) {
              current = null;
              cursor += 1;
              continue;
            }
            closed = true;
            cursor += 1;
            break;
          }

          if (current) current.push(item);
          cursor += 1;
        }

        if (closed && columns.length > 0) {
          while (columns.length < cols) columns.push([]);
          next.push({
            type: "jinlog-columns",
            cols,
            children: columns.slice(0, cols).map(columnNode),
          });
          index = cursor - 1;
          continue;
        }
      }
    }

    if (child.children) child.children = assembleChildren(child.children);
    next.push(child);
  }

  return next;
}

export const remarkEditorColumns = $remark(
  "remark-jinlog-columns",
  () => () => (tree: MdNode) => {
    if (tree.children) tree.children = assembleChildren(tree.children);
  },
);

export const columnSchema = $nodeSchema("jinlogColumn", () => ({
  content: "block+",
  defining: true,
  isolating: true,
  parseDOM: [{ tag: 'div[data-type="jinlog-column"]' }],
  toDOM: () => [
    "div",
    { "data-type": "jinlog-column", class: "jinlog-column-block" },
    0,
  ],
  parseMarkdown: {
    match: ({ type }) => type === "jinlog-column",
    runner: (state, node, type) => {
      state.openNode(type);
      if (node.children?.length) state.next(node.children);
      else state.next([{ type: "paragraph", children: [] }]);
      state.closeNode();
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === "jinlogColumn",
    runner: (state, node) => {
      state.addNode("html", undefined, columnOpenHtml());
      state.next(node.content);
      state.addNode("html", undefined, divCloseHtml());
    },
  },
}));

export const columnsSchema = $nodeSchema("jinlogColumns", () => ({
  content: "jinlogColumn+",
  group: "block",
  defining: true,
  isolating: true,
  attrs: {
    cols: { default: 2 },
  },
  parseDOM: [
    {
      tag: 'div[data-type="jinlog-columns"]',
      getAttrs: (dom) => {
        if (!(dom instanceof HTMLElement)) return false;
        return { cols: Number(dom.dataset.cols) === 3 ? 3 : 2 };
      },
    },
  ],
  toDOM: (node) => [
    "div",
    {
      "data-type": "jinlog-columns",
      "data-cols": String(node.attrs.cols),
      class: "jinlog-columns-block",
    },
    0,
  ],
  parseMarkdown: {
    match: ({ type }) => type === "jinlog-columns",
    runner: (state, node, type) => {
      state.openNode(type, {
        cols: Number(node.cols) === 3 ? 3 : 2,
      });
      if (node.children?.length) state.next(node.children);
      else {
        const cols = Number(node.cols) === 3 ? 3 : 2;
        state.next(
          Array.from({ length: cols }, () => ({
            type: "jinlog-column",
            children: [{ type: "paragraph", children: [] }],
          })),
        );
      }
      state.closeNode();
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === "jinlogColumns",
    runner: (state, node) => {
      const cols = Number(node.attrs.cols) === 3 ? 3 : 2;
      state.addNode("html", undefined, columnsOpenHtml(cols));
      state.next(node.content);
      state.addNode("html", undefined, divCloseHtml());
    },
  },
}));

function unwrapColumns(view: EditorView, getPos: () => number | undefined) {
  const pos = getPos();
  if (pos == null) return;
  const node = view.state.doc.nodeAt(pos);
  if (!node) return;

  const blocks: ProseNode[] = [];
  node.forEach((column) => {
    column.forEach((child) => {
      blocks.push(child);
    });
  });

  const paragraph = view.state.schema.nodes.paragraph;
  const replacement =
    blocks.length > 0 ? blocks : paragraph ? [paragraph.create()] : [];
  view.dispatch(
    view.state.tr
      .replaceWith(pos, pos + node.nodeSize, replacement)
      .scrollIntoView(),
  );
}

export const columnsView = $view(
  columnsSchema.node,
  (): NodeViewConstructor => {
    return (initialNode, view, getPos) => {
      const dom = document.createElement("div");
      const bar = document.createElement("div");
      const unwrap = document.createElement("button");
      const grid = document.createElement("div");

      const sync = (node: ProseNode) => {
        const cols = Number(node.attrs.cols) === 3 ? 3 : 2;
        dom.className = "jinlog-columns-block";
        dom.dataset.cols = String(cols);
        grid.className = "jinlog-columns-block__grid";
        grid.dataset.cols = String(cols);
      };

      bar.className = "jinlog-columns-block__bar";
      unwrap.type = "button";
      unwrap.textContent = "열 해제";
      unwrap.addEventListener("mousedown", (event) => {
        event.preventDefault();
      });
      unwrap.addEventListener("click", (event) => {
        event.preventDefault();
        unwrapColumns(view, getPos);
      });
      bar.append(unwrap);
      sync(initialNode);
      dom.append(bar, grid);

      return {
        dom,
        contentDOM: grid,
        update: (node) => {
          if (node.type !== initialNode.type) return false;
          sync(node);
          return true;
        },
        stopEvent: (event) => {
          const target = event.target;
          return target instanceof Node && bar.contains(target);
        },
        ignoreMutation: (mutation) =>
          mutation.type !== "selection" && !grid.contains(mutation.target),
      };
    };
  },
);

function replaceCurrentBlock(ctx: Ctx, node: ProseNode) {
  const view = ctx.get(editorViewCtx);
  const { state } = view;
  const { $from } = state.selection;
  view.dispatch(
    state.tr.replaceWith($from.before(), $from.after(), node).scrollIntoView(),
  );
}

export function insertColumns(ctx: Ctx, cols: ColumnCount) {
  const view = ctx.get(editorViewCtx);
  const columns = view.state.schema.nodes.jinlogColumns;
  const column = view.state.schema.nodes.jinlogColumn;
  const paragraph = view.state.schema.nodes.paragraph;
  if (!columns || !column || !paragraph) return;

  replaceCurrentBlock(
    ctx,
    columns.create(
      { cols },
      Array.from({ length: cols }, () =>
        column.create(null, paragraph.create()),
      ),
    ),
  );
}

const columnsBlockContainerPlugin: MilkdownPlugin = (ctx) => {
  if (ctx.isInjected(blockContainerTypes.key)) {
    ctx.update(blockContainerTypes.key, (types) =>
      types.includes("jinlog-column") ? types : [...types, "jinlog-column"],
    );
  }
  return () => undefined;
};

export function createEditorColumnPlugins() {
  return [
    remarkEditorColumns,
    columnsBlockContainerPlugin,
    columnSchema,
    columnsSchema,
    columnsView,
  ].flat();
}
