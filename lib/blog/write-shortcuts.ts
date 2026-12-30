export type InsertKind =
  | "h2"
  | "h3"
  | "bold"
  | "italic"
  | "quote"
  | "ul"
  | "ol"
  | "code"
  | "fence"
  | "link"
  | "hr"
  | "table"
  | "strike"
  | "underline"
  | "mark"
  | "sub"
  | "sup"
  | "kbd"
  | "small";

export type ShortcutAction = InsertKind | "undo" | "redo";

type ShortcutEvent = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
};

function normalizeKey(key: string) {
  return key.length === 1 ? key.toLowerCase() : key;
}

/** Ctrl/Cmd 조합을 글쓰기 동작으로 바꾼다. */
export function matchWriteShortcut(
  event: ShortcutEvent,
): ShortcutAction | null {
  const mod = event.ctrlKey || event.metaKey;
  if (!mod) return null;

  const key = normalizeKey(event.key);

  if (!event.altKey && !event.shiftKey && key === "z") return "undo";
  if (!event.altKey && event.shiftKey && key === "z") return "redo";
  if (!event.altKey && !event.shiftKey && key === "y") return "redo";

  if (!event.altKey && !event.shiftKey && key === "b") return "bold";
  if (!event.altKey && !event.shiftKey && key === "i") return "italic";
  if (!event.altKey && !event.shiftKey && key === "k") return "link";
  if (!event.altKey && !event.shiftKey && key === "e") return "code";
  if (!event.altKey && !event.shiftKey && key === "u") return "underline";
  if (!event.altKey && !event.shiftKey && key === ",") return "sub";
  if (!event.altKey && !event.shiftKey && key === ".") return "sup";

  if (!event.altKey && event.shiftKey && key === "x") return "strike";
  if (!event.altKey && event.shiftKey && key === "h") return "mark";
  if (!event.altKey && event.shiftKey && key === "k") return "kbd";
  if (!event.altKey && event.shiftKey && key === "e") return "fence";
  if (!event.altKey && event.shiftKey && key === "s") return "small";
  if (!event.altKey && event.shiftKey && key === "8") return "ul";
  if (!event.altKey && event.shiftKey && key === "7") return "ol";

  if (event.altKey && !event.shiftKey && key === "2") return "h2";
  if (event.altKey && !event.shiftKey && key === "3") return "h3";

  return null;
}

export const writeShortcutHints = [
  "Ctrl+Z 되돌리기",
  "Ctrl+Y 다시실행",
  "Ctrl+B 굵게",
  "Ctrl+I 기울임",
  "Ctrl+U 밑줄",
  "Ctrl+Shift+H 형광",
  "Ctrl+Shift+X 취소선",
  "Ctrl+, 아래첨자",
  "Ctrl+. 위첨자",
  "Ctrl+Shift+K 키",
  "Ctrl+K 링크",
  "Ctrl+E 코드",
] as const;
