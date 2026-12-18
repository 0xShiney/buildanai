import { geoNaturalEarth1, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import worldAtlas from "world-atlas/countries-110m.json";
import { COUNTRY_TO_CONTINENT, type ContinentId, type MapView } from "@/data/continents";

export const MAP_WIDTH = 960;
export const MAP_HEIGHT = 520;

interface CountryProperties {
  name: string;
}

type WorldTopology = Topology<{
  countries: GeometryCollection<CountryProperties>;
}>;

const topology = worldAtlas as unknown as WorldTopology;
const collection = feature(
  topology,
  topology.objects.countries,
) as unknown as FeatureCollection<Geometry, CountryProperties>;

export const WORLD_FEATURES: Feature<Geometry, CountryProperties>[] =
  collection.features;

const baseProjection = geoNaturalEarth1();
baseProjection.fitExtent(
  [
    [14, 14],
    [MAP_WIDTH - 14, MAP_HEIGHT - 14],
  ],
  { type: "Sphere" },
);
export const WORLD_BASE_SCALE = baseProjection.scale();

export function makeProjection(
  view: MapView,
  width = MAP_WIDTH,
  height = MAP_HEIGHT,
) {
  return geoNaturalEarth1()
    .scale(WORLD_BASE_SCALE * view.zoom)
    .translate([width / 2, height / 2])
    .center([view.lon, view.lat])
    .precision(0.35);
}

export function getCountryContinent(name: string): ContinentId | null {
  return COUNTRY_TO_CONTINENT[name] ?? null;
}

export function countryPath(
  projection: ReturnType<typeof geoNaturalEarth1>,
  country: Feature<Geometry, CountryProperties>,
): string {
  return geoPath(projection)(country) ?? "";
}
