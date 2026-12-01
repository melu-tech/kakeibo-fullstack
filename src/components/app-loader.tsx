// 粋なロード画面（全面版と、カード内用のミニ版）
const PETALS = Array.from({ length: 8 }, (_, i) => {
  const r = (n: number) => {
    const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return {
    key: i,
    style: {
      left: `${r(1) * 100}%`,
      width: 10 + r(2) * 10,
      height: 10 + r(2) * 10,
      animationDuration: `${8 + r(4) * 7}s`,
      animationDelay: `${-r(5) * 12}s`,
    } as React.CSSProperties,
  };
});

export function AppLoader() {
  return (
    <div className="loader-screen">
      <span className="auth-blob loader-blob-a" aria-hidden="true" />
      <span className="auth-blob loader-blob-b" aria-hidden="true" />
      {PETALS.map((p) => (
        <span key={p.key} className="petal" style={p.style} aria-hidden="true" />
      ))}
      <div className="loader-inner">
        <div className="loader-coin" aria-hidden="true">
          ¥
        </div>
        <div className="loader-shadow" aria-hidden="true" />
        <p className="auth-title loader-title">家計管理アプリ</p>
        <p className="loader-text">
          読み込み中
          <span className="loader-dots" aria-hidden="true">
            <span className="loader-dot" />
            <span className="loader-dot" />
            <span className="loader-dot" />
          </span>
        </p>
      </div>
    </div>
  );
}

export function MiniLoader() {
  return (
    <p className="loader-text mt-4">
      読み込み中
      <span className="loader-dots" aria-hidden="true">
        <span className="loader-dot" />
        <span className="loader-dot" />
        <span className="loader-dot" />
      </span>
    </p>
  );
}
