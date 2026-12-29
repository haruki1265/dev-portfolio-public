// 背景の小さな星。サーバーとブラウザで同じ絵になるように、乱数ではなく決まった式で散らす
const DOTS = Array.from({ length: 48 }, (_, i) => ({
  x: ((i * 75.488 + 7) % 100).toFixed(2),
  y: ((i * 56.984 + 11) % 100).toFixed(2),
  size: [2, 3, 5][i % 3],
  delay: `${-((i * 0.77) % 4).toFixed(2)}s`,
}));

export function Dots() {
  return (
    <div className="dots" aria-hidden="true">
      {DOTS.map((d, i) => (
        <i key={i} style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.size, height: d.size, animationDelay: d.delay }} />
      ))}
    </div>
  );
}
