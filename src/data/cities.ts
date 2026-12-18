import type { ContinentId } from "./continents";

export interface City {
  id: string;
  name: string;
  continent: ContinentId;
  lat: number;
  lon: number;
  /** Power tariff in USD per kWh. */
  tariff: number;
  /** Rent in USD per game day. */
  rent: number;
  /** Average ambient temperature in Celsius. */
  ambientC: number;
  /** Multiplier on user capacity. */
  market: number;
}

export const CITIES: readonly City[] = [
  {
    id: "jakarta",
    name: "Jakarta",
    continent: "asia",
    lat: -6.2088,
    lon: 106.8456,
    tariff: 0.1,
    rent: 50,
    ambientC: 30,
    market: 1.2,
  },
  {
    id: "singapura",
    name: "Singapura",
    continent: "asia",
    lat: 1.3521,
    lon: 103.8198,
    tariff: 0.22,
    rent: 110,
    ambientC: 29,
    market: 1.2,
  },
  {
    id: "shenzhen",
    name: "Shenzhen",
    continent: "asia",
    lat: 22.5431,
    lon: 114.0579,
    tariff: 0.09,
    rent: 60,
    ambientC: 27,
    market: 1.2,
  },
  {
    id: "bangalore",
    name: "Bangalore",
    continent: "asia",
    lat: 12.9716,
    lon: 77.5946,
    tariff: 0.09,
    rent: 45,
    ambientC: 27,
    market: 1.2,
  },
  {
    id: "tokyo",
    name: "Tokyo",
    continent: "asia",
    lat: 35.6762,
    lon: 139.6503,
    tariff: 0.2,
    rent: 100,
    ambientC: 22,
    market: 1.2,
  },
  {
    id: "san-francisco",
    name: "San Francisco",
    continent: "north-america",
    lat: 37.7749,
    lon: -122.4194,
    tariff: 0.25,
    rent: 140,
    ambientC: 19,
    market: 1.4,
  },
  {
    id: "toronto",
    name: "Toronto",
    continent: "north-america",
    lat: 43.6532,
    lon: -79.3832,
    tariff: 0.1,
    rent: 90,
    ambientC: 14,
    market: 1.0,
  },
  {
    id: "sao-paulo",
    name: "São Paulo",
    continent: "south-america",
    lat: -23.5505,
    lon: -46.6333,
    tariff: 0.14,
    rent: 60,
    ambientC: 25,
    market: 1.2,
  },
  {
    id: "london",
    name: "London",
    continent: "europe",
    lat: 51.5074,
    lon: -0.1278,
    tariff: 0.28,
    rent: 130,
    ambientC: 15,
    market: 1.2,
  },
  {
    id: "paris",
    name: "Paris",
    continent: "europe",
    lat: 48.8566,
    lon: 2.3522,
    tariff: 0.14,
    rent: 110,
    ambientC: 17,
    market: 1.0,
  },
  {
    id: "dubai",
    name: "Dubai",
    continent: "middle-east",
    lat: 25.2048,
    lon: 55.2708,
    tariff: 0.08,
    rent: 90,
    ambientC: 35,
    market: 1.0,
  },
  {
    id: "nairobi",
    name: "Nairobi",
    continent: "africa",
    lat: -1.2921,
    lon: 36.8219,
    tariff: 0.15,
    rent: 35,
    ambientC: 23,
    market: 1.0,
  },
  {
    id: "sydney",
    name: "Sydney",
    continent: "oceania",
    lat: -33.8688,
    lon: 151.2093,
    tariff: 0.2,
    rent: 100,
    ambientC: 22,
    market: 1.0,
  },
];

export const DEFAULT_CITY_ID = "jakarta";

export function getCity(id: string): City {
  return CITIES.find((city) => city.id === id) ?? CITIES[0];
}

export function getCitiesByContinent(continent: ContinentId): City[] {
  return CITIES.filter((city) => city.continent === continent);
}
