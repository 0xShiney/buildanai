"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BALANCE } from "@/data/balance";
import { getCitiesByContinent, getCity } from "@/data/cities";
import {
  CONTINENT_VIEWS,
  WORLD_VIEW,
  type ContinentId,
  type MapView,
} from "@/data/continents";
import { randomAt } from "@/game";
import { t } from "@/i18n";
import { hashString } from "@/game/rng";
import { cn } from "@/lib/utils";
import {
  MAP_HEIGHT,
  MAP_WIDTH,
  WORLD_FEATURES,
  countryPath,
  getCountryContinent,
  makeProjection,
} from "@/lib/world";

export interface RegionPin {
  regionId: string;
  cityId: string;
  status: "home" | "owned" | "buy" | "rival";
  red: boolean;
  latencyMs: number;
}

interface WorldMapProps {
  mode: "onboarding" | "game";
  selectedContinent?: ContinentId | null;
  onSelectContinent?: (continent: ContinentId) => void;
  /** Fixed view for a map that should not follow selectedContinent. */
  view?: MapView;
  cityIds?: readonly string[];
  selectedCityId?: string | null;
  onSelectCity?: (cityId: string) => void;
  hqCityId?: string | null;
  onOpenHq?: () => void;
  users?: number;
  showUsers?: boolean;
  regionPins?: RegionPin[];
  selectedRegionId?: string | null;
  onSelectRegion?: (regionId: ContinentId) => void;
  className?: string;
}

interface Point {
  x: number;
  y: number;
}

