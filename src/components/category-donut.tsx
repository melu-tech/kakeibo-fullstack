"use client";

/**
 * 支出カテゴリ別の簡易ドーナツチャート（SVG）。
 * ライブラリなしで stroke-dasharray の分割描画で実装。
 */

const COLORS = [
  "#171717",
  "#737373",
  "#a3a3a3",
  "#d4d4d4",
  "#404040",
  "#525252",
  "#8a8a8a",
  "#bdbdbd",
  "#2f2f2f",
];

type Slice = { category: string; total: number };

export function CategoryDonut({
  data,
  label = "支出合計",
  emptyText = "この月の支出はまだありません",
}: {
  data: Slice[];
  label?: string;
  emptyText?: string;
}) {
  const total = data.reduce((sum, d) => sum + d.total, 0);
  if (total === 0) {
    return <p className="text-sm text-neutral-400">{emptyText}</p>;
  }

  const R = 60;
  const C = 2 * Math.PI * R;

  // 各スライスの開始位置（offset）を事前に計算する
  const slices = data.map((d, i) => {
    const start = data
      .slice(0, i)
      .reduce((sum, prev) => sum + (prev.total / total) * C, 0);
    return { ...d, dash: (d.total / total) * C, start };
  });

  return (
    <div className="flex items-center gap-6">
      <svg width="160" height="160" viewBox="0 0 160 160" className="shrink-0">
        <circle
          cx="80"
          cy="80"
          r={R}
          fill="none"
          stroke="#ccd6e2"
          strokeWidth="22"
        />
        {slices.map((d, i) => (
          <circle
            key={d.category}
            cx="80"
            cy="80"
            r={R}
            fill="none"
            stroke={COLORS[i % COLORS.length]}
            strokeWidth="22"
            strokeDasharray={`${Math.max(d.dash - 2, 0.5)} ${C - d.dash + 2}`}
            strokeDashoffset={-d.start}
            transform="rotate(-90 80 80)"
          />
        ))}
        <text
          x="80"
          y="76"
          textAnchor="middle"
          className="fill-neutral-500"
          fontSize="11"
        >
          {label}
        </text>
        <text
          x="80"
          y="94"
          textAnchor="middle"
          className="fill-neutral-900"
          fontSize="14"
          fontWeight="600"
        >
          ¥{total.toLocaleString()}
        </text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-1.5">
        {data.map((d, i) => (
          <li
            key={d.category}
            className="flex items-center gap-2 text-sm text-neutral-700"
          >
            <span
              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: COLORS[i % COLORS.length] }}
            />
            <span className="flex-1 truncate">{d.category}</span>
            <span className="text-neutral-500">
              {Math.round((d.total / total) * 100)}%
            </span>
            <span className="font-medium">
              ¥{d.total.toLocaleString()}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
