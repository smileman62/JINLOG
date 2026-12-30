const YOUTUBE_ID = /^[\w-]{11}$/;

const YOUTUBE_HOST =
  /^(?:www\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be)$/i;

export type YoutubeVideo = {
  id: string;
  url: string;
};

function hostnameOf(url: URL) {
  return url.hostname.replace(/\.$/, "");
}

export function parseYoutubeUrl(value: string): YoutubeVideo | null {
  const trimmed = value.trim().replaceAll("\\:", ":");
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!YOUTUBE_HOST.test(hostnameOf(url))) return null;

  let id = "";
  if (hostnameOf(url).toLowerCase() === "youtu.be") {
    id = url.pathname.split("/").filter(Boolean)[0] ?? "";
  } else if (url.pathname === "/watch") {
    id = url.searchParams.get("v") ?? "";
  } else {
    const parts = url.pathname.split("/").filter(Boolean);
    if (
      parts[0] === "embed" ||
      parts[0] === "shorts" ||
      parts[0] === "live" ||
      parts[0] === "v"
    ) {
      id = parts[1] ?? "";
    }
  }

  if (!YOUTUBE_ID.test(id)) return null;
  return { id, url: trimmed };
}

export function youtubeEmbedSrc(id: string) {
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

export function youtubeIframeHtml(id: string) {
  const src = youtubeEmbedSrc(id);
  return `<iframe class="jinlog-youtube" src="${src}" title="YouTube" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>`;
}

export function parseYoutubeEmbedHtml(value: string) {
  const match = value
    .trim()
    .match(
      /<iframe\b[^>]*\bsrc="(https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/[\w-]{11})"/i,
    );
  if (!match?.[1]) return null;
  return parseYoutubeUrl(match[1].replace("/embed/", "/watch?v="));
}
