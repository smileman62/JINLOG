import type { Ctx } from "@milkdown/kit/ctx";
import { editorViewCtx } from "@milkdown/kit/core";
import {
  headingSchema,
  paragraphSchema,
} from "@milkdown/kit/preset/commonmark";
import type { Mark, Node as ProseNode } from "@milkdown/kit/prose/model";
import type { Transaction } from "@milkdown/kit/prose/state";
import { $remark } from "@milkdown/kit/utils";
import {
  alignClassName,
  alignedBlockHtml,
  normalizeTextAlign,
  parseTextAlign,
  readAlignedBlockHtml,
  type TextAlign,
} from "@/lib/blog/text-align";

type MdNode = {
  type: string;
  value?: string;
  depth?: number;
  textAlign?: TextAlign;
  children?: MdNode[];
  url?: string;
  alt?: string | null;
  title?: string | null;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function wrapMark(mark: Mark, html: string) {
  switch (mark.type.name) {
    case "strong":
      return `<strong>${html}</strong>`;
    case "emphasis":
      return `<em>${html}</em>`;
    case "strike_through":
      return `<del>${html}</del>`;
    case "inlineCode":
      return `<code>${html}</code>`;
    case "link": {
      const href = escapeHtml(String(mark.attrs.href ?? ""));
      return `<a href="${href}">${html}</a>`;
    }
    default:
      return html;
  }
}

function serializeInline(node: ProseNode): string {
  if (node.isText) {
    let html = escapeHtml(node.text ?? "");
    for (const mark of node.marks) html = wrapMark(mark, html);
    return html;
  }
  if (node.type.name === "hardbreak") return "<br>";
  if (node.type.name === "html") return String(node.attrs.value ?? "");
  if (node.type.name === "image") {
    const src = escapeHtml(String(node.attrs.src ?? ""));
    const alt = escapeHtml(String(node.attrs.alt ?? ""));
    return `<img src="${src}" alt="${alt}">`;
  }
  let html = "";
  node.forEach((child) => {
    html += serializeInline(child);
  });
  return html;
}

function serializeBlockHtml(node: ProseNode, tag: string) {
  let inner = "";
  node.forEach((child) => {
    inner += serializeInline(child);
  });
  return alignedBlockHtml(tag, normalizeTextAlign(node.attrs.align), inner);
}

function wrapHtml(tag: string, children: MdNode[]): MdNode[] {
  return [
    { type: "html", value: `<${tag}>` },
    ...children,
    { type: "html", value: `</${tag}>` },
  ];
}

function mdastFromDom(node: Node): MdNode[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const value = node.textContent ?? "";
    return value ? [{ type: "text", value }] : [];
  }
  if (!(node instanceof HTMLElement)) return [];

  const children = [...node.childNodes].flatMap(mdastFromDom);
  switch (node.tagName) {
    case "STRONG":
    case "B":
      return [{ type: "strong", children }];
    case "EM":
    case "I":
      return [{ type: "emphasis", children }];
    case "DEL":
    case "S":
      return [{ type: "delete", children }];
    case "CODE":
      return [{ type: "inlineCode", value: node.textContent ?? "" }];
    case "A":
      return [
        {
          type: "link",
          url: node.getAttribute("href") ?? "",
          children,
        },
      ];
    case "BR":
      return [{ type: "break" }];
    case "IMG":
      return [
        {
          type: "image",
          url: node.getAttribute("src") ?? "",
          alt: node.getAttribute("alt"),
        },
      ];
    case "U":
    case "MARK":
    case "SUB":
    case "SUP":
    case "KBD":
    case "SMALL":
      return wrapHtml(node.tagName.toLowerCase(), children);
    default:
      return [{ type: "html", value: node.outerHTML }];
  }
}

function parseInnerHtml(innerHtml: string) {
  if (typeof DOMParser === "undefined") {
    return [{ type: "text", value: innerHtml.replace(/<[^>]+>/g, "") }];
  }
  const doc = new DOMParser().parseFromString(
    `<div>${innerHtml}</div>`,
    "text/html",
  );
  return [...(doc.body.firstElementChild?.childNodes ?? [])].flatMap(
    mdastFromDom,
  );
}

function alignedMdast(html: string): MdNode | null {
  const parsed = readAlignedBlockHtml(html);
  if (!parsed) return null;
  const children = parseInnerHtml(parsed.innerHtml);
  if (parsed.tag === "p") {
    return { type: "paragraph", textAlign: parsed.align, children };
  }
  return {
    type: "heading",
    depth: Number(parsed.tag.slice(1)),
    textAlign: parsed.align,
    children,
  };
}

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

