import type { ShapeId } from "../game/types";

export type ContinentId =
  | "africa"
  | "asia"
  | "europe"
  | "middle-east"
  | "north-america"
  | "south-america"
  | "oceania";

export interface MapView {
  lon: number;
  lat: number;
  zoom: number;
}

export const WORLD_VIEW: MapView = { lon: 10, lat: 8, zoom: 1 };

export const CONTINENT_VIEWS: Record<ContinentId, MapView> = {
  africa: { lon: 20, lat: 3, zoom: 2.3 },
  asia: { lon: 95, lat: 30, zoom: 2.2 },
  europe: { lon: 15, lat: 52, zoom: 3.3 },
  "middle-east": { lon: 48, lat: 26, zoom: 4.1 },
  "north-america": { lon: -100, lat: 42, zoom: 2.2 },
  "south-america": { lon: -60, lat: -18, zoom: 2.4 },
  oceania: { lon: 140, lat: -24, zoom: 2.7 },
};

export const CONTINENT_IDS: readonly ContinentId[] = [
  "asia",
  "north-america",
  "europe",
  "south-america",
  "africa",
  "middle-east",
  "oceania",
];

/**
 * Country names exactly as they appear in world-atlas countries-110m.
 * Antarctica and Fr. S. Antarctic Lands are intentionally not assigned.
 */
const CONTINENT_COUNTRIES: Record<ContinentId, readonly string[]> = {
  africa: [
    "Algeria",
    "Angola",
    "Benin",
    "Botswana",
    "Burkina Faso",
    "Burundi",
    "Cameroon",
    "Central African Rep.",
    "Chad",
    "Congo",
    "Dem. Rep. Congo",
    "Côte d'Ivoire",
    "Djibouti",
    "Egypt",
    "Eq. Guinea",
    "Eritrea",
    "Ethiopia",
    "Gabon",
    "Gambia",
    "Ghana",
    "Guinea",
    "Guinea-Bissau",
    "Kenya",
    "Lesotho",
    "Liberia",
    "Libya",
    "Madagascar",
    "Malawi",
    "Mali",
    "Mauritania",
    "Morocco",
    "Mozambique",
    "Namibia",
    "Niger",
    "Nigeria",
    "Rwanda",
    "S. Sudan",
    "Senegal",
    "Sierra Leone",
    "Somalia",
    "Somaliland",
    "South Africa",
    "Sudan",
    "Tanzania",
    "Togo",
    "Tunisia",
    "Uganda",
    "W. Sahara",
    "Zambia",
    "Zimbabwe",
    "eSwatini",
  ],
  asia: [
    "Afghanistan",
    "Armenia",
    "Azerbaijan",
    "Bangladesh",
    "Bhutan",
    "Brunei",
    "Cambodia",
    "China",
    "Georgia",
    "India",
    "Indonesia",
    "Japan",
    "Kazakhstan",
    "Kyrgyzstan",
    "Laos",
    "Malaysia",
    "Mongolia",
    "Myanmar",
    "Nepal",
    "North Korea",
    "Pakistan",
    "Philippines",
    "Russia",
    "South Korea",
    "Sri Lanka",
    "Taiwan",
    "Tajikistan",
    "Thailand",
    "Timor-Leste",
    "Turkey",
    "Turkmenistan",
    "Uzbekistan",
    "Vietnam",
  ],
  europe: [
    "Albania",
    "Austria",
    "Belarus",
    "Belgium",
    "Bosnia and Herz.",
    "Bulgaria",
    "Croatia",
    "Cyprus",
    "Czechia",
    "Denmark",
    "Estonia",
    "Finland",
    "France",
    "Germany",
    "Greece",
    "Hungary",
    "Iceland",
    "Ireland",
    "Italy",
    "Kosovo",
    "Latvia",
    "Lithuania",
    "Luxembourg",
    "Macedonia",
    "Moldova",
    "Montenegro",
    "Netherlands",
    "Norway",
    "Poland",
    "Portugal",
    "Romania",
    "Serbia",
    "Slovakia",
    "Slovenia",
    "Spain",
    "Sweden",
    "Switzerland",
    "Ukraine",
    "United Kingdom",
  ],
  "middle-east": [
    "Iran",
    "Iraq",
    "Israel",
    "Jordan",
    "Kuwait",
    "Lebanon",
    "Oman",
    "Palestine",
    "Qatar",
    "Saudi Arabia",
    "Syria",
    "United Arab Emirates",
    "Yemen",
  ],
  "north-america": [
    "Bahamas",
    "Belize",
    "Canada",
    "Costa Rica",
    "Cuba",
    "Dominican Rep.",
    "El Salvador",
    "Greenland",
    "Guatemala",
    "Haiti",
    "Honduras",
    "Jamaica",
    "Mexico",
    "Nicaragua",
    "Panama",
    "Puerto Rico",
    "Trinidad and Tobago",
    "United States of America",
  ],
  "south-america": [
    "Argentina",
    "Bolivia",
    "Brazil",
    "Chile",
    "Colombia",
    "Ecuador",
    "Falkland Is.",
    "Guyana",
    "Paraguay",
    "Peru",
    "Suriname",
    "Uruguay",
    "Venezuela",
  ],
  oceania: [
    "Australia",
    "Fiji",
    "New Caledonia",
    "New Zealand",
    "Papua New Guinea",
    "Solomon Is.",
    "Vanuatu",
    "N. Cyprus",
  ],
};

export const COUNTRY_TO_CONTINENT: Readonly<Record<string, ContinentId>> =
  Object.fromEntries(
    (Object.entries(CONTINENT_COUNTRIES) as [ContinentId, readonly string[]][]).flatMap(
      ([continent, countries]) => countries.map((name) => [name, continent] as const),
    ),
  );

export const BRAND_SHAPES: readonly ShapeId[] = ["square", "circle", "hexagon"];

export interface AccentColor {
  id: string;
  value: string;
}

export const ACCENT_COLORS: readonly AccentColor[] = [
  { id: "ember", value: "#FF6B35" },
  { id: "amber", value: "#F5B942" },
  { id: "lime", value: "#A3E635" },
  { id: "mint", value: "#34D399" },
  { id: "sky", value: "#38BDF8" },
  { id: "iris", value: "#A78BFA" },
];

export const DEFAULT_ACCENT = ACCENT_COLORS[0].value;

export const LOGO_ICONS: readonly string[] = [
  "cpu",
  "brain",
  "robot",
  "rocket",
  "atom",
  "circuitry",
  "hardDrives",
  "lightning",
  "graph",
  "cube",
  "planet",
  "flask",
];

export const COMPANY_PREFIXES: readonly string[] = [
  "Nusa",
  "Kernel",
  "Teduh",
  "Northstar",
  "Parallel",
  "Sunda",
  "Lumen",
  "Cobalt",
  "Ember",
  "Orbit",
  "Vektor",
  "Aruna",
  "Bumi",
  "Signal",
  "Turing",
  "Mosaic",
];

export const COMPANY_SUFFIXES: readonly string[] = [
  "Labs",
  "Mind",
  "AI",
  "Works",
  "Research",
  "Systems",
  "Intelligence",
  "Compute",
  "Studio",
  "Dynamics",
  "Collective",
  "Foundry",
];
