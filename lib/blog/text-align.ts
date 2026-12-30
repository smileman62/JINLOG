export type TextAlign = "left" | "center" | "right";

const ALIGN_CLASS: Record<Exclude<TextAlign, "left">, string> = {
  center: "jinlog-align-center",
  right: "jinlog-align-right",
};

export function normalizeTextAlign(value: unknown): TextAlign {
  return value === "center" || value === "right" ? value : "left";
}

export function alignClassName(align: TextAlign) {
  return align === "left" ? "" : ALIGN_CLASS[align];
}

export function parseTextAlign(
  className?: string | null,
  style?: string | null,
  align?: string | null,
): TextAlign {
  const fromClass = className ?? "";
  if (
    fromClass.includes("jinlog-align-center") ||
    fromClass.includes("text-center")
  ) {
    return "center";
  }
  if (
    fromClass.includes("jinlog-align-right") ||
    fromClass.includes("text-right")
  ) {
    return "right";
  }
  const fromStyle = style?.match(/text-align\s*:\s*(left|center|right)/i)?.[1];
  if (fromStyle === "center" || fromStyle === "right" || fromStyle === "left") {
    return fromStyle;
  }
  if (align === "center" || align === "right" || align === "left") return align;
  return "left";
}

export function alignedBlockHtml(
  tag: string,
  align: TextAlign,
  innerHtml: string,
) {
  const className = alignClassName(align);
  const classAttr = className ? ` class="${className}"` : "";
  return `<${tag}${classAttr}>${innerHtml}</${tag}>`;
}

export function readAlignedBlockHtml(value: string) {
  const html = value.trim();
  const match = html.match(/^<(p|h[1-6])\b([^>]*)>([\s\S]*)<\/\1>$/i);
  if (!match) return null;
  const tag = match[1]!.toLowerCase();
  const attrs = match[2] ?? "";
  const className = attrs.match(/\bclass\s*=\s*("([^"]*)"|'([^']*)')/i);
  const style = attrs.match(/\bstyle\s*=\s*("([^"]*)"|'([^']*)')/i);
  const alignAttr = attrs.match(/\balign\s*=\s*("([^"]*)"|'([^']*)')/i);
  const align = parseTextAlign(
    className?.[2] ?? className?.[3],
    style?.[2] ?? style?.[3],
    alignAttr?.[2] ?? alignAttr?.[3],
  );
  if (align === "left") return null;
  return {
    tag,
    align,
    innerHtml: match[3] ?? "",
  };
}
