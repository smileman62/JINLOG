import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const WRITE_SESSION_COOKIE = "jinlog-write-session";
export const WRITE_SESSION_MAX_AGE = 60 * 60 * 24 * 7;

const ATTEMPT_LIMIT = 5;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function readPassword() {
  return process.env.BLOG_WRITE_PASSWORD ?? "";
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function safeEqual(a: string, b: string) {
  return timingSafeEqual(digest(a), digest(b));
}

/** 비밀번호에서 서명 키를 만들어, 비밀번호를 바꾸면 기존 세션이 무효가 된다. */
function sign(expiresAt: string, password: string) {
  const key = digest(`jinlog-write-session:${password}`);
  return createHmac("sha256", key).update(expiresAt).digest("base64url");
}

export function isWritePasswordConfigured() {
  return readPassword().length > 0;
}

export function checkWritePassword(input: string) {
  const password = readPassword();
  return password.length > 0 && safeEqual(input, password);
}

export function createWriteSession() {
  const expiresAt = String(Date.now() + WRITE_SESSION_MAX_AGE * 1000);
  return `${expiresAt}.${sign(expiresAt, readPassword())}`;
}

export const writeSessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: WRITE_SESSION_MAX_AGE,
};

export async function hasWriteSession() {
  const token = (await cookies()).get(WRITE_SESSION_COOKIE)?.value;
  const password = readPassword();
  if (!token || !password) return false;

  const [expiresAt, signature, ...rest] = token.split(".");
  if (!expiresAt || !signature || rest.length > 0) return false;
  if (!/^\d+$/.test(expiresAt) || Number(expiresAt) <= Date.now()) {
    return false;
  }
  return safeEqual(signature, sign(expiresAt, password));
}

function clientKey(request: Request) {
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local"
  );
}

export function isLoginBlocked(request: Request) {
  const entry = attempts.get(clientKey(request));
  if (!entry) return false;
  if (entry.resetAt <= Date.now()) {
    attempts.delete(clientKey(request));
    return false;
  }
  return entry.count >= ATTEMPT_LIMIT;
}

export function recordLoginFailure(request: Request) {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (entry.resetAt <= now) attempts.delete(key);
  }
  const key = clientKey(request);
  const entry = attempts.get(key);
  if (entry) entry.count += 1;
  else attempts.set(key, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
}

export function clearLoginFailures(request: Request) {
  attempts.delete(clientKey(request));
}

export function jsonNoStore(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export function jsonError(message: string, status: number) {
  return jsonNoStore({ error: message }, status);
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** 통과하면 null, 막아야 하면 응답을 돌려준다. */
export async function guardWriteRequest(request: Request) {
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return jsonError("허용되지 않은 요청입니다.", 403);
  }
  if (!(await hasWriteSession())) {
    return jsonError(
      "로그인이 만료되었습니다. 새로고침 후 다시 로그인해 주세요.",
      401,
    );
  }
  return null;
}
