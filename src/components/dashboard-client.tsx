"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import Link from "next/link";

import { MiniLoader } from "@/components/app-loader";
import { CategoryDonut } from "@/components/category-donut";
import { authClient, signOut } from "@/lib/auth-client";
import {
  clearGuest,
  guestCount,
  guestCreate,
  guestDelete,
  guestListByMonth,
  guestSummary,
  guestUpdate,
  loadAllGuest,
} from "@/lib/guest-store";
import {
  BG_LABELS,
  BG_STYLES,
  FONT_LABELS,
  FONT_STACKS,
  loadSettings,
  saveSettings,
} from "@/lib/settings";
import type { AppSettings, BgTheme, FontFamilyKey } from "@/lib/settings";
import {
  playFanfare,
  playSound,
  previewSound,
  setSoundConfig,
  unlockSounds,
} from "@/lib/sound";
import {
  parseImportItems,
  partitionByAlreadyImported,
} from "@/lib/import";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/validation";

type Tx = {
  id: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  memo: string | null;
  tags: string | null;
  date: string;
};

// タグ文字列（カンマ区切り）を配列にする
function parseTags(tags: string | null | undefined): string[] {
  if (!tags) return [];
  return tags
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// 入力されたタグ文字列を保存用に整える（カンマ/読点/スペース区切り対応、重複除去）
function normalizeTags(input: string): string | null {
  const list = input
    .split(/[,、\s]+/)
    .map((s) => s.replace(/^#/, "").trim())
    .filter(Boolean);
  const unique = [...new Set(list)].slice(0, 10);
  return unique.length > 0 ? unique.join(",") : null;
}

type Summary = {
  month: string;
  totalIncome: number;
  totalExpense: number;
  balance: number;
  count: number;
  byCategory: { category: string; type: "income" | "expense"; total: number }[];
};

type MemoEntry = {
  name: string;
  type: "income" | "expense";
  category: string;
  count: number;
  lastUsed: number;
};

const MEMO_KEY = "kakeibo-fullstack-memo-history-v1";
const GREET_KEY = "kakeibo-fullstack-greeted-month";

// 月の収入合計がこの金額を超えたら達成演出を出す
const INCOME_MILESTONES = [
  10000, 30000, 50000, 100000, 150000, 200000, 300000, 500000, 1000000,
];

// 連続記録がこの日数を超えたら達成演出を出す
const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 200, 365];

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

const yen = (n: number) => `¥${n.toLocaleString()}`;

function loadMemoHistory(): MemoEntry[] {
  try {
    const raw = window.localStorage.getItem(MEMO_KEY);
    return raw ? (JSON.parse(raw) as MemoEntry[]) : [];
  } catch {
    return [];
  }
}

// 金額のカウントアップ表示
// 桜の木を横一列に並べた「桜並木」（画面下部）
function SakuraTrees() {
  const trees = [
    { x: 70, s: 1.05 },
    { x: 330, s: 0.85 },
    { x: 580, s: 1.15 },
    { x: 850, s: 0.9 },
    { x: 1100, s: 1.1 },
    { x: 1360, s: 0.95 },
  ];
  return (
    <svg
      className="sakura-trees"
      viewBox="0 0 1440 240"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <rect x="0" y="222" width="1440" height="18" fill="#f6c9d8" opacity="0.55" />
      <defs>
        <g id="sakura-tree">
          <path d="M0,0 C-4,-38 -2,-72 3,-106" stroke="#7c5a44" strokeWidth="11" fill="none" strokeLinecap="round" />
          <path d="M2,-76 C-16,-90 -28,-102 -36,-122" stroke="#7c5a44" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M3,-86 C15,-99 24,-111 28,-130" stroke="#7c5a44" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M2,-97 C-5,-112 -7,-126 -5,-142" stroke="#7c5a44" strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle cx="0" cy="-148" r="47" fill="#ffb7cd" />
          <circle cx="-40" cy="-126" r="34" fill="#ffc2d6" />
          <circle cx="40" cy="-128" r="36" fill="#ff9ebb" />
          <circle cx="-17" cy="-168" r="30" fill="#ffd7e6" />
          <circle cx="21" cy="-166" r="29" fill="#ffc2d6" />
          <circle cx="0" cy="-124" r="36" fill="#ffb7cd" opacity="0.9" />
        </g>
      </defs>
      {trees.map((t, i) => (
        <use
          key={i}
          href="#sakura-tree"
          transform={`translate(${t.x} 234) scale(${t.s})`}
        />
      ))}
    </svg>
  );
}

// 秋のお寺（五重塔）＋永観堂みたいな紅葉の庭
function TempleScene() {
  const cx = 200;
  const tiers = [
    { w: 96, y: 46 },
    { w: 118, y: 78 },
    { w: 140, y: 110 },
    { w: 162, y: 142 },
    { w: 184, y: 174 },
  ];
  return (
    <svg
      className="temple"
      viewBox="0 0 1440 240"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <rect x="0" y="224" width="1440" height="16" fill="#eab676" opacity="0.55" />
      <g>
        <circle cx="1152" cy="96" r="52" fill="#c93a22" />
        <circle cx="1108" cy="122" r="38" fill="#e2725b" />
        <circle cx="1196" cy="124" r="40" fill="#d94f30" />
        <circle cx="1136" cy="70" r="34" fill="#e8833a" />
        <circle cx="1176" cy="72" r="32" fill="#d94f30" opacity="0.95" />
        <path d="M1152,238 C1148,200 1150,168 1156,132" stroke="#6d4c41" strokeWidth="11" fill="none" strokeLinecap="round" />
        <path d="M1154,178 C1136,162 1126,148 1118,128" stroke="#6d4c41" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M1155,166 C1168,150 1176,138 1180,118" stroke="#6d4c41" strokeWidth="6" fill="none" strokeLinecap="round" />
      </g>
      <g>
        <circle cx="330" cy="150" r="30" fill="#d94f30" opacity="0.9" />
        <circle cx="306" cy="168" r="22" fill="#eda33c" opacity="0.9" />
        <circle cx="352" cy="170" r="20" fill="#e2725b" opacity="0.9" />
      </g>
      <g>
        <path d="M70,232 C67,208 68,190 72,168" stroke="#6d4c41" strokeWidth="8" fill="none" strokeLinecap="round" />
        <circle cx="70" cy="140" r="30" fill="#d94f30" />
        <circle cx="44" cy="158" r="21" fill="#e2725b" />
        <circle cx="96" cy="160" r="22" fill="#eda33c" />
        <circle cx="58" cy="118" r="20" fill="#c93a22" />
        <circle cx="86" cy="120" r="19" fill="#e8833a" />
      </g>
      <g>
        <path d="M730,234 C727,204 729,180 734,150" stroke="#6d4c41" strokeWidth="10" fill="none" strokeLinecap="round" />
        <path d="M732,182 C716,168 707,156 700,138" stroke="#6d4c41" strokeWidth="6" fill="none" strokeLinecap="round" />
        <circle cx="730" cy="112" r="42" fill="#c93a22" />
        <circle cx="690" cy="134" r="30" fill="#e2725b" />
        <circle cx="772" cy="136" r="31" fill="#d94f30" />
        <circle cx="712" cy="86" r="28" fill="#eda33c" />
        <circle cx="752" cy="88" r="26" fill="#e8833a" />
      </g>
      <g>
        <path d="M980,234 C978,214 979,198 982,180" stroke="#6d4c41" strokeWidth="7" fill="none" strokeLinecap="round" />
        <circle cx="980" cy="158" r="24" fill="#e2725b" />
        <circle cx="960" cy="172" r="17" fill="#d94f30" />
        <circle cx="1000" cy="172" r="17" fill="#eda33c" />
      </g>
      <g>
        <circle cx="440" cy="196" r="18" fill="#d94f30" />
        <circle cx="418" cy="206" r="13" fill="#eda33c" />
        <circle cx="462" cy="206" r="13" fill="#c93a22" />
      </g>
      <g>
        <rect x={cx - 2} y="4" width="4" height="32" fill="#5d4037" />
        <circle cx={cx} cy="10" r="5" fill="none" stroke="#5d4037" strokeWidth="2" />
        <circle cx={cx} cy="18" r="4.2" fill="none" stroke="#5d4037" strokeWidth="2" />
        <circle cx={cx} cy="26" r="3.4" fill="none" stroke="#5d4037" strokeWidth="2" />
        <rect x={cx - 13} y="30" width="26" height="21" fill="#7c4a2d" />
        {tiers.map((t, i) => (
          <g key={i}>
            <path
              d={`M${cx - t.w / 2},${t.y + 12} Q${cx},${t.y - 6} ${cx + t.w / 2},${t.y + 12} L${cx + t.w / 2 - 12},${t.y + 20} L${cx - t.w / 2 + 12},${t.y + 20} Z`}
              fill="#9c3d2a"
            />
            {i < tiers.length - 1 && (
              <rect
                x={cx - (t.w * 0.52) / 2}
                y={t.y + 20}
                width={t.w * 0.52}
                height={tiers[i + 1].y - t.y - 8}
                fill="#7c4a2d"
              />
            )}
          </g>
        ))}
        <rect x={cx - 46} y="194" width="92" height="22" fill="#7c4a2d" />
        <rect x={cx - 100} y="216" width="200" height="8" fill="#6d4c41" />
      </g>
      <g>
        <path d="M1240,232 C1237,206 1238,186 1243,162" stroke="#6d4c41" strokeWidth="8" fill="none" strokeLinecap="round" />
        <circle cx="1240" cy="138" r="34" fill="#d94f30" />
        <circle cx="1214" cy="156" r="24" fill="#eda33c" />
        <circle cx="1266" cy="158" r="25" fill="#c93a22" />
        <circle cx="1252" cy="116" r="22" fill="#e2725b" />
      </g>
    </svg>
  );
}

// 冬の景色（合掌造りの家・雪だるま・枯れ木）
function WinterScene() {
  return (
    <svg
      className="winter-scene"
      viewBox="0 0 1440 240"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <path d="M0,204 Q360,186 720,200 T1440,196 V240 H0 Z" fill="#ffffff" />
      <g>
        <path d="M250,238 C247,206 249,182 254,152" stroke="#7d8ea3" strokeWidth="10" fill="none" strokeLinecap="round" />
        <path d="M252,182 C236,168 224,158 214,140" stroke="#7d8ea3" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M253,170 C266,158 276,148 282,130" stroke="#7d8ea3" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M254,154 C246,142 242,130 242,116" stroke="#7d8ea3" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M214,140 C208,132 206,124 207,114" stroke="#7d8ea3" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
      <g>
        <path d="M610,46 L632,24" stroke="#6d5b49" strokeWidth="5" strokeLinecap="round" />
        <path d="M630,46 L608,24" stroke="#6d5b49" strokeWidth="5" strokeLinecap="round" />
        <rect x="545" y="148" width="150" height="64" fill="#6d5b49" />
        <path d="M524,148 L620,36 L716,148 L690,148 L620,66 L550,148 Z" fill="#ffffff" stroke="#c9d9ea" strokeWidth="2" />
        <path d="M550,148 L620,66 L690,148 L668,148 L620,94 L572,148 Z" fill="#e8f1fa" />
        <rect x="606" y="168" width="28" height="44" fill="#4e3f30" />
        <rect x="560" y="158" width="24" height="24" fill="#ffd66e" />
        <rect x="656" y="158" width="24" height="24" fill="#ffd66e" opacity="0.85" />
      </g>
      <g>
        <rect x="872" y="168" width="96" height="44" fill="#77644e" />
        <path d="M860,170 L920,104 L980,170 L962,170 L920,122 L878,170 Z" fill="#ffffff" stroke="#c9d9ea" strokeWidth="2" />
        <rect x="906" y="182" width="26" height="30" fill="#4e3f30" />
        <rect x="880" y="178" width="16" height="16" fill="#ffd66e" opacity="0.9" />
      </g>
      <g>
        <path d="M1027,192 L1001,171" stroke="#7a5c44" strokeWidth="4" strokeLinecap="round" />
        <path d="M1013,181 L1005,167" stroke="#7a5c44" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M1073,192 L1099,171" stroke="#7a5c44" strokeWidth="4" strokeLinecap="round" />
        <path d="M1087,181 L1095,167" stroke="#7a5c44" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="1050" cy="200" r="27" fill="#ffffff" stroke="#d7e5f2" strokeWidth="2" />
        <circle cx="1050" cy="158" r="19" fill="#ffffff" stroke="#d7e5f2" strokeWidth="2" />
        <rect x="1032" y="170" width="36" height="9" rx="4.5" fill="#e05252" />
        <rect x="1060" y="176" width="9" height="18" fill="#e05252" />
        <circle cx="1043" cy="154" r="2.2" fill="#33475b" />
        <circle cx="1057" cy="154" r="2.2" fill="#33475b" />
        <ellipse cx="1050" cy="161" rx="4" ry="3" fill="#f59e0b" />
        <path d="M1042,166 Q1050,171.5 1058,166" stroke="#33475b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <circle cx="1050" cy="192" r="2.4" fill="#33475b" />
        <circle cx="1050" cy="206" r="2.4" fill="#33475b" />
      </g>
      <g>
        <path d="M1300,120 L1332,176 L1268,176 Z" fill="#5f7d6a" />
        <path d="M1300,120 L1318,152 L1282,152 Z" fill="#ffffff" />
        <path d="M1300,152 L1340,214 L1260,214 Z" fill="#5f7d6a" />
        <path d="M1300,152 L1322,186 L1278,186 Z" fill="#ffffff" opacity="0.85" />
        <rect x="1295" y="212" width="10" height="14" fill="#6d5b49" />
      </g>
    </svg>
  );
}

// 背景テーマのアニメーション装飾（CSSアニメーションのみ・操作不可レイヤー）
// 位置や速さは添字から決定的に作る（再描画でちらつかないように）
function BgDecor({ theme }: { theme: string }) {
  if (theme === "standard") return null;
  const rand = (i: number, seed: number) => {
    const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  if (theme === "sora") {
    const clouds = Array.from({ length: 5 }, (_, i) => ({
      key: i,
      style: {
        top: `${4 + rand(i, 1) * 46}%`,
        width: 92 + rand(i, 2) * 84,
        opacity: 0.55 + rand(i, 3) * 0.4,
        animationDuration: `${85 + rand(i, 4) * 70}s`,
        animationDelay: `${-rand(i, 5) * 130}s`,
      } as React.CSSProperties,
    }));
    return (
      <div className="bg-decor" aria-hidden="true">
        <div className="sora-flow" />
        {clouds.map((c) => (
          <span key={c.key} className="cloud" style={c.style} />
        ))}
      </div>
    );
  }
  if (theme === "sakura") {
    const petals = Array.from({ length: 30 }, (_, i) => ({
      key: i,
      style: {
        left: `${rand(i, 1) * 100}%`,
        width: 9 + rand(i, 2) * 9,
        height: 7 + rand(i, 3) * 7,
        animationDuration: `${8 + rand(i, 4) * 8}s`,
        animationDelay: `${-rand(i, 5) * 16}s`,
      } as React.CSSProperties,
    }));
    return (
      <div className="bg-decor" aria-hidden="true">
        <SakuraTrees />
        {petals.map((p) => (
          <span key={p.key} className="petal" style={p.style} />
        ))}
      </div>
    );
  }
  if (theme === "summer") {
    const clouds = Array.from({ length: 4 }, (_, i) => ({
      key: i,
      style: {
        top: `${4 + rand(i, 3) * 16}%`,
        width: 120 + rand(i, 1) * 130,
        height: 34 + rand(i, 2) * 22,
        animationDuration: `${95 + rand(i, 4) * 60}s`,
        animationDelay: `${-rand(i, 5) * 120}s`,
        opacity: 0.55 + rand(i, 6) * 0.4,
      } as React.CSSProperties,
    }));
    const gulls = Array.from({ length: 3 }, (_, i) => ({
      key: i,
      style: {
        top: `${5 + rand(i, 7) * 15}%`,
        width: 30 + rand(i, 8) * 16,
        animationDuration: `${38 + rand(i, 9) * 24}s`,
        animationDelay: `${-rand(i, 10) * 55}s`,
      } as React.CSSProperties,
    }));
    return (
      <div className="bg-decor" aria-hidden="true">
        {clouds.map((c) => (
          <span key={c.key} className="cloud" style={c.style} />
        ))}
        {gulls.map((g) => (
          <span key={g.key} className="gull" style={g.style}>
            <svg
              viewBox="0 0 48 24"
              width="100%"
              height="100%"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.2"
              strokeLinecap="round"
            >
              <g className="wing wing-l">
                <path d="M24 17 Q14 3 2 9" />
              </g>
              <g className="wing wing-r">
                <path d="M24 17 Q34 3 46 9" />
              </g>
            </svg>
          </span>
        ))}
        <span className="sun-rays" />
        <span className="sun" />
        <span className="sand-strip" />
        <svg
          className="sea"
          viewBox="0 0 1440 240"
          preserveAspectRatio="xMidYMax slice"
        >
          <rect x="0" y="118" width="1440" height="122" fill="#2ea3dd" />
          <g className="wave-a">
            <path
              d="M-40,140 Q60,124 160,140 T360,140 T560,140 T760,140 T960,140 T1160,140 T1360,140 T1560,140 V240 H-40 Z"
              fill="#57bde9"
              opacity="0.85"
            />
          </g>
          <g className="wave-b">
            <path
              d="M-40,168 Q60,154 160,168 T360,168 T560,168 T760,168 T960,168 T1160,168 T1360,168 T1560,168 V240 H-40 Z"
              fill="#8fd4f5"
              opacity="0.9"
            />
          </g>
          <path
            d="M0,198 Q240,184 520,194 T1040,192 T1440,196 V240 H0 Z"
            fill="#f7dfa0"
          />
          <path
            d="M0,216 Q300,206 640,214 T1440,212 V240 H0 Z"
            fill="#f3d489"
            opacity="0.8"
          />
          <g className="tide">
            <path
              d="M0,192 Q240,178 520,188 T1040,186 T1440,190 L1440,206 Q1080,216 720,209 T0,211 Z"
              fill="#7ccbef"
              opacity="0.45"
            />
            <path
              d="M0,192 Q240,178 520,188 T1040,186 T1440,190"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.5"
              opacity="0.85"
            />
          </g>
          <g transform="translate(430,200)">
            <ellipse className="splash-base" cx="0" cy="2" rx="16" ry="4" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "-16px", "--dy": "-22px" } as React.CSSProperties} cx="0" cy="0" r="2.6" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "-7px", "--dy": "-30px", animationDelay: "0.05s" } as React.CSSProperties} cx="0" cy="0" r="3.2" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "1px", "--dy": "-34px", animationDelay: "0.1s" } as React.CSSProperties} cx="0" cy="0" r="2.4" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "9px", "--dy": "-27px", animationDelay: "0.03s" } as React.CSSProperties} cx="0" cy="0" r="3" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "17px", "--dy": "-19px", animationDelay: "0.08s" } as React.CSSProperties} cx="0" cy="0" r="2.2" fill="#ffffff" />
          </g>
          <g transform="translate(990,196)">
            <ellipse className="splash-base" style={{ animationDelay: "2.6s" }} cx="0" cy="2" rx="16" ry="4" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "-15px", "--dy": "-20px", animationDelay: "2.6s" } as React.CSSProperties} cx="0" cy="0" r="2.4" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "-6px", "--dy": "-28px", animationDelay: "2.66s" } as React.CSSProperties} cx="0" cy="0" r="3" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "2px", "--dy": "-31px", animationDelay: "2.71s" } as React.CSSProperties} cx="0" cy="0" r="2.2" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "10px", "--dy": "-24px", animationDelay: "2.63s" } as React.CSSProperties} cx="0" cy="0" r="2.8" fill="#ffffff" />
            <circle className="splash-d" style={{ "--dx": "16px", "--dy": "-17px", animationDelay: "2.68s" } as React.CSSProperties} cx="0" cy="0" r="2" fill="#ffffff" />
          </g>
          <g transform="translate(1150,168) rotate(-8)">
            <line x1="0" y1="0" x2="0" y2="52" stroke="#8a6d4b" strokeWidth="4" strokeLinecap="round" />
            <path d="M-58,2 A58,36 0 0 1 58,2 Z" fill="#ef6461" />
            <path d="M-58,2 A58,36 0 0 1 -19,-24 L-19,2 Z" fill="#ffffff" opacity="0.9" />
            <path d="M19,-24 A58,36 0 0 1 58,2 L19,2 Z" fill="#ffffff" opacity="0.9" />
            <path d="M-19,-24 A58,36 0 0 1 19,-24 L19,2 L-19,2 Z" fill="#ef6461" />
          </g>
          <g transform="translate(300,214)">
            <circle r="13" fill="#ffffff" />
            <path d="M-13,0 A13,13 0 0 1 13,0 L0,0 Z" fill="#ef6461" />
            <path d="M0,-13 A13,13 0 0 1 0,13 L0,0 Z" fill="#ffd43b" opacity="0.9" />
            <path d="M-13,0 A13,13 0 0 0 0,13 L0,0 Z" fill="#4dabf7" opacity="0.9" />
            <circle r="3.2" fill="#ffffff" />
          </g>
        </svg>
      </div>
    );
  }
  if (theme === "autumn") {
    const leafColors = ["#d94f30", "#e2725b", "#eda33c", "#e8833a"];
    const leaves = Array.from({ length: 16 }, (_, i) => ({
      key: i,
      color: leafColors[i % leafColors.length],
      style: {
        left: `${rand(i, 1) * 100}%`,
        width: 15 + rand(i, 2) * 12,
        height: 15 + rand(i, 2) * 12,
        animationDuration: `${9 + rand(i, 4) * 8}s`,
        animationDelay: `${-rand(i, 5) * 16}s`,
      } as React.CSSProperties,
    }));
    return (
      <div className="bg-decor" aria-hidden="true">
        <TempleScene />
        {leaves.map((l) => (
          <svg
            key={l.key}
            className="leaf"
            style={l.style}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              d="M12 1.5l2.2 5.3 4.3-2.3-1.7 4.9 4.9 1-3.6 3.6 1.9 4.1-5.1-1.2-.7 5.4h-2.4l-.7-5.4-5.1 1.2 1.9-4.1L2.3 10.4l4.9-1L5.5 4.5l4.3 2.3z"
              fill={l.color}
            />
          </svg>
        ))}
      </div>
    );
  }
  if (theme === "winter") {
    const snows = Array.from({ length: 44 }, (_, i) => {
      const size = 5 + rand(i, 2) * 7;
      return {
        key: i,
        style: {
          left: `${rand(i, 1) * 100}%`,
          width: size,
          height: size,
          animationDuration: `${6 + rand(i, 4) * 7}s`,
          animationDelay: `${-rand(i, 5) * 16}s`,
          "--so": 0.6 + rand(i, 6) * 0.4,
        } as React.CSSProperties,
      };
    });
    return (
      <div className="bg-decor" aria-hidden="true">
        <WinterScene />
        {snows.map((s) => (
          <span key={s.key} className="snow" style={s.style} />
        ))}
      </div>
    );
  }
  const items = Array.from({ length: 42 }, (_, i) => {
    const size = 1.5 + rand(i, 2) * 2;
    return {
      key: i,
      className: "star",
      style: {
        left: `${rand(i, 1) * 100}%`,
        top: `${rand(i, 6) * 100}%`,
        width: size,
        height: size,
        animationDuration: `${1.6 + rand(i, 4) * 2.6}s`,
        animationDelay: `${-rand(i, 5) * 4}s`,
      } as React.CSSProperties,
    };
  });
  return (
    <div className="bg-decor" aria-hidden="true">
      {items.map((p) => (
        <span key={p.key} className={p.className} style={p.style} />
      ))}
    </div>
  );
}

