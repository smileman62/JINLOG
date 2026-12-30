"use client";

import { useState, type FormEvent } from "react";

export function WriteLogin({
  configured,
  showSetupHint,
}: {
  configured: boolean;
  showSetupHint: boolean;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password || pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/blog/write-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        window.location.reload();
        return;
      }
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(payload?.error ?? "로그인하지 못했습니다.");
      setPassword("");
    } catch {
      setError("서버에 연결하지 못했습니다.");
    }
    setPending(false);
  };

  return (
    <section className="mx-auto my-12 w-full max-w-sm rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)] dark:border-zinc-800 dark:bg-[#12151c] dark:shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
      <p className="font-[family-name:var(--font-space-mono)] text-[0.72rem] tracking-[0.16em] text-[#5b8def] uppercase">
        Write
      </p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">글쓰기</h1>

      {configured ? (
        <form onSubmit={submit} className="mt-5 space-y-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              비밀번호
            </span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              autoFocus
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="비밀번호를 입력하세요"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-[#5b8def]/50 focus:bg-white dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-950"
            />
          </label>
          {error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={pending || !password}
            className="w-full rounded-full bg-[#5b8def] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#4a7adf] disabled:opacity-50"
          >
            {pending ? "확인 중…" : "들어가기"}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
          {showSetupHint ? (
            <>
              글쓰기 비밀번호가 아직 없습니다. 프로젝트의 <code>.env</code>{" "}
              파일에 <code>BLOG_WRITE_PASSWORD=비밀번호</code>를 추가하고 개발
              서버를 다시 시작해 주세요.
            </>
          ) : (
            "지금은 글쓰기를 사용할 수 없습니다."
          )}
        </p>
      )}
    </section>
  );
}
