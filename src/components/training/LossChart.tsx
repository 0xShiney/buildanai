"use client";

import { buildLossSeries, type TrainingRun } from "@/game";
import { t } from "@/i18n";

interface LossChartProps {
  run: Pick<TrainingRun, "id" | "startedDay" | "datasetId" | "workDone" | "workTotal">;
  seed: number;
}

const W = 360;
const H = 132;
const PAD_LEFT = 30;
const PAD_RIGHT = 10;
const PAD_TOP = 10;
const PAD_BOTTOM = 22;
const PLOT_W = W - PAD_LEFT - PAD_RIGHT;
const PLOT_H = H - PAD_TOP - PAD_BOTTOM;
const Y_MAX = 4;

function xFor(progress: number): number {
  return PAD_LEFT + progress * PLOT_W;
}

function yFor(loss: number): number {
  const clamped = Math.min(Y_MAX, Math.max(0, loss));
  return PAD_TOP + (1 - clamped / Y_MAX) * PLOT_H;
}

/** Flat SVG loss chart. It grows from the left as training advances. */
export function LossChart({ run, seed }: LossChartProps) {
  const series = buildLossSeries(run, seed, 56);
  const points = series.map((point) => ({
    x: xFor(point.progress),
    y: yFor(point.loss),
  }));
  const polyline = points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
  const area =
    points.length > 1
      ? `${xFor(0)},${yFor(0)} ${polyline} ${points[points.length - 1].x.toFixed(2)},${yFor(0)}`
      : "";
  const last = points[points.length - 1];
  const yTicks = [0, 1, 2, 3, 4];
  const xTicks = [0, 0.5, 1];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={t("training.active.chartAria")}
      className="block h-[132px] w-full overflow-visible"
    >
      {yTicks.map((tick) => (
        <g key={tick}>
          <line
            x1={PAD_LEFT}
            x2={W - PAD_RIGHT}
            y1={yFor(tick)}
            y2={yFor(tick)}
            stroke="#27272c"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          <text
            x={PAD_LEFT - 7}
            y={yFor(tick) + 3}
            textAnchor="end"
            fontSize={9}
            fill="#9b9ba6"
            fontFamily="IBM Plex Mono, monospace"
          >
            {tick}
          </text>
        </g>
      ))}

      {xTicks.map((tick) => (
        <text
          key={tick}
          x={xFor(tick)}
          y={H - 6}
          textAnchor={tick === 0 ? "start" : tick === 1 ? "end" : "middle"}
          fontSize={9}
          fill="#9b9ba6"
          fontFamily="IBM Plex Mono, monospace"
        >
          {`${Math.round(tick * 100)}%`}
        </text>
      ))}

      {area && <polygon points={area} fill="var(--brand)" fillOpacity={0.08} />}
      {points.length > 1 && (
        <polyline
          points={polyline}
          fill="none"
          stroke="var(--brand)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {last && (
        <circle
          cx={last.x}
          cy={last.y}
          r={3.2}
          fill="var(--brand)"
          stroke="#0f0f12"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}