// 空っぽな場所をクリックしたときの小さな演出（テーマ連動）
function BurstFx({
  theme,
  x,
  y,
}: {
  theme: string;
  x: number;
  y: number;
}) {
  const rand = (i: number, seed: number) => {
    const v = Math.sin(i * 269.5 + seed * 97.3) * 24634.6345;
    return v - Math.floor(v);
  };
  const at = (extra: React.CSSProperties): React.CSSProperties => ({
    left: x,
    top: y,
    ...extra,
  });
  if (theme === "sakura") {
    return (
      <div className="burst-layer" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <span
            key={i}
            className="burst-petal"
            style={at({
              width: 9 + rand(i, 1) * 7,
              height: 7 + rand(i, 2) * 6,
              animationDelay: `${rand(i, 3) * 0.12}s`,
              "--dx": `${(rand(i, 4) - 0.5) * 170}px`,
              "--dy": `${(rand(i, 5) - 0.35) * 120}px`,
              "--rot": `${(rand(i, 6) - 0.5) * 340}deg`,
            } as React.CSSProperties)}
          />
        ))}
      </div>
    );
  }
  if (theme === "sora") {
    return (
      <div className="burst-layer" aria-hidden="true">
        <span className="burst-cloud" style={at({})} />
        <span
          className="burst-cloud burst-cloud-sub"
          style={at({
            marginLeft: -64,
            marginTop: 8,
            animationDelay: "0.08s",
          })}
        />
        <span
          className="burst-cloud burst-cloud-sub"
          style={at({
            marginLeft: 6,
            marginTop: 12,
            animationDelay: "0.16s",
          })}
        />
      </div>
    );
  }
  if (theme === "yoru") {
    const flip = Math.round(x) % 2 === 0;
    return (
      <div className="burst-layer" aria-hidden="true">
        <span
          className="arc-wrap"
          style={at({
            transform: flip ? "scaleX(-1)" : undefined,
          } as React.CSSProperties)}
        >
          <span className="burst-glow" />
          <span className="shooting-star-arc" />
          <svg
            className="kira-sparkle"
            style={{ left: 246, top: -18 }}
            viewBox="0 0 40 40"
            aria-hidden="true"
          >
            <path
              d="M20 0 L24 16 L40 20 L24 24 L20 40 L16 24 L0 20 L16 16 Z"
              fill="#fff7ae"
            />
          </svg>
          <svg
            className="kira-sparkle"
            style={{ left: 208, top: -34, width: 20, height: 20, animationDelay: "0.68s" }}
            viewBox="0 0 40 40"
            aria-hidden="true"
          >
            <path
              d="M20 0 L24 16 L40 20 L24 24 L20 40 L16 24 L0 20 L16 16 Z"
              fill="#ffffff"
            />
          </svg>
          <svg
            className="kira-sparkle"
            style={{ left: 288, top: 22, width: 18, height: 18, animationDelay: "0.88s" }}
            viewBox="0 0 40 40"
            aria-hidden="true"
          >
            <path
              d="M20 0 L24 16 L40 20 L24 24 L20 40 L16 24 L0 20 L16 16 Z"
              fill="#dbeafe"
            />
          </svg>
        </span>
      </div>
    );
  }
  if (theme === "summer") {
    return (
      <div className="burst-layer" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => {
          const size = 5 + rand(i, 1) * 6;
          return (
            <span
              key={i}
              className="burst-splash"
              style={at({
                width: size,
                height: size * 1.25,
                animationDelay: `${rand(i, 3) * 0.08}s`,
                "--dx": `${(rand(i, 4) - 0.5) * 190}px`,
                "--up": `${-(46 + rand(i, 5) * 78)}px`,
                "--fall": `${60 + rand(i, 6) * 80}px`,
              } as React.CSSProperties)}
            />
          );
        })}
      </div>
    );
  }
  if (theme === "autumn") {
    return (
      <div className="burst-layer" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <span
            key={i}
            className="burst-petal"
            style={at({
              background:
                "linear-gradient(135deg, #f6b352, #d94f30)",
              borderRadius: "2px 70% 2px 70%",
              width: 11 + rand(i, 1) * 6,
              height: 11 + rand(i, 2) * 6,
              animationDelay: `${rand(i, 3) * 0.12}s`,
              "--dx": `${(rand(i, 4) - 0.5) * 170}px`,
              "--dy": `${(rand(i, 5) - 0.35) * 120}px`,
              "--rot": `${(rand(i, 6) - 0.5) * 340}deg`,
            } as React.CSSProperties)}
          />
        ))}
      </div>
    );
  }
  if (theme === "winter") {
    return (
      <div className="burst-layer" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => {
          const size = 4 + rand(i, 1) * 5;
          return (
            <span
              key={i}
              className="burst-snow"
              style={at({
                left: x + (rand(i, 2) - 0.5) * 70,
                width: size,
                height: size,
                animationDuration: `${1.7 + rand(i, 3) * 0.9}s`,
                animationDelay: `${rand(i, 4) * 0.18}s`,
                "--fall": `${100 + rand(i, 5) * 110}px`,
                "--sway": `${(rand(i, 6) - 0.5) * 64}px`,
              } as React.CSSProperties)}
            />
          );
        })}
      </div>
    );
  }
  return (
    <div className="burst-layer" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          className="burst-dot"
          style={at({
            animationDelay: `${rand(i, 3) * 0.1}s`,
            "--dx": `${(rand(i, 4) - 0.5) * 130}px`,
            "--dy": `${(rand(i, 5) - 0.5) * 130}px`,
          } as React.CSSProperties)}
        />
      ))}
    </div>
  );
}

