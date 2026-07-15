import { trendColor } from "@/lib/format";

interface SparklineProps {
  points: number[];
  /** 색을 정하는 등락값. 없으면 첫 점 대비 마지막 점으로 판단. */
  change?: number;
  width?: number;
  height?: number;
  className?: string;
  /** true면 부모 폭을 꽉 채운다(카드용). 선 두께는 non-scaling-stroke로 유지. */
  fluid?: boolean;
}

/**
 * 인라인 SVG 미니 라인 차트. 상승=빨강 / 하락=파랑.
 * 기본은 폭 고정, fluid=true면 카드 폭을 꽉 채운다.
 */
export default function Sparkline({
  points,
  change,
  width = 76,
  height = 30,
  className,
  fluid = false,
}: SparklineProps) {
  if (!points || points.length < 2) {
    return (
      <svg
        width={fluid ? undefined : width}
        height={height}
        className={fluid ? `w-full ${className ?? ""}` : className}
        aria-hidden
      />
    );
  }

  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const pad = 2;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const coords = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * innerW;
    // 위가 높은 값이 되도록 y 반전
    const y = pad + (1 - (p - min) / span) * innerH;
    return [x, y] as const;
  });

  const line = coords
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(" ");

  // 면적 채우기 경로 (라인 아래로 내려 닫음)
  const area =
    `${line} L${coords[coords.length - 1][0].toFixed(2)} ${height - pad} ` +
    `L${coords[0][0].toFixed(2)} ${height - pad} Z`;

  const delta = change ?? points[points.length - 1] - points[0];
  const color = trendColor(delta);
  const gid = `spark-${Math.abs(Math.round(delta * 1000))}-${color.slice(1)}`;

  return (
    <svg
      width={fluid ? undefined : width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={fluid ? "none" : "xMidYMid meet"}
      className={fluid ? `w-full ${className ?? ""}` : className}
      role="img"
      aria-label="장중 추이"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.16" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} stroke="none" />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect={fluid ? "non-scaling-stroke" : undefined}
      />
    </svg>
  );
}
