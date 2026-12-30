export type ColumnCount = 2 | 3;

const COLUMNS_OPEN =
  /^<div\s+class="jinlog-columns"\s+data-cols="([23])"\s*>$/i;
const COLUMN_OPEN = /^<div\s+class="jinlog-column"\s*>$/i;
const DIV_CLOSE = /^<\/div>$/i;

export function parseColumnsOpen(value: string): ColumnCount | null {
  const match = value.trim().match(COLUMNS_OPEN);
  if (!match) return null;
  return match[1] === "3" ? 3 : 2;
}

export function isColumnOpen(value: string) {
  return COLUMN_OPEN.test(value.trim());
}

export function isDivClose(value: string) {
  return DIV_CLOSE.test(value.trim());
}

export function columnsOpenHtml(cols: ColumnCount) {
  return `<div class="jinlog-columns" data-cols="${cols}">`;
}

export function columnOpenHtml() {
  return `<div class="jinlog-column">`;
}

export function divCloseHtml() {
  return `</div>`;
}

const OPEN_COLUMNS_TAG =
  /<div\s+class="jinlog-columns"\s+data-cols="[23]"\s*>/i;
const OPEN_DIV_TAG = /<div\b/gi;
const CLOSE_DIV_TAG = /<\/div>/gi;

function findMatchingDivEnd(source: string, openIndex: number) {
  const openEnd = source.indexOf(">", openIndex);
  if (openEnd < 0) return -1;

  let depth = 1;
  let cursor = openEnd + 1;

  while (cursor < source.length && depth > 0) {
    OPEN_DIV_TAG.lastIndex = cursor;
    CLOSE_DIV_TAG.lastIndex = cursor;
    const nextOpen = OPEN_DIV_TAG.exec(source);
    const nextClose = CLOSE_DIV_TAG.exec(source);
    if (!nextClose) return -1;

    if (nextOpen && nextOpen.index < nextClose.index) {
      depth += 1;
      cursor = nextOpen.index + nextOpen[0].length;
      continue;
    }

    depth -= 1;
    cursor = nextClose.index + nextClose[0].length;
    if (depth === 0) return cursor;
  }

  return -1;
}

function loosenColumnsBlock(html: string) {
  const cols = parseColumnsOpen(
    html.slice(0, html.indexOf(">") + 1).replace(/\s+/g, " "),
  );
  if (!cols) return html;

  const innerStart = html.indexOf(">") + 1;
  const innerEnd = html.toLowerCase().lastIndexOf("</div>");
  if (innerEnd < innerStart) return html;

  const inner = html.slice(innerStart, innerEnd);
  const columns: string[] = [];
  let cursor = 0;

  while (cursor < inner.length) {
    const rest = inner.slice(cursor);
    const columnMatch = rest.match(/<div\s+class="jinlog-column"\s*>/i);
    if (!columnMatch || columnMatch.index == null) break;

    const columnOpenAt = cursor + columnMatch.index;
    const columnEnd = findMatchingDivEnd(inner, columnOpenAt);
    if (columnEnd < 0) break;

    const columnHtml = inner.slice(columnOpenAt, columnEnd);
    const contentStart = columnHtml.indexOf(">") + 1;
    const contentEnd = columnHtml.toLowerCase().lastIndexOf("</div>");
    columns.push(columnHtml.slice(contentStart, contentEnd).trim());
    cursor = columnEnd;
  }

  if (columns.length === 0) return html;

  while (columns.length < cols) columns.push("");

  const body = columns
    .slice(0, cols)
    .map((content) => {
      const normalized = /\n\s*\n/.test(content)
        ? content
        : content
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .join("\n\n");
      const innerMarkdown = normalized ? `\n\n${normalized}\n\n` : "\n\n";
      return `${columnOpenHtml()}${innerMarkdown}${divCloseHtml()}`;
    })
    .join("\n\n");

  return `${columnsOpenHtml(cols)}\n\n${body}\n\n${divCloseHtml()}`;
}

/** CommonMark는 빈 줄에서 HTML 블록을 끊으므로, 열 HTML 앞뒤에 빈 줄을 맞춘다. */
export function loosenColumnsMarkdown(markdown: string) {
  let result = "";
  let cursor = 0;

  while (cursor < markdown.length) {
    const rest = markdown.slice(cursor);
    const match = rest.match(OPEN_COLUMNS_TAG);
    if (!match || match.index == null) {
      result += rest;
      break;
    }

    const openAt = cursor + match.index;
    result += markdown.slice(cursor, openAt);
    const end = findMatchingDivEnd(markdown, openAt);
    if (end < 0) {
      result += markdown.slice(openAt);
      break;
    }

    result += loosenColumnsBlock(markdown.slice(openAt, end));
    cursor = end;
  }

  return result;
}