function easeInOutCubic(value: number): number {
  return value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function interpolateView(from: MapView, to: MapView, amount: number): MapView {
  const deltaLon = ((to.lon - from.lon + 540) % 360) - 180;
  return {
    lon: from.lon + deltaLon * amount,
    lat: lerp(from.lat, to.lat, amount),
    zoom: from.zoom * Math.pow(to.zoom / from.zoom, amount),
  };
}

function sameView(a: MapView, b: MapView): boolean {
  return a.lon === b.lon && a.lat === b.lat && a.zoom === b.zoom;
}

function wrapLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function WorldMap({
  mode,
  selectedContinent = null,
  onSelectContinent,
  view,
  cityIds,
  selectedCityId = null,
  onSelectCity,
  hqCityId = null,
  onOpenHq,
  users = 0,
  showUsers = true,
  regionPins,
  selectedRegionId = null,
  onSelectRegion,
  className,
}: WorldMapProps) {
  const targetView = useMemo<MapView>(() => {
    if (view) return view;
    if (mode === "onboarding" && selectedContinent) {
      return CONTINENT_VIEWS[selectedContinent];
    }
    return WORLD_VIEW;
  }, [mode, selectedContinent, view]);

  const [currentView, setCurrentView] = useState<MapView>(targetView);
  const currentRef = useRef<MapView>(targetView);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    currentRef.current = currentView;
  }, [currentView]);

  useEffect(() => {
    const from = currentRef.current;
    if (sameView(from, targetView)) return;

    const start = performance.now();
    const duration = 700;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);

    const step = (now: number) => {
      const raw = Math.min(1, (now - start) / duration);
      const next = interpolateView(from, targetView, easeInOutCubic(raw));
      currentRef.current = next;
      setCurrentView(next);
      if (raw < 1) {
        frameRef.current = requestAnimationFrame(step);
      } else {
        frameRef.current = null;
      }
    };
    frameRef.current = requestAnimationFrame(step);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, [targetView]);

  const projection = useMemo(() => makeProjection(currentView), [currentView]);

  const countries = useMemo(
    () =>
      WORLD_FEATURES.map((country) => ({
        key: String(country.id ?? country.properties.name),
        name: country.properties.name,
        continent: getCountryContinent(country.properties.name),
        d: countryPath(projection, country),
      })),
    [projection],
  );

  const pins = useMemo(() => {
    const ids =
      cityIds ??
      (mode === "onboarding" && selectedContinent
        ? getCitiesByContinent(selectedContinent).map((city) => city.id)
        : []);
    return ids
      .map((id) => {
        const city = getCity(id);
        const point = projection([city.lon, city.lat]);
        if (!point) return null;
        return { city, x: point[0], y: point[1] };
      })
      .filter((pin): pin is { city: ReturnType<typeof getCity>; x: number; y: number } => {
        if (!pin) return false;
        return (
          pin.x > 8 && pin.x < MAP_WIDTH - 8 && pin.y > 8 && pin.y < MAP_HEIGHT - 8
        );
      });
  }, [cityIds, mode, projection, selectedContinent]);

  const hq = useMemo(() => {
    if (mode !== "game" || !hqCityId) return null;
    const city = getCity(hqCityId);
    const point = projection([city.lon, city.lat]);
    if (!point) return null;
    return { city, x: point[0], y: point[1] };
  }, [hqCityId, mode, projection]);

  const userDots = useMemo(() => {
    if (mode !== "game" || !hq || users <= 0 || !showUsers) return [];
    const seedBase = hashString(hq.city.id);
    const growth = Math.min(1, Math.sqrt(users / BALANCE.goal.users));
    const maxRadius = 70 * growth;
    const total = 110;
    const count = Math.min(
      total,
      Math.max(4, Math.ceil((users / BALANCE.goal.users) * total) + 3),
    );
    const dots: Array<Point & { r: number; o: number }> = [];
    for (let i = 0; i < count; i += 1) {
      const frac = (i + 0.5) / total;
      const angle =
        i * 2.399963229728653 + ((seedBase % 628) / 628) * Math.PI * 2;
      const jitter = 0.86 + randomAt(seedBase + i, i) * 0.28;
      const radiusDeg = Math.sqrt(frac) * maxRadius * jitter;
      const lat = clamp(
        hq.city.lat + radiusDeg * Math.sin(angle),
        -60,
        72,
      );
      const lon = wrapLon(
        hq.city.lon +
          (radiusDeg * Math.cos(angle)) /
            Math.max(0.35, Math.cos((hq.city.lat * Math.PI) / 180)),
      );
      const point = projection([lon, lat]);
      if (!point) continue;
      if (
        point[0] < 6 ||
        point[0] > MAP_WIDTH - 6 ||
        point[1] < 6 ||
        point[1] > MAP_HEIGHT - 6
      ) {
        continue;
      }
      dots.push({
        x: point[0],
        y: point[1],
        r: 1.6 + randomAt(seedBase + 31, i + 17) * 1.5,
        o: 0.45 + randomAt(seedBase + 73, i + 5) * 0.45,
      });
    }
    return dots;
  }, [hq, mode, projection, showUsers, users]);

  const regionPinPoints = useMemo(() => {
    if (mode !== "game" || !regionPins || regionPins.length === 0) return [];
    return regionPins
      .map((pin) => {
        const city = getCity(pin.cityId);
        const point = projection([city.lon, city.lat]);
        if (!point) return null;
        // Offset the home pin so the HQ marker does not cover it.
        const x = point[0] + (pin.status === "home" ? 17 : 0);
        const y = point[1] + (pin.status === "home" ? 17 : 0);
        return { ...pin, x, y, city };
      })
      .filter(
        (pin): pin is RegionPin & { x: number; y: number; city: ReturnType<typeof getCity> } =>
          Boolean(pin),
      );
  }, [mode, projection, regionPins]);

  const interactive = mode === "onboarding" && Boolean(onSelectContinent);
  const activeContinent =
    selectedContinent ?? (mode === "game" && hq ? hq.city.continent : null);
  const showAllLabels = pins.length <= 2;

  const handleCountryClick = (continent: ContinentId | null) => {
    if (!interactive || !continent || !onSelectContinent) return;
    onSelectContinent(continent);
  };

  return (
    <svg
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={t("map.aria")}
      className={cn(
        "block h-full w-full select-none",
        interactive && "wm-interactive",
        className,
      )}
    >
      <g>
        {countries.map((country) => {
          const isSelected =
            country.continent !== null && country.continent === activeContinent;
          const clickable = interactive && country.continent !== null;
          return (
            <path
              key={country.key}
              d={country.d}
              className={cn("wm-country", clickable && "wm-country-clickable")}
              data-selected={isSelected ? "true" : undefined}
              fill={isSelected ? "var(--brand)" : "#17171b"}
              fillOpacity={isSelected ? (mode === "game" ? 0.14 : 0.3) : 1}
              stroke={isSelected ? "var(--brand)" : "#303038"}
              strokeOpacity={isSelected ? 0.85 : 1}
              strokeWidth={0.55}
              vectorEffect="non-scaling-stroke"
              onClick={clickable ? () => handleCountryClick(country.continent) : undefined}
            />
          );
        })}
      </g>

      {userDots.length > 0 && (
        <g aria-hidden="true">
          {userDots.map((dot, index) => (
            <circle
              key={index}
              cx={dot.x}
              cy={dot.y}
              r={dot.r}
              fill="var(--brand)"
              fillOpacity={dot.o}
            />
          ))}
        </g>
      )}

      {pins.length > 0 && (
        <g>
          {pins.map(({ city, x, y }) => {
            const selected = city.id === selectedCityId;
            const labelW = city.name.length * 6.4 + 14;
            const showLabel = selected || showAllLabels;
            const labelX = clamp(x + 12, 8, MAP_WIDTH - labelW - 8);
            const labelY = clamp(y - 30, 8, MAP_HEIGHT - 28);
            return (
              <g
                key={city.id}
                role="button"
                tabIndex={0}
                aria-label={t("onboarding.city.pinAria", { city: city.name })}
                aria-pressed={selected}
                className="wm-pin cursor-pointer outline-none"
                onClick={() => onSelectCity?.(city.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectCity?.(city.id);
                  }
                }}
              >
                <title>{city.name}</title>
                <circle cx={x} cy={y} r={16} fill="transparent" />
                {selected && (
                  <circle
                    cx={x}
                    cy={y}
                    r={11}
                    fill="none"
                    stroke="var(--brand)"
                    strokeWidth={1.5}
                    strokeOpacity={0.6}
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={selected ? 5.8 : 4.6}
                  fill={selected ? "var(--brand)" : "#0b0b0e"}
                  stroke={selected ? "#0b0b0e" : "#e4e4e7"}
                  strokeWidth={selected ? 2 : 1.7}
                />
                {!selected && <circle cx={x} cy={y} r={1.5} fill="#e4e4e7" />}
                {showLabel && (
                  <g pointerEvents="none">
                    <rect
                      x={labelX}
                      y={labelY}
                      width={labelW}
                      height={21}
                      rx={4}
                      fill="#0b0b0e"
                      fillOpacity={0.94}
                      stroke={selected ? "var(--brand)" : "#303038"}
                      strokeWidth={1}
                    />
                    <text
                      x={labelX + 7}
                      y={labelY + 14.5}
                      fontSize={11.5}
                      fontWeight={selected ? 600 : 500}
                      fill="#f4f4f5"
                    >
                      {city.name}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      )}

      {regionPinPoints.length > 0 && (
        <g>
          {regionPinPoints.map((pin) => {
            const selected = pin.regionId === selectedRegionId;
            const regionName = t(`continent.${pin.regionId}` as Parameters<typeof t>[0]);
            const statusText = t(`map.regionStatus.${pin.status}` as Parameters<typeof t>[0]);
            const aria = t("map.regionPinAria", {
              region: regionName,
              status: statusText,
              latency: pin.latencyMs,
            });
            const filled = pin.status === "home" || pin.status === "owned";
            const label = `${regionName} · ${statusText}`;
            const labelW = Math.min(label.length * 5.9 + 14, 130);
            const labelX = clamp(pin.x + 11, 6, MAP_WIDTH - labelW - 6);
            const labelY = clamp(pin.y + 10, 8, MAP_HEIGHT - 28);
            const showLabel = selected || pin.red;
            return (
              <g
                key={pin.regionId}
                role="button"
                tabIndex={0}
                aria-label={aria}
                aria-pressed={selected}
                className="wm-pin cursor-pointer outline-none"
                onClick={() => onSelectRegion?.(pin.regionId as ContinentId)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectRegion?.(pin.regionId as ContinentId);
                  }
                }}
              >
                <title>{aria}</title>
                <circle cx={pin.x} cy={pin.y} r={17} fill="transparent" />
                {pin.red && (
                  <circle
                    cx={pin.x}
                    cy={pin.y}
                    r={13}
                    fill="none"
                    stroke="#f87171"
                    strokeWidth={1.3}
                    strokeDasharray="3 2.5"
                    strokeOpacity={0.9}
                  />
                )}
                {selected && (
                  <circle
                    cx={pin.x}
                    cy={pin.y}
                    r={17}
                    fill="none"
                    stroke="var(--brand)"
                    strokeWidth={1.6}
                    strokeOpacity={0.7}
                  />
                )}
                <circle
                  cx={pin.x}
                  cy={pin.y}
                  r={7}
                  fill={filled ? "var(--brand)" : "#0b0b0e"}
                  stroke={pin.red ? "#f87171" : filled ? "#0b0b0e" : "#e4e4e7"}
                  strokeWidth={filled ? 2 : 1.8}
                  strokeDasharray={pin.status === "buy" ? "3 2" : undefined}
                />
                <circle
                  cx={pin.x}
                  cy={pin.y}
                  r={2.2}
                  fill={filled ? "#0b0b0e" : pin.red ? "#f87171" : "#e4e4e7"}
                />
                {showLabel && (
                  <g pointerEvents="none">
                    <rect
                      x={labelX}
                      y={labelY}
                      width={labelW}
                      height={20}
                      rx={4}
                      fill="#0b0b0e"
                      fillOpacity={0.94}
                      stroke={selected ? "var(--brand)" : pin.red ? "#f87171" : "#303038"}
                      strokeWidth={1}
                    />
                    <text
                      x={labelX + 6}
                      y={labelY + 13.5}
                      fontSize={10.5}
                      fontWeight={selected ? 600 : 500}
                      fill={pin.red ? "#fca5a5" : "#f4f4f5"}
                    >
                      {label.slice(0, 20)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      )}

      {hq && (
        <g
          role="button"
          tabIndex={0}
          aria-label={t("map.openHqAria", { city: hq.city.name })}
          className="cursor-pointer outline-none"
          onClick={() => onOpenHq?.()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onOpenHq?.();
            }
          }}
        >
          <title>{t("map.openHqAria", { city: hq.city.name })}</title>
          <circle
            cx={hq.x}
            cy={hq.y}
            r={17}
            fill="var(--brand)"
            fillOpacity={0.14}
          />
          <circle
            cx={hq.x}
            cy={hq.y}
            r={9}
            fill="var(--brand)"
            stroke="#0b0b0e"
            strokeWidth={2}
          />
          <circle cx={hq.x} cy={hq.y} r={3} fill="#0b0b0e" />
          {(() => {
            const label = t("map.hq", { city: hq.city.name });
            const width = label.length * 6.5 + 16;
            const x = clamp(hq.x + 14, 8, MAP_WIDTH - width - 8);
            const y = clamp(hq.y - 34, 8, MAP_HEIGHT - 30);
            return (
              <g pointerEvents="none">
                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={23}
                  rx={4}
                  fill="#0b0b0e"
                  fillOpacity={0.94}
                  stroke="#303038"
                  strokeWidth={1}
                />
                <text
                  x={x + 8}
                  y={y + 15.5}
                  fontSize={11.5}
                  fontWeight={600}
                  fill="#f4f4f5"
                >
                  {label}
                </text>
              </g>
            );
          })()}
        </g>
      )}
    </svg>
  );
}
