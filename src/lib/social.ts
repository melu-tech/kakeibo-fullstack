// ソーシャルログインの有効判定（サーバー側でのみ使う）
// 各サービスの client id / secret が環境変数にそろっているものだけ有効になる
export type SocialProviderId = "google" | "line" | "twitter" | "apple";

export const SOCIAL_PROVIDERS: {
  id: SocialProviderId;
  label: string;
  envId: string;
  envSecret: string;
}[] = [
  { id: "google", label: "Google", envId: "GOOGLE_CLIENT_ID", envSecret: "GOOGLE_CLIENT_SECRET" },
  { id: "line", label: "LINE", envId: "LINE_CLIENT_ID", envSecret: "LINE_CLIENT_SECRET" },
  { id: "twitter", label: "X", envId: "TWITTER_CLIENT_ID", envSecret: "TWITTER_CLIENT_SECRET" },
  { id: "apple", label: "Apple", envId: "APPLE_CLIENT_ID", envSecret: "APPLE_CLIENT_SECRET" },
];

export function getSocialCredentials(
  id: SocialProviderId,
): { clientId: string; clientSecret: string } | null {
  const def = SOCIAL_PROVIDERS.find((p) => p.id === id);
  if (!def) return null;
  const clientId = process.env[def.envId];
  const clientSecret = process.env[def.envSecret];
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function getEnabledSocialProviders(): SocialProviderId[] {
  return SOCIAL_PROVIDERS.filter((p) => getSocialCredentials(p.id)).map(
    (p) => p.id,
  );
}
