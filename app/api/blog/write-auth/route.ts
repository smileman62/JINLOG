import { cookies } from "next/headers";
import {
  WRITE_SESSION_COOKIE,
  checkWritePassword,
  clearLoginFailures,
  createWriteSession,
  isLoginBlocked,
  isSameOrigin,
  isWritePasswordConfigured,
  jsonError,
  jsonNoStore,
  recordLoginFailure,
  writeSessionCookieOptions,
} from "@/lib/blog/write-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return jsonError("허용되지 않은 요청입니다.", 403);
  }
  if (!isWritePasswordConfigured()) {
    return jsonError("글쓰기 비밀번호가 설정되지 않았습니다.", 503);
  }
  if (isLoginBlocked(request)) {
    return jsonError(
      "시도가 너무 많습니다. 10분 뒤에 다시 시도해 주세요.",
      429,
    );
  }

  const body = (await request.json().catch(() => null)) as {
    password?: unknown;
  } | null;
  const password = typeof body?.password === "string" ? body.password : "";

  if (!checkWritePassword(password)) {
    recordLoginFailure(request);
    await new Promise((resolve) => setTimeout(resolve, 600));
    return jsonError("비밀번호가 맞지 않습니다.", 401);
  }

  clearLoginFailures(request);
  (await cookies()).set(
    WRITE_SESSION_COOKIE,
    createWriteSession(),
    writeSessionCookieOptions,
  );
  return jsonNoStore({ ok: true });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) {
    return jsonError("허용되지 않은 요청입니다.", 403);
  }
  (await cookies()).delete(WRITE_SESSION_COOKIE);
  return jsonNoStore({ ok: true });
}