export const remarkEditorAlign = $remark(
  "remark-jinlog-align",
  () => () => (tree: MdNode) => {
    walk(tree, (node, parent, index) => {
      if (!parent?.children) return;
      if (node.type === "html") {
        const aligned = alignedMdast(node.value ?? "");
        if (aligned) parent.children[index] = aligned;
        return;
      }
      if (
        node.type === "paragraph" &&
        node.children?.length === 1 &&
        node.children[0]?.type === "html"
      ) {
        const aligned = alignedMdast(node.children[0].value ?? "");
        if (aligned) parent.children[index] = aligned;
      }
    });
  },
);

function withAlign(schema: typeof paragraphSchema | typeof headingSchema) {
  return schema.extendSchema((prev) => (ctx) => {
    const spec = prev(ctx);
    return {
      ...spec,
      attrs: {
        ...spec.attrs,
        align: { default: "left" },
      },
      toDOM: (node) => {
        const rendered = spec.toDOM?.(node) ?? ["p", 0];
        if (!Array.isArray(rendered)) return rendered;
        const tag = rendered[0];
        const attrs =
          rendered[1] &&
          typeof rendered[1] === "object" &&
          !Array.isArray(rendered[1])
            ? { ...(rendered[1] as Record<string, unknown>) }
            : {};
        const align = normalizeTextAlign(node.attrs.align);
        const className = [attrs.class, alignClassName(align)]
          .filter(Boolean)
          .join(" ");
        if (className) attrs.class = className;
        const hole = rendered[rendered.length - 1] === 0 ? [0] : [];
        return [tag, attrs, ...hole];
      },
      parseDOM: spec.parseDOM?.map((rule) => ({
        ...rule,
        getAttrs: (dom) => {
          const base =
            typeof rule.getAttrs === "function" ? rule.getAttrs(dom) : {};
          if (base === false) return false;
          const element = dom instanceof HTMLElement ? dom : null;
          return {
            ...(typeof base === "object" && base ? base : {}),
            align: parseAlignFromElement(element),
          };
        },
      })),
      parseMarkdown: {
        match: spec.parseMarkdown.match,
        runner: (state, node, type) => {
          const align = normalizeTextAlign(node.textAlign);
          if (type.name === "heading") {
            state.openNode(type, {
              level: node.depth as number,
              align,
            });
          } else {
            state.openNode(type, { align });
          }
          if (node.children) state.next(node.children);
          state.closeNode();
        },
      },
      toMarkdown: {
        match: spec.toMarkdown.match,
        runner: (state, node) => {
          const align = normalizeTextAlign(node.attrs.align);
          if (align === "left") {
            spec.toMarkdown.runner(state, node);
            return;
          }
          const tag =
            node.type.name === "heading" ? `h${node.attrs.level}` : "p";
          state.addNode("html", undefined, serializeBlockHtml(node, tag));
        },
      },
    };
  });
}

function parseAlignFromElement(element: HTMLElement | null): TextAlign {
  if (!element) return "left";
  return parseTextAlign(
    element.className,
    element.getAttribute("style"),
    element.getAttribute("align"),
  );
}

export const alignedParagraphSchema = withAlign(paragraphSchema);
export const alignedHeadingSchema = withAlign(headingSchema);

function applyAlign(
  tr: Transaction,
  node: ProseNode,
  pos: number,
  align: TextAlign,
) {
  if (node.type.name !== "paragraph" && node.type.name !== "heading") {
    return tr;
  }
  return tr.setNodeMarkup(pos, undefined, {
    ...node.attrs,
    align,
  });
}

export function setTextAlign(ctx: Ctx, align: TextAlign) {
  const view = ctx.get(editorViewCtx);
  const { state } = view;
  const { from, to, empty, $from } = state.selection;
  let tr = state.tr;

  if (empty) {
    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const node = $from.node(depth);
      if (node.type.name === "paragraph" || node.type.name === "heading") {
        tr = applyAlign(tr, node, $from.before(depth), align);
        break;
      }
    }
  } else {
    state.doc.nodesBetween(from, to, (node, pos) => {
      tr = applyAlign(tr, node, pos, align);
    });
  }

  if (tr.docChanged) view.dispatch(tr.scrollIntoView());
}

export function isTextAlignActive(ctx: Ctx, align: TextAlign) {
  const view = ctx.get(editorViewCtx);
  const { $from } = view.state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth);
    if (node.type.name === "paragraph" || node.type.name === "heading") {
      return normalizeTextAlign(node.attrs.align) === align;
    }
  }
  return align === "left";
}

export function createEditorAlignPlugins() {
  return [
    remarkEditorAlign,
    alignedParagraphSchema,
    alignedHeadingSchema,
  ].flat();
}
