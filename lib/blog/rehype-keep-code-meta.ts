type HastNode = {
  type: string;
  tagName?: string;
  data?: { meta?: string };
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

function transform(node: HastNode) {
  if (node.tagName === "code" && node.data?.meta) {
    node.properties = { ...node.properties, metastring: node.data.meta };
  }
  node.children?.forEach(transform);
}

/** rehype-raw가 지우는 코드 블록 부가 정보(title 등)를 속성으로 옮겨 둔다. */
export default function rehypeKeepCodeMeta() {
  return (tree: HastNode) => {
    transform(tree);
  };
}