function AnimatedMoney({ value }: { value: number | null }) {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    if (value === null) return;
    const from = prevRef.current;
    const to = value;
    prevRef.current = value;
    if (from === to) {
      setDisplay(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min((t - start) / 600, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  if (value === null) return <>—</>;
  return <>{yen(display)}</>;
}

export function DashboardClient({
  userName,
  userEmail,
}: {
  userName: string | null;
  userEmail: string | null;
}) {
  const router = useRouter();
  // ログインしていなければゲストモード（記録はこの端末に保存）
  const isGuest = !userEmail;
  const [month, setMonth] = useState(currentMonth);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // 複製完了ログ（画面の前にモーダルで出す。OKで閉じる）
  const [duplicateLog, setDuplicateLog] = useState<string | null>(null);
  // アカウント削除（退会）の確認モーダル
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  // ログイン後に端末へ残っていたゲスト記録の取り込み案内
  const [pendingGuestImport, setPendingGuestImport] = useState<number | null>(
    null,
  );
  const [importingGuest, setImportingGuest] = useState(false);

  // 追加・編集フォーム
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(today);
  const [memo, setMemo] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // 一覧の絞り込み（検索ワード・タグ・カテゴリ）
  const [searchText, setSearchText] = useState("");
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<{
    type: "income" | "expense";
    category: string;
  } | null>(null);
  // 設定画面のカテゴリ追加フォーム
  const [newCategory, setNewCategory] = useState("");
  const [newCategoryType, setNewCategoryType] = useState<
    "income" | "expense"
  >("expense");
  const amountRef = useRef<HTMLInputElement>(null);

  // 演出
  const [burstId, setBurstId] = useState(0);
  const [burstKind, setBurstKind] = useState<"income" | "expense">("expense");
  const [errorFxId, setErrorFxId] = useState(0);
  const [celebration, setCelebration] = useState<
    | { kind: "income"; amount: number; id: number }
    | { kind: "streak"; days: number; id: number }
    | null
  >(null);
  // 収入達成と連続記録達成が重なったら、連続記録の方を後ろに並べる
  const [pendingStreak, setPendingStreak] = useState<number | null>(null);
  const prevStreakRef = useRef<number | null>(null);
  const lastSubmitRef = useRef(0);

  // 設定
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [bgBursts, setBgBursts] = useState<
    { id: number; x: number; y: number }[]
  >([]);

  // 何もないところをクリックしたら、テーマに合った演出を出す
  const handleBgClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    const onEmpty =
      t === e.currentTarget ||
      t.tagName === "MAIN" ||
      t.closest(".bg-decor") !== null;
    if (!onEmpty) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = Date.now() + Math.random();
    setBgBursts((b) => [...b.slice(-5), { id, x: e.clientX, y: e.clientY }]);
    // そらの雲だけは流れていくので長めに残す
    const life =
      settings?.bgTheme === "sora"
        ? 13500
        : settings?.bgTheme === "winter"
          ? 2900
          : 1900;
    window.setTimeout(
      () => setBgBursts((b) => b.filter((x) => x.id !== id)),
      life,
    );
  };
  const [showSettings, setShowSettings] = useState(false);

  // メモ履歴チップ・連続記録・月始めのまとめ
  const [memoHistory, setMemoHistory] = useState<MemoEntry[]>([]);
  const [streak, setStreak] = useState(0);
  const [greeting, setGreeting] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => {
    const base =
      type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    const custom =
      type === "expense"
        ? (settings?.customExpenseCategories ?? [])
        : (settings?.customIncomeCategories ?? []);
    // 既に記録で使われているカテゴリも選択肢に含める
    // （別端末で追加したカテゴリの記録を編集しても、値が化けないように）
    const used = transactions
      .filter((tx) => tx.type === type)
      .map((tx) => tx.category);
    return [...new Set([...base, ...custom, ...used])];
  }, [type, settings, transactions]);

  const load = useCallback(async () => {
    if (isGuest) {
      setTransactions(guestListByMonth(month));
      setSummary(guestSummary(month));
      setLoading(false);
      return;
    }
    try {
      const [txRes, sumRes] = await Promise.all([
        fetch(`/api/transactions?month=${month}`),
        fetch(`/api/summary?month=${month}`),
      ]);
      if (txRes.status === 401 || sumRes.status === 401) {
        router.push("/login");
        return;
      }
      if (!txRes.ok || !sumRes.ok) throw new Error("fetch failed");
      const txJson = await txRes.json();
      const sumJson = await sumRes.json();
      setTransactions(txJson.transactions);
      setSummary(sumJson);
    } catch {
      setError("データの取得に失敗しました");
    } finally {
      setLoading(false);
    }
  }, [month, router, isGuest]);

  // 月が変わるたびにAPIから再取得する（外部システムとの同期なのでEffectが適切）
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // 最初の操作で効果音を再生可能にしておく（ブラウザの自動再生制限対策）
  useEffect(() => {
    const unlock = () => unlockSounds();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // 設定・メモ履歴の読み込み（初回のみ）
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettings(loadSettings());
    setMemoHistory(loadMemoHistory());
    amountRef.current?.focus();
  }, []);

  // ログイン済みなら、端末に残っているゲスト記録の件数を案内に出す
  useEffect(() => {
    if (isGuest) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPendingGuestImport(guestCount());
  }, [isGuest]);

  // 端末のゲスト記録をアカウントへ取り込む
  async function handleGuestImport() {
    const items = loadAllGuest();
    if (items.length === 0) {
      setPendingGuestImport(0);
      return;
    }
    setImportingGuest(true);
    try {
      // サーバーに既に同内容の記録がある分は再送しない。前回の取り込みが
      // 「サーバー側は成功・応答だけロスト」等で端末に残った場合でも、
      // 重複登録にならないようにするためのチェック（内容の多重集合マッチ）。
      let existing: Tx[] = [];
      try {
        const resExisting = await fetch("/api/transactions");
        if (resExisting.ok) {
          const json = (await resExisting.json()) as {
            transactions?: Tx[];
          };
          existing = json.transactions ?? [];
        }
      } catch {
        // 既存一覧が取れない場合は重複チェックなしで進める（従来動作）
      }
      const { fresh, duplicates } = partitionByAlreadyImported(existing, items);
      let ok = 0;
      // 取り込み済みとみなせる分は、端末からだけ消して取り込み件数に数える
      for (const it of duplicates) {
        guestDelete(it.id);
        ok++;
      }
      for (const it of fresh) {
        const res = await fetch("/api/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: it.type,
            amount: it.amount,
            category: it.category,
            memo: it.memo ?? null,
            tags: it.tags ?? null,
            date: it.date,
          }),
        });
        if (res.ok) {
          ok++;
          // 取り込めた分は端末から消す（失敗した分だけ残し、再試行で二重にならないように）
          guestDelete(it.id);
        }
      }
      if (ok === items.length) {
        clearGuest();
        setPendingGuestImport(0);
        setNotice(`端末の記録 ${ok} 件をアカウントに取り込みました`);
      } else {
        setError(
          `取り込みは ${ok}/${items.length} 件まで完了しました。残りは端末に残してあります`,
        );
        setPendingGuestImport(guestCount());
      }
      await load();
    } catch {
      setError("取り込みに失敗しました");
    } finally {
      setImportingGuest(false);
    }
  }

  // 設定を画面と効果音へ反映し、保存する
  useEffect(() => {
    if (!settings) return;
    setSoundConfig({
      enabled: settings.soundEnabled,
      incomeVolume: settings.incomeVolume,
      expenseVolume: settings.expenseVolume,
    });
    document.documentElement.style.fontSize = `${settings.fontSize}px`;
    document.body.style.fontFamily = FONT_STACKS[settings.fontFamily];
    saveSettings(settings);
  }, [settings]);

  // 連続記録日数（今月表示のときだけ計算）
  useEffect(() => {
    if (month !== currentMonth()) return;
    (async () => {
      try {
        const prev = shiftMonth(month, -1);
        const dates = new Set<string>();
        if (isGuest) {
          for (const tx of [
            ...guestListByMonth(month),
            ...guestListByMonth(prev),
          ])
            dates.add(tx.date);
        } else {
          const [a, b] = await Promise.all([
            fetch(`/api/transactions?month=${month}`),
            fetch(`/api/transactions?month=${prev}`),
          ]);
          if (!a.ok || !b.ok) return;
          for (const res of [a, b]) {
            const json = await res.json();
            for (const tx of json.transactions as Tx[]) dates.add(tx.date);
          }
        }
        let count = 0;
        const cursor = new Date();
        if (!dates.has(today())) cursor.setDate(cursor.getDate() - 1);
        for (;;) {
          const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
          if (!dates.has(key)) break;
          count++;
          cursor.setDate(cursor.getDate() - 1);
        }
        setStreak(count);
      } catch {
        // 連続日数が取れなくても本体には影響させない
      }
    })();
  }, [month, transactions, isGuest]);

  // 月の初回アクセス時に先月のまとめをそっと出す
  useEffect(() => {
    const cm = currentMonth();
    if (window.localStorage.getItem(GREET_KEY) === cm) return;
    window.localStorage.setItem(GREET_KEY, cm);
    (async () => {
      try {
        const prev = shiftMonth(cm, -1);
        let s: Summary;
        if (isGuest) {
          s = guestSummary(prev);
        } else {
          const res = await fetch(`/api/summary?month=${prev}`);
          if (!res.ok) return;
          s = (await res.json()) as Summary;
        }
        if (s.count > 0) {
          setGreeting(
            `先月は収入 ${yen(s.totalIncome)}・支出 ${yen(s.totalExpense)}・収支 ${yen(s.balance)} でした。今月も無理なくいきましょう。`,
          );
        }
      } catch {
        // まとめが取れなくても本体には影響させない
      }
    })();
  }, []);

  function updateSettings(patch: Partial<AppSettings>) {
    setSettings((s) => (s ? { ...s, ...patch } : s));
  }

  function triggerErrorFx() {
    playSound("error");
    setErrorFxId((n) => n + 1);
    try {
      navigator.vibrate?.(80);
    } catch {
      // 振動できない環境では何もしない
    }
  }

  function rememberMemo(name: string, t: "income" | "expense", cat: string) {
    setMemoHistory((hist) => {
      const next = [...hist];
      const idx = next.findIndex((h) => h.name === name);
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          type: t,
          category: cat,
          count: next[idx].count + 1,
          lastUsed: Date.now(),
        };
      } else {
        next.push({ name, type: t, category: cat, count: 1, lastUsed: Date.now() });
      }
      try {
        window.localStorage.setItem(MEMO_KEY, JSON.stringify(next));
      } catch {
        // 保存できなくても続行
      }
      return next;
    });
  }

  const chips = useMemo(() => {
    const hidden = new Set(settings?.hiddenNames ?? []);
    return [...memoHistory]
      .filter((h) => !hidden.has(h.name))
      .sort((a, b) => b.count - a.count || b.lastUsed - a.lastUsed)
      .slice(0, 8);
  }, [memoHistory, settings]);

  // 達成演出を閉じる（連続記録のお祝いが控えていたら続けて出す）
  function dismissCelebration() {
    if (pendingStreak !== null) {
      const days = pendingStreak;
      setPendingStreak(null);
      setCelebration({ kind: "streak", days, id: Date.now() });
      playFanfare();
    } else {
      setCelebration(null);
    }
  }

  // 達成演出は数秒で自動的に消す
  useEffect(() => {
    if (!celebration) return;
    const t = setTimeout(dismissCelebration, 4200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebration, pendingStreak]);

  // 連続記録が節目の日数を超えたらお祝いする（登録直後の増加だけを対象にする）
  useEffect(() => {
    const prev = prevStreakRef.current;
    prevStreakRef.current = streak;
    if (prev === null || streak <= prev) return;
    if (Date.now() - lastSubmitRef.current > 8000) return;
    const crossed = STREAK_MILESTONES.filter((m) => prev < m && streak >= m);
    if (crossed.length === 0) return;
    const days = crossed[crossed.length - 1];
    if (celebration) {
      setPendingStreak(days);
    } else {
      setCelebration({ kind: "streak", days, id: Date.now() });
      playFanfare();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streak]);

  function resetForm() {
    setEditingId(null);
    setAmount("");
    setMemo("");
    setTagsInput("");
    setDate(today());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amountNum = Number(amount);
    if (!Number.isInteger(amountNum) || amountNum <= 0) {
      triggerErrorFx();
      setError("金額は1円以上の整数で入力してください");
      return;
    }
    setSubmitting(true);
    setError(null);
    // 収入の達成判定用に、登録前のその月の収入合計を取っておく
    let prevIncomeTotal: number | null = null;
    if (type === "income" && !editingId) {
      if (isGuest) {
        prevIncomeTotal = guestSummary(date.slice(0, 7)).totalIncome;
      } else {
        try {
          const sres = await fetch(`/api/summary?month=${date.slice(0, 7)}`);
          if (sres.ok) {
            const sj = (await sres.json()) as Summary;
            prevIncomeTotal = sj.totalIncome;
          }
        } catch {
          // 取れなければ達成判定をしないだけ
        }
      }
    }
    try {
      const body = {
        type,
        amount: amountNum,
        category,
        memo: memo.trim() === "" ? null : memo.trim(),
        tags: normalizeTags(tagsInput),
        date,
      };
      if (isGuest) {
        if (editingId) {
          if (!guestUpdate(editingId, body))
            throw new Error("保存に失敗しました");
        } else {
          guestCreate(body);
        }
      } else {
        const res = await fetch(
          editingId ? `/api/transactions/${editingId}` : "/api/transactions",
          {
            method: editingId ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
        );
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          throw new Error(json.error ?? "保存に失敗しました");
        }
      }
      // 登録成功：月の収入が節目の金額を超えたら達成演出（その時はコイン演出は出さない）
      const crossed =
        type === "income" && prevIncomeTotal !== null
          ? INCOME_MILESTONES.filter(
              (t) => prevIncomeTotal < t && prevIncomeTotal + amountNum >= t,
            )
          : [];
      lastSubmitRef.current = Date.now();
      if (crossed.length > 0) {
        setCelebration({
          kind: "income",
          amount: crossed[crossed.length - 1],
          id: Date.now(),
        });
        playFanfare();
      } else {
        // 通常時は効果音＋コインエフェクト
        playSound(type);
        setBurstKind(type);
        setBurstId((n) => n + 1);
      }
      if (body.memo) rememberMemo(body.memo, type, category);
      // 登録した取引の月へ表示を合わせる
      setMonth(date.slice(0, 7));
      resetForm();
      await load();
    } catch (err) {
      triggerErrorFx();
      setError(err instanceof Error ? err.message : "保存に失敗しました");
    } finally {
      setSubmitting(false);
    }
  }

  // 「今日も同じ内容で記録」：同じ内容を今日の日付で1件追加する
  async function handleDuplicate(tx: Tx) {
    try {
      const body = {
        type: tx.type,
        amount: tx.amount,
        category: tx.category,
        memo: tx.memo,
        tags: tx.tags ?? null,
        date: today(),
      };
      if (isGuest) {
        guestCreate(body);
      } else {
        const res = await fetch("/api/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error("複製に失敗しました");
      }
      playSound(tx.type);
      setBurstKind(tx.type);
      setBurstId((n) => n + 1);
      setMonth(currentMonth());
      setDuplicateLog(
        `同じ内容を今日（${today()}）の日付で追加しました：${tx.category} ${yen(tx.amount)}`,
      );
      await load();
    } catch {
      triggerErrorFx();
      setError("複製に失敗しました");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("この記録を削除しますか？")) return;
    if (isGuest) {
      if (guestDelete(id)) {
        if (editingId === id) resetForm();
        await load();
      } else {
        setError("削除に失敗しました");
      }
      return;
    }
    const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (editingId === id) resetForm();
      await load();
    } else {
      setError("削除に失敗しました");
    }
  }

  function startEdit(tx: Tx) {
    setEditingId(tx.id);
    setType(tx.type);
    setAmount(String(tx.amount));
    setCategory(tx.category);
    setDate(tx.date);
    setMemo(tx.memo ?? "");
    setTagsInput(parseTags(tx.tags).join(", "));
  }

  async function handleSignOut() {
    await signOut();
    // ログアウトしてもゲストとしてそのまま使える
    router.push("/dashboard");
    router.refresh();
  }

  function openDeleteAccount() {
    setDeleteConfirmText("");
    setDeletePassword("");
    setDeleteError(null);
    setShowDeleteAccount(true);
  }

  async function handleDeleteAccount() {
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      // Better Auth の deleteUser（POST /api/auth/delete-user）。
      // パスワードがある場合はサーバー側で照合され、ない場合は
      // セッションの新しさ（24時間以内）で確認される。
      const { error } = await authClient.deleteUser(
        deletePassword ? { password: deletePassword } : {},
      );
      if (error) {
        const code = (error as { code?: string }).code;
        if (code === "INVALID_PASSWORD") {
          setDeleteError("パスワードが違います。");
        } else if (code === "CREDENTIAL_ACCOUNT_NOT_FOUND") {
          setDeleteError(
            "このアカウントにはパスワードが設定されていません。パスワード欄を空にしてお試しください。",
          );
        } else if (code === "SESSION_EXPIRED") {
          setDeleteError(
            "セッションの有効期限が切れています。いったんログアウトして、ログインし直してからもう一度お試しください。",
          );
        } else {
          setDeleteError(
            "削除できませんでした。時間をおいてもう一度お試しください。",
          );
        }
        setDeletingAccount(false);
        return;
      }
      // 削除完了。セッション Cookie はサーバー側で破棄されているので、
      // トップへ戻って読み直す（ゲストとして開く）。
      window.location.href = "/";
    } catch {
      setDeleteError(
        "削除できませんでした。通信状態を確認してもう一度お試しください。",
      );
      setDeletingAccount(false);
    }
  }

  async function handleExport() {
    try {
      const all: Tx[] = [];
      if (isGuest) {
        all.push(...loadAllGuest());
      } else {
        let m = "2023-01";
        const end = currentMonth();
        while (m <= end) {
          const res = await fetch(`/api/transactions?month=${m}`);
          if (res.ok) {
            const json = await res.json();
            all.push(...(json.transactions as Tx[]));
          }
          m = shiftMonth(m, 1);
        }
      }
      const blob = new Blob([JSON.stringify(all, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "kakeibo-backup.json";
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`バックアップを書き出しました（${all.length}件）`);
    } catch {
      setError("書き出しに失敗しました");
    }
  }

  async function handleImport(file: File) {
    try {
      const raw = JSON.parse(await file.text());
      if (!Array.isArray(raw)) throw new Error("形式が違います");
      // 外部入力は zod スキーマで1件ずつ検証し、無効な件は除外する
      const items = parseImportItems(raw);
      // 既存レコードと内容が一致する分は再取り込みで重複させない
      // （同じバックアップの二重取り込み防止。1件消してから戻す場合は
      // 消した分だけが再追加される）
      let existing: Tx[] = [];
      if (isGuest) {
        existing = loadAllGuest();
      } else {
        try {
          const resExisting = await fetch("/api/transactions");
          if (resExisting.ok) {
            const json = (await resExisting.json()) as {
              transactions?: Tx[];
            };
            existing = json.transactions ?? [];
          }
        } catch {
          // 既存一覧が取れない場合は重複チェックなしで取り込む（従来動作）
        }
      }
      const { fresh, duplicates } = partitionByAlreadyImported(existing, items);
      let ok = 0;
      for (const it of fresh) {
        const body = {
          type: it.type,
          amount: it.amount,
          category: it.category,
          memo: it.memo ?? null,
          tags: it.tags ?? null,
          date: it.date,
        };
        if (isGuest) {
          guestCreate(body);
          ok++;
          continue;
        }
        const res = await fetch("/api/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (res.ok) ok++;
      }
      setNotice(
        duplicates.length > 0
          ? `バックアップから ${ok} 件を読み込みました（既にある ${duplicates.length} 件は重複防止のため除きました）`
          : `バックアップから ${ok} 件を読み込みました`,
      );
      await load();
    } catch {
      setError("読み込みに失敗しました。JSONファイルを確認してください");
    }
  }

  const expenseByCategory =
    summary?.byCategory
      .filter((c) => c.type === "expense")
      .map((c) => ({ category: c.category, total: c.total })) ?? [];
  const incomeByCategory =
    summary?.byCategory
      .filter((c) => c.type === "income")
      .map((c) => ({ category: c.category, total: c.total })) ?? [];

  // 一覧の絞り込み：検索ワード（メモ・カテゴリ・タグ）／タグ／カテゴリ
  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      for (const tag of parseTags(tx.tags)) set.add(tag);
    }
    return [...set].sort();
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (
        filterCategory &&
        (tx.category !== filterCategory.category ||
          tx.type !== filterCategory.type)
      )
        return false;
      if (filterTag && !parseTags(tx.tags).includes(filterTag)) return false;
      if (q) {
        const hay = `${tx.category} ${tx.memo ?? ""} ${parseTags(tx.tags).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, searchText, filterTag, filterCategory]);

  const isFiltering = Boolean(
    searchText.trim() || filterTag || filterCategory,
  );

  const inputClass =
    "w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900";

  const bg = settings ? BG_STYLES[settings.bgTheme] : undefined;

  return (
    <div
      data-theme={settings?.bgTheme ?? "standard"}
      style={{ background: bg, minHeight: "100vh" }}
      onClick={handleBgClick}
    >
      {settings && <BgDecor theme={settings.bgTheme} />}
      {settings &&
        bgBursts.map((b) => (
          <BurstFx
            key={b.id}
            theme={settings.bgTheme}
            x={b.x}
            y={b.y}
          />
        ))}
      <main className="relative z-[1] mx-auto w-full max-w-3xl flex-1 px-4 pt-8 pb-24 sm:pb-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              家計管理アプリ
            </h1>
            <p className="mt-0.5 text-xs text-neutral-500">
              {isGuest
                ? "ゲスト利用中（記録はこの端末に保存されます）"
                : `${userName}（${userEmail}）`}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowSettings((v) => !v)}
              className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100"
            >
              設定
            </button>
            {isGuest ? (
              <Link
                href="/login"
                className="rounded-full border border-neutral-900 bg-neutral-900 px-4 py-1.5 text-sm text-white hover:bg-neutral-600"
              >
                ログイン
              </Link>
            ) : (
              <button
                onClick={handleSignOut}
                className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-sm text-neutral-700 hover:border-neutral-900 hover:bg-neutral-900 hover:text-white"
              >
                ログアウト
              </button>
            )}
          </div>
        </header>

        {/* ログイン済みで、端末にゲスト記録が残っていたら取り込みを案内する */}
        {!isGuest && pendingGuestImport !== null && pendingGuestImport > 0 && (
          <div className="mt-4 rounded-2xl bg-sky-50 px-4 py-3 text-sm text-sky-900">
            <p>
              この端末に保存されていた記録が {pendingGuestImport}{" "}
              件あります。アカウントに取り込みますか？
            </p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => void handleGuestImport()}
                disabled={importingGuest}
                className="rounded-full bg-neutral-900 px-4 py-1.5 text-sm text-white hover:bg-neutral-600 disabled:opacity-50"
              >
                {importingGuest ? "取り込み中…" : "取り込む"}
              </button>
              <button
                onClick={() => setPendingGuestImport(0)}
                className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100"
              >
                あとで
              </button>
            </div>
          </div>
        )}

        {showSettings && settings && (
          <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="text-sm font-medium text-neutral-700">設定</h2>

            <div className="mt-4">
              <p className="text-xs text-neutral-500">アカウント</p>
              {isGuest ? (
                <div className="mt-2">
                  <p className="text-sm leading-relaxed text-neutral-700">
                    いまはゲスト利用中です。記録はこの端末に保存されます。ログインすると、他の端末からも同じ記録が見られます。
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Link
                      href="/login"
                      className="rounded-full bg-neutral-900 px-4 py-1.5 text-sm text-white hover:bg-neutral-600"
                    >
                      ログイン
                    </Link>
                    <Link
                      href="/signup"
                      className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100"
                    >
                      新規登録
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-sm text-neutral-700">
                  {userName}（{userEmail}）でログイン中です
                </p>
              )}
            </div>

            <div className="mt-4">
              <div className="flex items-center gap-3">
                <p className="text-xs text-neutral-500">効果音</p>
                <button
                  onClick={() =>
                    updateSettings({ soundEnabled: !settings.soundEnabled })
                  }
                  className={`rounded-full px-4 py-1.5 text-sm ${
                    settings.soundEnabled
                      ? "bg-neutral-900 text-white hover:bg-neutral-600"
                      : "border border-neutral-300 hover:bg-neutral-100"
                  }`}
                >
                  {settings.soundEnabled ? "オン" : "オフ"}
                </button>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span className="w-16 shrink-0 text-xs text-neutral-500">
                  収入の音
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.incomeVolume * 100)}
                  onChange={(e) =>
                    updateSettings({
                      incomeVolume: Number(e.target.value) / 100,
                    })
                  }
                  className="flex-1"
                  aria-label="収入の音の音量"
                />
                <button
                  onClick={() => previewSound("income")}
                  className="rounded-full border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100"
                >
                  試聴
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <span className="w-16 shrink-0 text-xs text-neutral-500">
                  支出の音
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.expenseVolume * 100)}
                  onChange={(e) =>
                    updateSettings({
                      expenseVolume: Number(e.target.value) / 100,
                    })
                  }
                  className="flex-1"
                  aria-label="支出の音の音量"
                />
                <button
                  onClick={() => previewSound("expense")}
                  className="rounded-full border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100"
                >
                  試聴
                </button>
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs text-neutral-500">
                文字サイズ（{settings.fontSize}px）
              </p>
              <input
                type="range"
                min={14}
                max={20}
                step={1}
                value={settings.fontSize}
                onChange={(e) =>
                  updateSettings({ fontSize: Number(e.target.value) })
                }
                className="mt-2 w-full"
                aria-label="文字サイズ"
              />
              <p className="mt-3 text-xs text-neutral-500">フォント</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(Object.keys(FONT_LABELS) as FontFamilyKey[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => updateSettings({ fontFamily: k })}
                    style={{ fontFamily: FONT_STACKS[k] }}
                    className={`rounded-full px-4 py-1.5 text-sm ${
                      settings.fontFamily === k
                        ? "bg-neutral-900 text-white hover:bg-neutral-600"
                        : "border border-neutral-300 hover:bg-neutral-100"
                    }`}
                  >
                    {FONT_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs text-neutral-500">背景デザイン</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(Object.keys(BG_LABELS) as BgTheme[]).map((k) => (
                  <button
                    key={k}
                    onClick={() => updateSettings({ bgTheme: k })}
                    className={`rounded-full px-4 py-1.5 text-sm ${
                      settings.bgTheme === k
                        ? "bg-neutral-900 text-white hover:bg-neutral-600"
                        : "border border-neutral-300 hover:bg-neutral-100"
                    }`}
                  >
                    {BG_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs text-neutral-500">
                カテゴリの追加（自分の分け方に合わせられます）
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <select
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm"
                  value={newCategoryType}
                  onChange={(e) =>
                    setNewCategoryType(e.target.value as "income" | "expense")
                  }
                  aria-label="追加するカテゴリの種別"
                >
                  <option value="expense">支出</option>
                  <option value="income">収入</option>
                </select>
                <input
                  className="min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  maxLength={50}
                  placeholder="例：サブスク、推し活、副業"
                />
                <button
                  onClick={() => {
                    const name = newCategory.trim();
                    if (!name) return;
                    const key =
                      newCategoryType === "expense"
                        ? "customExpenseCategories"
                        : "customIncomeCategories";
                    const defaults =
                      newCategoryType === "expense"
                        ? EXPENSE_CATEGORIES
                        : INCOME_CATEGORIES;
                    const current = settings[key] ?? [];
                    if (
                      defaults.includes(name as never) ||
                      current.includes(name)
                    ) {
                      setNotice(`カテゴリ「${name}」は既にあります`);
                      return;
                    }
                    updateSettings({ [key]: [...current, name] });
                    setNewCategory("");
                    setNotice(
                      `${newCategoryType === "expense" ? "支出" : "収入"}カテゴリに「${name}」を追加しました`,
                    );
                  }}
                  className="rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-600"
                >
                  追加
                </button>
              </div>
              {(
                [
                  ["支出", settings.customExpenseCategories ?? [], "customExpenseCategories"],
                  ["収入", settings.customIncomeCategories ?? [], "customIncomeCategories"],
                ] as const
              ).map(([label, list, key]) =>
                list.length > 0 ? (
                  <div key={key} className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-xs text-neutral-500">{label}：</span>
                    {list.map((name) => (
                      <span
                        key={name}
                        className="inline-flex items-center gap-1 rounded-full border border-neutral-300 py-1 pr-2 pl-3 text-xs"
                      >
                        {name}
                        <button
                          onClick={() =>
                            updateSettings({
                              [key]: list.filter((n) => n !== name),
                            })
                          }
                          className="text-neutral-500 hover:text-neutral-900"
                          aria-label={`カテゴリ${name}を削除`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null,
              )}
              <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                追加したカテゴリは、この端末の記録フォームで選べるようになります（既に記録した内容は変わりません）。
              </p>
            </div>

            <div className="mt-5">
              <p className="text-xs text-neutral-500">メモ名の管理</p>
              {settings.hiddenNames.length === 0 ? (
                <p className="mt-1 text-sm text-neutral-400">
                  非表示にしたメモ名はありません（チップの×で非表示にできます）
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {settings.hiddenNames.map((name) => (
                    <li
                      key={name}
                      className="flex items-center justify-between text-sm"
                    >
                      <span>{name}</span>
                      <button
                        onClick={() =>
                          updateSettings({
                            hiddenNames: settings.hiddenNames.filter(
                              (n) => n !== name,
                            ),
                          })
                        }
                        className="text-xs text-neutral-500 underline hover:text-neutral-900"
                      >
                        戻す
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-5">
              <p className="text-xs text-neutral-500">データのバックアップ</p>
              <div className="mt-2 flex gap-2">
                <button
                  onClick={handleExport}
                  className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm hover:bg-neutral-100"
                >
                  JSONで書き出し
                </button>
                <button
                  onClick={() => importRef.current?.click()}
                  className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm hover:bg-neutral-100"
                >
                  JSONから読み込み
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImport(f);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>

            <div className="mt-5 rounded-2xl bg-amber-50 px-4 py-3 text-center">
              <a
                href="https://ofuse.me/melup_3"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-amber-700 underline underline-offset-2 hover:text-amber-900"
              >
                開発者を支援する（OFUSE）
              </a>
              <p className="mt-1 text-xs text-amber-600">
                このアプリが役に立ったら、応援してもらえると嬉しいです
              </p>
            </div>

            {!isGuest && (
              <div className="mt-5 border-t border-neutral-100 pt-4">
                <p className="text-xs text-neutral-500">アカウントの削除</p>
                <p className="mt-2 text-sm leading-relaxed text-neutral-700">
                  退会すると、アカウントとサーバーに保存されたすべての記録が削除され、元に戻せません。
                </p>
                <button
                  onClick={openDeleteAccount}
                  className="mt-2 rounded-full border border-red-200 bg-red-50 px-4 py-1.5 text-sm text-red-600 hover:bg-red-100"
                >
                  アカウントを削除する
                </button>
              </div>
            )}
          </section>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <label className="text-sm text-neutral-600">表示する月</label>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setMonth(shiftMonth(month, -1))}
              className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-sm hover:bg-neutral-100"
              aria-label="前の月"
            >
              ‹
            </button>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-sm"
            />
            <button
              onClick={() => setMonth(shiftMonth(month, 1))}
              className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-sm hover:bg-neutral-100"
              aria-label="次の月"
            >
              ›
            </button>
          </div>
          {streak > 0 && month === currentMonth() && (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
              {streak}日連続で記録中
            </span>
          )}
        </div>

        {greeting && (
          <p className="mt-4 flex items-start justify-between gap-3 rounded-xl bg-sky-50 px-4 py-2 text-sm text-sky-800">
            <span>{greeting}</span>
            <button
              onClick={() => setGreeting(null)}
              className="shrink-0 text-sky-500 hover:text-sky-800"
              aria-label="閉じる"
            >
              ×
            </button>
          </p>
        )}

        {error && (
          <p className="mt-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600">
            {error}
          </p>
        )}
        {notice && (
          <p className="mt-4 flex items-start justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
            <span>{notice}</span>
            <button
              onClick={() => setNotice(null)}
              className="shrink-0 text-emerald-500 hover:text-emerald-800"
              aria-label="閉じる"
            >
              ×
            </button>
          </p>
        )}

        {/* サマリー */}
        <section
          key={burstId}
          className={`mt-6 grid grid-cols-3 gap-3 ${burstId > 0 ? "pop" : ""}`}
        >
          <div className="rounded-3xl bg-white p-4 shadow-sm">
            <p className="text-xs text-neutral-500">収入</p>
            <p className="mt-1 text-lg font-semibold text-emerald-600">
              <AnimatedMoney value={summary ? summary.totalIncome : null} />
            </p>
          </div>
          <div className="rounded-3xl bg-white p-4 shadow-sm">
            <p className="text-xs text-neutral-500">支出</p>
            <p className="mt-1 text-lg font-semibold text-red-500">
              <AnimatedMoney value={summary ? summary.totalExpense : null} />
            </p>
          </div>
          <div className="rounded-3xl bg-white p-4 shadow-sm">
            <p className="text-xs text-neutral-500">収支</p>
            <p className="mt-1 text-lg font-semibold">
              <AnimatedMoney value={summary ? summary.balance : null} />
            </p>
          </div>
        </section>

        <section
          id="graph-section"
          className="mt-4 scroll-mt-4 rounded-3xl bg-white p-5 shadow-sm"
        >
          <h2 className="mb-4 text-sm font-medium text-neutral-700">
            支出のカテゴリ内訳
          </h2>
          <CategoryDonut
            data={expenseByCategory}
            onSelect={(cat) => {
              setFilterCategory({ type: "expense", category: cat });
              document
                .getElementById("list-section")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
          />
          <h2 className="mt-6 mb-4 text-sm font-medium text-neutral-700">
            収入のカテゴリ内訳
          </h2>
          <CategoryDonut
            data={incomeByCategory}
            label="収入合計"
            emptyText="この月の収入はまだありません"
            onSelect={(cat) => {
              setFilterCategory({ type: "income", category: cat });
              document
                .getElementById("list-section")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
          />
          <p className="mt-4 text-xs leading-relaxed text-neutral-600">
            カテゴリ名を押すと、そのカテゴリの記録だけを下の一覧で見られます。
          </p>
        </section>

        {/* 追加・編集フォーム */}
        <section
          id="form-section"
          key={`form-${errorFxId}`}
          className={`relative mt-4 scroll-mt-4 rounded-3xl bg-white p-5 shadow-sm ${
            errorFxId > 0 ? "shake" : ""
          }`}
        >
          {burstId > 0 && burstKind === "income" && (
            <div
              key={burstId}
              className="pointer-events-none absolute inset-0 z-10"
              aria-hidden="true"
            >
              {/* 収入は集まるイメージ：コインが周りから入力欄の真ん中へ集まってくる */}
              {Array.from({ length: 16 }).map((_, i) => {
                const ang = ((i * 137.5) % 360) * (Math.PI / 180);
                const rx = 150 + (i % 4) * 35;
                const ry = 65 + (i % 3) * 26;
                return (
                  <span
                    key={i}
                    className="coin-gather"
                    style={
                      {
                        "--sx": `${Math.cos(ang) * rx}px`,
                        "--sy": `${Math.sin(ang) * ry}px`,
                        "--ex": `${((i * 53) % 97) - 48}px`,
                        "--ey": `${((i * 29) % 41) - 20}px`,
                        "--rot": `${(i % 2 === 0 ? 1 : -1) * (120 + (i % 5) * 40)}deg`,
                        animationDelay: `${(i % 8) * 0.05}s`,
                      } as React.CSSProperties
                    }
                  />
                );
              })}
            </div>
          )}
          {burstId > 0 && burstKind === "expense" && (
            <div
              key={burstId}
              className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0"
              aria-hidden="true"
            >
              {/* 支出は散財イメージ：コインとお札が勢いよく飛んでいく */}
              {Array.from({ length: 10 }).map((_, i) => (
                <span
                  key={`coin-${i}`}
                  className="coin-flyout"
                  style={
                    {
                      left: `${8 + i * 8.6}%`,
                      "--dx": `${(i - 4.5) * 52}px`,
                      "--dy": `${-80 - (i % 4) * 38}px`,
                      "--rot": `${(i % 2 === 0 ? 1 : -1) * (140 + (i % 5) * 45)}deg`,
                      animationDelay: `${(i % 4) * 0.04}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
              {Array.from({ length: 8 }).map((_, i) => (
                <span
                  key={`bill-${i}`}
                  className="bill-particle"
                  style={
                    {
                      left: `${12 + i * 10.5}%`,
                      "--dx": `${(i - 3.5) * 68}px`,
                      "--dy": `${-110 - (i % 3) * 45}px`,
                      "--rot": `${(i % 2 === 0 ? -1 : 1) * (160 + (i % 4) * 60)}deg`,
                      animationDelay: `${0.03 + (i % 3) * 0.05}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}
          {errorFxId > 0 && (
            <div
              key={`err-${errorFxId}`}
              className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0"
              aria-hidden="true"
            >
              {Array.from({ length: 8 }).map((_, i) => (
                <span
                  key={i}
                  className="coin-scatter"
                  style={
                    {
                      "--dx": `${(i - 3.5) * 36}px`,
                      "--dy": `${60 + (i % 3) * 30}px`,
                      animationDelay: `${i * 0.03}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}
          <h2 className="text-sm font-medium text-neutral-700">
            {editingId ? "記録を編集中（一覧の中で編集できます）" : "記録を追加"}
          </h2>
          {editingId && (
            <p className="mt-2 text-xs text-neutral-500">
              上に戻らなくて大丈夫です。編集したい記録の欄が、その場で入力欄に変わっています。
            </p>
          )}

          {chips.length > 0 && !editingId && (
            <div className="mt-3 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <span
                  key={chip.name}
                  className="inline-flex items-center gap-1 rounded-full border border-neutral-300 py-1 pr-2 pl-3 text-xs"
                >
                  <button
                    onClick={() => {
                      setType(chip.type);
                      setCategory(chip.category);
                      setMemo(chip.name);
                    }}
                    className="hover:text-neutral-900"
                  >
                    {chip.name}
                  </button>
                  <button
                    onClick={() =>
                      settings &&
                      updateSettings({
                        hiddenNames: [...settings.hiddenNames, chip.name],
                      })
                    }
                    className="text-neutral-400 hover:text-neutral-900"
                    aria-label={`${chip.name}を非表示`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {!editingId && (
          <form
            onSubmit={handleSubmit}
            className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            <label className="block">
              <span className="mb-1 block text-xs text-neutral-500">種別</span>
              <select
                className={inputClass}
                value={type}
                onChange={(e) => {
                  const next = e.target.value as "income" | "expense";
                  setType(next);
                  setCategory(
                    next === "expense"
                      ? EXPENSE_CATEGORIES[0]
                      : INCOME_CATEGORIES[0],
                  );
                }}
              >
                <option value="expense">支出</option>
                <option value="income">収入</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-neutral-500">
                金額（円）
              </span>
              <input
                ref={amountRef}
                className={inputClass}
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                placeholder="1000"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-neutral-500">
                カテゴリ
              </span>
              <select
                className={inputClass}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-neutral-500">日付</span>
              <input
                className={inputClass}
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </label>
            <label className="col-span-2 block sm:col-span-2">
              <span className="mb-1 block text-xs text-neutral-500">
                メモ（任意）
              </span>
              <input
                className={inputClass}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                maxLength={200}
                placeholder="スーパーで買い物 など"
              />
            </label>
            <label className="col-span-2 block sm:col-span-2">
              <span className="mb-1 block text-xs text-neutral-500">
                タグ（任意・メモとは別。カンマ区切りで複数OK）
              </span>
              <input
                className={inputClass}
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                maxLength={200}
                placeholder="例：コンビニ, 平日"
              />
              <span className="mt-1 block text-[11px] leading-relaxed text-neutral-500">
                タグを付けておくと、一覧でタグを押すだけで同じタグの記録をぱっと探せます。
              </span>
            </label>
            <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-3">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-neutral-900 px-6 py-2 text-sm font-medium text-white hover:bg-neutral-600 disabled:opacity-50"
              >
                {submitting ? "保存中…" : editingId ? "更新する" : "追加する"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-full border border-neutral-300 px-6 py-2 text-sm hover:bg-neutral-100"
                >
                  キャンセル
                </button>
              )}
              {!editingId &&
                [100, 500, 1000].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() =>
                      setAmount(String((Number(amount) || 0) + n))
                    }
                    className="rounded-full border border-neutral-300 px-3 py-2 text-xs hover:bg-neutral-100"
                  >
                    +{n}
                  </button>
                ))}
            </div>
          </form>
          )}
        </section>

        {/* 一覧 */}
        <section
          id="list-section"
          className="mt-4 scroll-mt-4 rounded-3xl bg-white p-5 shadow-sm"
        >
          <h2 className="text-sm font-medium text-neutral-700">
            {month.replace("-", "年")}月の記録（{transactions.length}件）
          </h2>

          {/* 絞り込み：検索・タグ・カテゴリ */}
          {transactions.length > 0 && (
            <div className="mt-3 space-y-2">
              <input
                className={inputClass}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="メモ・カテゴリ・タグで探す"
                aria-label="記録を検索"
              />
              {allTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setFilterTag(filterTag === tag ? null : tag)
                      }
                      className={`rounded-full px-2.5 py-1 text-xs ${
                        filterTag === tag
                          ? "bg-neutral-900 text-white"
                          : "border border-neutral-300 text-neutral-700 hover:bg-neutral-100"
                      }`}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
              {isFiltering && (
                <p className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
                  <span>
                    絞り込み中：{filteredTransactions.length}件
                    {filterCategory && `（カテゴリ：${filterCategory.category}）`}
                    {filterTag && `（タグ：#${filterTag}）`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchText("");
                      setFilterTag(null);
                      setFilterCategory(null);
                    }}
                    className="font-medium text-neutral-900 underline underline-offset-2"
                  >
                    絞り込みを解除
                  </button>
                </p>
              )}
            </div>
          )}

          {loading ? (
            <MiniLoader />
          ) : transactions.length === 0 ? (
            <p className="mt-4 text-sm text-neutral-500">
              この月の記録はまだありません
            </p>
          ) : filteredTransactions.length === 0 ? (
            <p className="mt-4 text-sm text-neutral-500">
              条件に合う記録がありません
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-neutral-200">
              {filteredTransactions.map((tx) => (
                <li key={tx.id} className="py-3">
                  {editingId === tx.id ? (
                    /* その場で編集：上部のフォームまで戻らず、この欄の中で直接直せる */
                    <form
                      onSubmit={handleSubmit}
                      className="grid grid-cols-2 gap-3"
                    >
                      <label className="block">
                        <span className="mb-1 block text-xs text-neutral-500">
                          種別
                        </span>
                        <select
                          className={inputClass}
                          value={type}
                          onChange={(e) => {
                            const next = e.target.value as
                              | "income"
                              | "expense";
                            setType(next);
                            setCategory(
                              next === "expense"
                                ? EXPENSE_CATEGORIES[0]
                                : INCOME_CATEGORIES[0],
                            );
                          }}
                        >
                          <option value="expense">支出</option>
                          <option value="income">収入</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs text-neutral-500">
                          金額（円）
                        </span>
                        <input
                          className={inputClass}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          required
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs text-neutral-500">
                          カテゴリ
                        </span>
                        <select
                          className={inputClass}
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                        >
                          {categories.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs text-neutral-500">
                          日付
                        </span>
                        <input
                          className={inputClass}
                          type="date"
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          required
                        />
                      </label>
                      <label className="col-span-2 block">
                        <span className="mb-1 block text-xs text-neutral-500">
                          メモ（任意）
                        </span>
                        <input
                          className={inputClass}
                          value={memo}
                          onChange={(e) => setMemo(e.target.value)}
                          maxLength={200}
                        />
                      </label>
                      <label className="col-span-2 block">
                        <span className="mb-1 block text-xs text-neutral-500">
                          タグ（任意・カンマ区切り）
                        </span>
                        <input
                          className={inputClass}
                          value={tagsInput}
                          onChange={(e) => setTagsInput(e.target.value)}
                          maxLength={200}
                        />
                      </label>
                      <div className="col-span-2 flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="rounded-full bg-neutral-900 px-5 py-2 text-sm font-medium text-white hover:bg-neutral-600 disabled:opacity-50"
                        >
                          {submitting ? "保存中…" : "保存する"}
                        </button>
                        <button
                          type="button"
                          onClick={resetForm}
                          className="rounded-full border border-neutral-300 bg-white px-5 py-2 text-sm text-neutral-600 hover:bg-neutral-100"
                        >
                          キャンセル
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                  {/* 上段：種別・内容・金額（文字サイズを変えても崩れないよう操作ボタンと分離） */}
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs ${
                        tx.type === "income"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-600"
                      }`}
                    >
                      {tx.type === "income" ? "収入" : "支出"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {tx.category}
                        {tx.memo && (
                          <span className="ml-2 font-normal text-neutral-500">
                            {tx.memo}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-neutral-500">{tx.date}</p>
                      {parseTags(tx.tags).length > 0 && (
                        <p className="mt-1 flex flex-wrap gap-1">
                          {parseTags(tx.tags).map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => setFilterTag(tag)}
                              className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 hover:bg-neutral-200"
                              title={`タグ「${tag}」で絞り込む`}
                            >
                              #{tag}
                            </button>
                          ))}
                        </p>
                      )}
                    </div>
                    <span
                      className={`text-sm font-semibold whitespace-nowrap ${
                        tx.type === "income"
                          ? "text-emerald-600"
                          : "text-neutral-900"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {yen(tx.amount)}
                    </span>
                  </div>
                  {/* 下段：操作ボタン（自分の行に右寄せ。文字サイズ変更時もここだけ整列が保たれる） */}
                  <div className="mt-2 flex flex-wrap justify-end gap-2">
                    <button
                      onClick={() => startEdit(tx)}
                      className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-xs whitespace-nowrap text-neutral-600 shadow-sm transition hover:bg-neutral-100 active:bg-neutral-200"
                    >
                      編集
                    </button>
                    <button
                      onClick={() => void handleDuplicate(tx)}
                      className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-xs whitespace-nowrap text-neutral-600 shadow-sm transition hover:bg-neutral-100 active:bg-neutral-200"
                      title="同じ内容を今日の日付で追加します"
                      aria-label={`${tx.category}を今日も同じ内容で記録`}
                    >
                      今日も同じ内容で記録
                    </button>
                    <button
                      onClick={() => handleDelete(tx.id)}
                      className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs whitespace-nowrap text-red-600 shadow-sm transition hover:bg-red-100 active:bg-red-200"
                    >
                      削除
                    </button>
                  </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="mt-6 pb-2 text-center text-xs text-neutral-400">
          <a
            href="https://ofuse.me/melup_3"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-neutral-600"
          >
            開発者を支援する
          </a>
          <span className="mx-1.5">・</span>
          <Link
            href="/terms"
            className="underline underline-offset-2 hover:text-neutral-600"
          >
            利用規約
          </Link>
          <span className="mx-1.5">・</span>
          <Link
            href="/privacy"
            className="underline underline-offset-2 hover:text-neutral-600"
          >
            プライバシーポリシー
          </Link>
        </p>
      </main>

      {/* 達成演出オーバーレイ */}
      {celebration && (
        <div
          key={celebration.id}
          className="fixed inset-0 z-50 flex items-center justify-center"
          onClick={dismissCelebration}
          role="presentation"
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {Array.from({ length: 76 }).map((_, i) => {
              const crand = (a: number, b: number) => {
                const x = Math.sin(a * 127.1 + b * 74.7) * 43758.5453;
                return x - Math.floor(x);
              };
              const wave = i < 46 ? 0 : 1;
              const j = wave === 0 ? i : i - 46;
              const seed = j + wave * 31;
              const angle = crand(seed, 41) * Math.PI * 2;
              const dist = 24 + crand(seed, 42) * 40;
              const shape = j % 3;
              return (
                <span
                  key={i}
                  className="confetti-burst"
                  style={
                    {
                      width: shape === 1 ? 10 : shape === 2 ? 6 : 9,
                      height: shape === 1 ? 10 : shape === 2 ? 18 : 15,
                      borderRadius: shape === 1 ? "50%" : 2,
                      background: ["#f5c542", "#ef4444", "#3b82f6", "#10b981", "#a855f7", "#ec4899", "#f97316"][i % 7],
                      "--dx": `${Math.cos(angle) * dist}vmin`,
                      "--dy": `${Math.sin(angle) * dist * 0.8 - 12}vmin`,
                      "--fall": `${30 + crand(seed, 43) * 26}vmin`,
                      "--rot": `${(crand(seed, 44) > 0.5 ? 1 : -1) * (360 + crand(seed, 45) * 720)}deg`,
                      "--dur": `${2.5 + crand(seed, 46) * 0.9}s`,
                      animationDelay: `${wave * 0.18 + crand(seed, 47) * 0.05}s`,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>
          <div className="pop relative mx-4 rounded-3xl bg-white px-8 py-7 text-center shadow-2xl">
            <p className="text-3xl font-bold tracking-tight">
              {celebration.kind === "income"
                ? `${yen(celebration.amount)}達成！`
                : `${celebration.days}日連続記録！`}
            </p>
            <p className="mt-2 text-lg">おめでとう🎉</p>
            <p className="mt-1 text-sm text-neutral-500">
              {celebration.kind === "income"
                ? `今月の収入が ${yen(celebration.amount)} を超えました`
                : `${celebration.days}日連続で記録できました。この調子！`}
            </p>
          </div>
        </div>
      )}

      {/* アカウント削除（退会）の確認モーダル */}
      {showDeleteAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6"
          role="dialog"
          aria-modal="true"
          aria-label="アカウント削除の確認"
          onClick={() => {
            if (!deletingAccount) setShowDeleteAccount(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-red-600">
              アカウントを削除しますか？
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-700">
              {userName}（{userEmail}
              ）のアカウントと、サーバーに保存されたすべての収支記録が削除されます。この操作は元に戻せません。
            </p>

            <label className="mt-4 block text-xs text-neutral-500">
              確認のため「削除」と入力してください
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                disabled={deletingAccount}
                className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900"
                placeholder="削除"
              />
            </label>

            <label className="mt-3 block text-xs text-neutral-500">
              パスワード（メールアドレスとパスワードで登録した方のみ）
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                disabled={deletingAccount}
                className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900"
                placeholder="ソーシャルログインのみの方は空欄"
                autoComplete="current-password"
              />
            </label>

            {deleteError && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setShowDeleteAccount(false)}
                disabled={deletingAccount}
                className="flex-1 rounded-full border border-neutral-300 py-2.5 text-sm text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
              >
                キャンセル
              </button>
              <button
                onClick={() => void handleDeleteAccount()}
                disabled={
                  deleteConfirmText !== "削除" || deletingAccount
                }
                className="flex-1 rounded-full bg-red-600 py-2.5 text-sm text-white hover:bg-red-500 disabled:opacity-50"
              >
                {deletingAccount ? "削除中…" : "削除する"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 複製完了ログ（画面の前に表示、OKで閉じる） */}
      {duplicateLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6"
          role="dialog"
          aria-modal="true"
          aria-label="複製完了"
          onClick={() => setDuplicateLog(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm leading-relaxed text-neutral-800">
              {duplicateLog}
            </p>
            <button
              onClick={() => setDuplicateLog(null)}
              className="mt-5 w-full rounded-full bg-neutral-900 py-2.5 text-sm text-white hover:bg-neutral-600"
              autoFocus
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* モバイル用ボトムナビ */}
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-neutral-200 bg-white/95 backdrop-blur sm:hidden">
        <div className="grid grid-cols-4">
          {[
            { label: "登録", target: "form-section" },
            { label: "グラフ", target: "graph-section" },
            { label: "一覧", target: "list-section" },
          ].map((item) => (
            <button
              key={item.target}
              onClick={() =>
                document
                  .getElementById(item.target)
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              className="py-3 text-sm text-neutral-700 hover:bg-neutral-100"
            >
              {item.label}
            </button>
          ))}
          <button
            onClick={() => {
              setShowSettings(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="py-3 text-sm text-neutral-700 hover:bg-neutral-100"
          >
            設定
          </button>
        </div>
      </nav>
    </div>
  );
}
