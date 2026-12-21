"use client";

import type { City } from "@/data/cities";
import { BALANCE } from "@/data/balance";
import type { makeProjection } from "@/lib/world";

type Projection = ReturnType<typeof makeProjection>;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function wrapLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/**
 * Radial user-density heatmap around the HQ city. The glow grows with users;
 * a handful of seeded secondary blobs give it an organic shape.
 */
export function UsersHeatmap({
  city,
  users,
  projection,
}: {
  city: City;
  users: number;
  projection: Projection;
}) {
  if (users <= 0) return null;
  const center = projection([city.lon, city.lat]);
  if (!center) return null;

  const growth = Math.min(1, Math.sqrt(users / BALANCE.goal.users));
  const radius = 18 + 72 * growth;
  const gradientId = `users-heat-${city.id}`;
  const seed = city.id
    .split("")
    .reduce((sum, char) => sum + char.charCodeAt(0), 0);

  const blobs = Array.from({ length: 7 }, (_, index) => {
    const angle = index * 2.399963 + (seed % 31) / 10;
    const degrees = radius * (0.35 + ((seed + index * 17) % 40) / 100) / 4;
    const lon = wrapLon(
      city.lon +
        (degrees * Math.cos(angle)) / Math.max(0.35, Math.cos((city.lat * Math.PI) / 180)),
    );
    const lat = clamp(city.lat + degrees * Math.sin(angle), -70, 75);
    const point = projection([lon, lat]);
    return point ? { x: point[0], y: point[1] } : null;
  }).filter((point): point is { x: number; y: number } => Boolean(point));

  return (
    <g aria-hidden="true" pointerEvents="none">
      <defs>
        <radialGradient id={gradientId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.55} />
          <stop offset="45%" stopColor="var(--brand)" stopOpacity={0.28} />
          <stop offset="80%" stopColor="var(--brand)" stopOpacity={0.08} />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle
        cx={center[0]}
        cy={center[1]}
        r={radius}
        fill={`url(#${gradientId})`}
      />
      {blobs.map((blob, index) => (
        <circle
          key={index}
          cx={blob.x}
          cy={blob.y}
          r={radius * (0.3 + ((seed + index * 13) % 20) / 100)}
          fill={`url(#${gradientId})`}
          opacity={0.55}
        />
      ))}
    </g>
  );
}
