"use client";

import { createAuthClient } from "better-auth/react";

// メール認証（OTP）は廃止したため、クライアント側の OTP プラグインも外した
// （2026-12-02 フィードバック対応：登録したらそのまま使える仕様）
export const authClient = createAuthClient();

export const { signIn, signUp, signOut, useSession } = authClient;
