// 認証コード（OTP）メールの送信まわり
// RESEND_API_KEY が環境変数にあるときだけ有効になる。
// 送信は Resend の API を直接叩く（SDK 追加なし）。
// 注意: 送信元 onboarding@resend.dev は Resend の検証用ドメインで、
// 届くのは Resend アカウント所有者のメールアドレス宛てのみ。
// 独自ドメインを検証すれば誰にでも送れるようになる。

export function isEmailOtpEnabled(): boolean {
return Boolean(process.env.RESEND_API_KEY);
}

export async function sendOtpEmail(email: string, otp: string): Promise<void> {
const apiKey = process.env.RESEND_API_KEY;
if (!apiKey) return;
const res = await fetch("https://api.resend.com/emails", {
method: "POST",
headers: {
Authorization: `Bearer ${apiKey}`,
"Content-Type": "application/json",
},
body: JSON.stringify({
from: "家計管理アプリ <onboarding@resend.dev>",
to: [email],
subject: "認証コードのお知らせ",
text: [
"家計管理アプリの認証コードです。",
"",
`認証コード: ${otp}`,
"",
"このコードは5分間有効です。",
"心当たりがない場合は、このメールを無視してください。",
].join("\n"),
}),
});
if (!res.ok) {
// 送信失敗でも認証フロー自体は止めない（サーバーログにだけ残す）
console.error("OTPメール送信に失敗:", res.status, await res.text());
}
}
