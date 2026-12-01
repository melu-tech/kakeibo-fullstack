"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient, signIn, signUp } from "@/lib/auth-client";
import type { SocialProviderId } from "@/lib/social";

const SOCIAL_LABELS: Record<SocialProviderId, string> = {
  google: "Google",
  line: "LINE",
  twitter: "X",
  apple: "Apple",
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}

function LineIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="#06C755"
        d="M12 2.5c5.25 0 9.5 3.58 9.5 8 0 4.42-4.25 8-9.5 8-1.05 0-2.07-.14-3-.4-.36.7-1.05 1.6-2.1 2.24-.24.15-.53-.08-.44-.35.2-.63.47-1.6.5-2.35C4.05 16.6 2.5 13.75 2.5 10.5c0-4.42 4.25-8 9.5-8z"
      />
      <text
        x="12"
        y="13.6"
        textAnchor="middle"
        fontSize="5.4"
        fontWeight="800"
        fill="#ffffff"
        letterSpacing="0.2"
      >
        LINE
      </text>
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fill="currentColor"
        d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.1zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
      />
    </svg>
  );
}

const SOCIAL_ICONS: Record<SocialProviderId, () => React.JSX.Element> = {
  google: GoogleIcon,
  line: LineIcon,
  twitter: XIcon,
  apple: AppleIcon,
};

// ログイン／登録ページの装飾背景（ぼんやり光る色玉と舞う花びら）
function AuthDecor() {
  const rand = (i: number, seed: number) => {
    const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const petals = Array.from({ length: 10 }, (_, i) => ({
    key: i,
    style: {
      left: `${rand(i, 1) * 100}%`,
      width: 9 + rand(i, 2) * 8,
      height: 7 + rand(i, 3) * 6,
      animationDuration: `${10 + rand(i, 4) * 9}s`,
      animationDelay: `${-rand(i, 5) * 18}s`,
    } as React.CSSProperties,
  }));
  return (
    <div className="auth-decor" aria-hidden="true">
      <span
        className="auth-blob"
        style={{
          width: 340,
          height: 340,
          background: "#fbcfe8",
          top: -90,
          left: -70,
        }}
      />
      <span
        className="auth-blob"
        style={{
          width: 300,
          height: 300,
          background: "#bfdbfe",
          bottom: -80,
          right: -60,
          animationDelay: "-6s",
        }}
      />
      <span
        className="auth-blob"
        style={{
          width: 200,
          height: 200,
          background: "#bbf7d0",
          top: "38%",
          left: "58%",
          animationDelay: "-3s",
        }}
      />
      {petals.map((p) => (
        <span key={p.key} className="petal" style={p.style} />
      ))}
    </div>
  );
}

export function AuthForm({
  mode,
  socialProviders = [],
  otpEnabled = false,
}: {
  mode: "login" | "signup";
  socialProviders?: SocialProviderId[];
  otpEnabled?: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // 新規登録後のメール認証コード確認ステップ
  const [step, setStep] = useState<"info" | "code">("info");
  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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
      // 新規登録＋OTP有効時は、その場で認証コード確認ステップへ
      // （コードは登録と同時にメールへ自動送信されている）
      if (isSignup && otpEnabled) {
        setStep("code");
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

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setVerifying(true);
    try {
      const result = await authClient.emailOtp.verifyEmail({ email, otp });
      if (result.error) {
        setError("コードが違うか、有効期限（5分）が切れています。");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("通信エラーが発生しました。もう一度お試しください。");
    } finally {
      setVerifying(false);
    }
  }

  async function handleResendOtp() {
    setError(null);
    setNotice(null);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email,
        type: "email-verification",
      });
      if (result.error) {
        setError("コードの再送に失敗しました。少し待ってからお試しください。");
        return;
      }
      setNotice("認証コードを再送しました。");
    } catch {
      setError("通信エラーが発生しました。もう一度お試しください。");
    }
  }

  const inputClass =
    "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900";

  // 認証コード確認ステップ（新規登録の続き、その場で確認する）
  if (isSignup && step === "code") {
    return (
      <div className="auth-page">
        <AuthDecor />
        <main className="relative z-[1] mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-16">
        <h1 className="auth-title text-center text-3xl font-bold tracking-tight">
          家計管理アプリ
        </h1>
        <p className="mt-2 text-center text-sm text-neutral-500">
          メール認証
        </p>

        <form
          onSubmit={handleVerifyOtp}
          className="auth-card mt-8 space-y-4 rounded-[1.75rem] bg-white/85 p-6 shadow-xl ring-1 ring-black/5 backdrop-blur"
        >
          <p className="text-sm leading-relaxed text-neutral-600">
            認証コードを <span className="font-medium">{email}</span>{" "}
            に送りました。メールに届いた6桁のコードを入力してください（5分間有効）。
          </p>
          <label className="block">
            <span className="mb-1 block text-xs text-neutral-500">
              認証コード
            </span>
            <input
              className={`${inputClass} text-center text-lg tracking-[0.4em]`}
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
              }
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="------"
            />
          </label>

          {error && <p className="text-sm text-red-600">{error}</p>}
          {notice && <p className="text-sm text-emerald-600">{notice}</p>}

          <button
            type="submit"
            disabled={verifying || otp.length !== 6}
            className="w-full rounded-full bg-neutral-900 py-2.5 text-sm font-medium text-white hover:bg-neutral-600 disabled:opacity-50"
          >
            {verifying ? "確認中…" : "確認してはじめる"}
          </button>

          <button
            type="button"
            onClick={() => void handleResendOtp()}
            className="w-full rounded-full border border-neutral-300 bg-white py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
          >
            コードを再送する
          </button>

          <button
            type="button"
            onClick={() => {
              setStep("info");
              setError(null);
              setNotice(null);
            }}
            className="w-full py-1 text-sm text-neutral-500 underline"
          >
            入力画面にもどる
          </button>
        </form>
        </main>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <AuthDecor />
      <main className="relative z-[1] mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-16">
      <h1 className="auth-title text-center text-3xl font-bold tracking-tight">
        家計管理アプリ
      </h1>
      <p className="mt-2 text-center text-sm text-neutral-500">
        {isSignup ? "アカウントを作成" : "ログイン"}
      </p>

      <form
        onSubmit={handleSubmit}
        className="auth-card mt-8 space-y-4 rounded-[1.75rem] bg-white/85 p-6 shadow-xl ring-1 ring-black/5 backdrop-blur"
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
            {socialProviders.map((provider) => {
              const Icon = SOCIAL_ICONS[provider];
              return (
                <button
                  key={provider}
                  type="button"
                  onClick={() => void handleSocial(provider)}
                  className="flex w-full items-center justify-center gap-2.5 rounded-full border border-neutral-300 bg-white py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  <Icon />
                  {SOCIAL_LABELS[provider]}
                  {isSignup ? "で登録" : "でログイン"}
                </button>
              );
            })}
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

      <p className="mt-3 text-center text-xs text-neutral-400">
        <Link href="/privacy" className="underline">
          プライバシーポリシー
        </Link>
      </p>
      </main>
    </div>
  );
}
