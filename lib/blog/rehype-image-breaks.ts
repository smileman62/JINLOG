type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

function isElement(node: HastNode, tagName: string) {
  return node.type === "element" && node.tagName === tagName;
}

function isBreak(node: HastNode) {
  return isElement(node, "br");
}

function isImage(node: HastNode) {
  return isElement(node, "img");
}

function isWhitespace(node: HastNode) {
  return node.type === "text" && !(node.value ?? "").trim();
}

function hasImage(node: HastNode): boolean {
  if (isImage(node)) return true;
  return Boolean(node.children?.some(hasImage));
}

function trimBreakEdges(children: HastNode[]) {
  let start = 0;
  let end = children.length;

  while (
    start < end &&
    (isBreak(children[start]) || isWhitespace(children[start]))
  ) {
    start += 1;
  }
  while (
    end > start &&
    (isBreak(children[end - 1]) || isWhitespace(children[end - 1]))
  ) {
    end -= 1;
  }

  return children.slice(start, end);
}

function hasMeaningfulContent(children: HastNode[]) {
  return children.some((child) => {
    if (isWhitespace(child) || isBreak(child)) return false;
    if (child.type === "text") return Boolean(child.value?.trim());
    return true;
  });
}

function stripBreaksAroundImages(children: HastNode[]) {
  const remove = new Set<number>();

  for (let index = 0; index < children.length; index += 1) {
    if (!isImage(children[index])) continue;

    let left = index - 1;
    while (left >= 0 && isWhitespace(children[left])) left -= 1;
    while (left >= 0 && isBreak(children[left])) {
      remove.add(left);
      left -= 1;
      while (left >= 0 && isWhitespace(children[left])) left -= 1;
    }

    let right = index + 1;
    while (right < children.length && isWhitespace(children[right])) right += 1;
    while (right < children.length && isBreak(children[right])) {
      remove.add(right);
      right += 1;
      while (right < children.length && isWhitespace(children[right])) {
        right += 1;
      }
    }
  }

  return children.filter((_, index) => !remove.has(index));
}

function splitParagraphAroundImages(paragraph: HastNode): HastNode[] {
  const children = stripBreaksAroundImages(paragraph.children ?? []);
  const pieces: HastNode[] = [];
  let buffer: HastNode[] = [];

  const flushText = () => {
    const trimmed = trimBreakEdges(buffer);
    if (hasMeaningfulContent(trimmed)) {
      pieces.push({
        ...paragraph,
        children: trimmed,
      });
    }
    buffer = [];
  };

  for (const child of children) {
    if (isImage(child)) {
      flushText();
      pieces.push({
        ...paragraph,
        children: [child],
      });
      continue;
    }
    buffer.push(child);
  }

  flushText();
  return pieces.length > 0 ? pieces : [paragraph];
}

function transform(node: HastNode) {
  if (!node.children) return;

  const nextChildren: HastNode[] = [];
  for (const child of node.children) {
    if (isElement(child, "p") && hasImage(child)) {
      nextChildren.push(...splitParagraphAroundImages(child));
      continue;
    }
    transform(child);
    nextChildren.push(child);
  }

  node.children = stripBreaksAroundImages(nextChildren);
}

/** 이미지 바로 위아래의 remark-breaks `<br>`를 없애고, 이미지는 독립 블록으로 둔다. */
export default function rehypeImageBreaks() {
  return (tree: HastNode) => {
    transform(tree);
  };
}
