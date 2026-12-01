"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { signIn, signUp } from "@/lib/auth-client";
import type { SocialProviderId } from "@/lib/social";

const SOCIAL_LABELS: Record<SocialProviderId, string> = {
  google: "Google",
  line: "LINE",
  twitter: "X",
  apple: "Apple",
};

export function AuthForm({
  mode,
  socialProviders = [],
}: {
  mode: "login" | "signup";
  socialProviders?: SocialProviderId[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSocial(provider: SocialProviderId) {
    setError(null);
    try {
      await signIn.social({ provider, callbackURL: "/dashboard" });
    } catch {
      setError("外部ログインの開始に失敗しました。もう一度お試しください。");
    }
  }

  const isSignup = mode === "signup";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = isSignup
        ? await signUp.email({ name, email, password })
        : await signIn.email({ email, password });
      if (result.error) {
        setError(
          isSignup
            ? "登録に失敗しました。メールアドレスが既に使われているか、パスワードが短すぎます（8文字以上）。"
            : "ログインに失敗しました。メールアドレスとパスワードを確認してください。",
        );
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("通信エラーが発生しました。もう一度お試しください。");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900";

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-16">
      <h1 className="text-center text-2xl font-semibold tracking-tight">
        家計管理アプリ
      </h1>
      <p className="mt-2 text-center text-sm text-neutral-500">
        {isSignup ? "アカウントを作成" : "ログイン"}
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 space-y-4 rounded-3xl bg-white p-6 shadow-sm"
      >
        {isSignup && (
          <label className="block">
            <span className="mb-1 block text-xs text-neutral-500">名前</span>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
            />
          </label>
        )}
        <label className="block">
          <span className="mb-1 block text-xs text-neutral-500">
            メールアドレス
          </span>
          <input
            className={inputClass}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-neutral-500">
            パスワード{isSignup ? "（8文字以上）" : ""}
          </span>
          <input
            className={inputClass}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete={isSignup ? "new-password" : "current-password"}
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-neutral-900 py-2.5 text-sm font-medium text-white hover:bg-neutral-600 disabled:opacity-50"
        >
          {submitting ? "処理中…" : isSignup ? "登録する" : "ログイン"}
        </button>
      </form>

      {socialProviders.length > 0 && (
        <div className="mt-6">
          <div className="flex items-center gap-3 text-xs text-neutral-400">
            <span className="h-px flex-1 bg-neutral-200" />
            または
            <span className="h-px flex-1 bg-neutral-200" />
          </div>
          <div className="mt-4 space-y-2.5">
            {socialProviders.map((provider) => (
              <button
                key={provider}
                type="button"
                onClick={() => void handleSocial(provider)}
                className="w-full rounded-full border border-neutral-300 bg-white py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
              >
                {SOCIAL_LABELS[provider]}
                {isSignup ? "で登録" : "でログイン"}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-neutral-500">
        {isSignup ? (
          <>
            アカウントをお持ちの方は{" "}
            <Link href="/login" className="text-neutral-900 underline">
              ログイン
            </Link>
          </>
        ) : (
          <>
            アカウントがない方は{" "}
            <Link href="/signup" className="text-neutral-900 underline">
              新規登録
            </Link>
          </>
        )}
      </p>
    </main>
  );
}
