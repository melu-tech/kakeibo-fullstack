import Link from "next/link";

export const metadata = {
  title: "プライバシーポリシー | 家計管理アプリ",
};

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "1. 取得する情報",
    body: [
      "本アプリは、利用にあたり次の情報を取得します。",
      "・アカウント情報：名前、メールアドレス（パスワードは暗号化（ハッシュ化）して保存し、平文では保存しません）",
      "・外部サービスでログインした場合に、そのサービスから提供される名前、メールアドレス、プロフィール画像のURL（Google、LINE）",
      "・利用者が本アプリに登録した収支記録（日付、金額、カテゴリ、メモ、タグ）",
      "・ログインせずに利用する場合、収支記録は利用者の端末内（ブラウザのローカルストレージ）にのみ保存され、サーバーへは送信されません",
    ],
  },
  {
    title: "2. 利用目的",
    body: [
      "取得した情報は、次の目的にのみ利用します。",
      "・本人確認およびログインの提供",
      "・収支記録の保存・表示など、本アプリの機能の提供と維持",
    ],
  },
  {
    title: "3. 第三者への提供",
    body: [
      "取得した情報を、利用者の同意なく第三者に販売・提供することはありません。ただし、法令に基づく開示請求があった場合はこの限りではありません。",
    ],
  },
  {
    title: "4. 外部サービスの利用",
    body: [
      "本アプリは、運営のために次の外部サービスを利用しており、必要な範囲で情報が送信されます。",
      "・Vercel（ホスティング）",
      "・Turso（データベース）",
      "・Google、LINE（ログイン機能を利用した場合）",
      "・Sentry（エラー監視。エラー発生時に、エラー内容や利用環境に関する情報が送信される場合があります）",
    ],
  },
  {
    title: "5. 情報の管理と削除",
    body: [
      "取得した情報は、不正アクセス等を防ぐための合理的な措置を講じて管理します。",
      "アカウント情報と収支記録は、本アプリの設定画面にある「アカウントを削除する」から、利用者ご自身で削除できます。削除の際は確認のため「削除」の入力が必要で、削除するとアカウントとサーバーに保存されたすべての収支記録が消去され、元に戻すことはできません。",
      "ログインできないなどの理由でアプリ内から削除できない場合は、下記のお問い合わせ先までご連絡ください。",
    ],
  },
  {
    title: "6. お問い合わせ",
    body: ["本ポリシーに関するお問い合わせは、次までお願いします。"],
  },
  {
    title: "7. 改定",
    body: [
      "本ポリシーは、必要に応じて改定することがあります。改定した場合は、本ページでお知らせします。",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12">
      <p className="mb-6 text-sm">
        <Link href="/" className="text-neutral-900 underline">
          ← アプリに戻る
        </Link>
      </p>
      <h1 className="text-2xl font-semibold tracking-tight">
        プライバシーポリシー
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-neutral-600">
        家計管理アプリ（以下「本アプリ」）は、利用者の情報を次のとおり取り扱います。
      </p>

      <div className="mt-8 space-y-6">
        {SECTIONS.map((section) => (
          <section
            key={section.title}
            className="rounded-3xl bg-white p-6 shadow-sm"
          >
            <h2 className="text-base font-semibold">{section.title}</h2>
            <div className="mt-2 space-y-1.5">
              {section.body.map((line) => (
                <p
                  key={line}
                  className="text-sm leading-relaxed text-neutral-600"
                >
                  {line}
                </p>
              ))}
            </div>
            {section.title.startsWith("6.") && (
              <p className="mt-2 text-sm text-neutral-600">
                メール：scienceevidence1@gmail.com
              </p>
            )}
          </section>
        ))}
      </div>

      <p className="mt-8 text-sm text-neutral-500">制定日：2026年12月1日</p>
      <p className="mt-1 text-sm text-neutral-500">
        改定日：2026年12月4日（エラー監視サービス Sentry の利用を追記）
      </p>

      <p className="mt-6 text-center text-sm">
        <Link href="/terms" className="text-neutral-900 underline">
          利用規約
        </Link>
        <span className="mx-2 text-neutral-300">|</span>
        <Link href="/" className="text-neutral-900 underline">
          アプリに戻る
        </Link>
      </p>
    </main>
  );
}
