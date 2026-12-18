import type { DatasetId } from "../game/types";

export interface Dataset {
  id: DatasetId;
  price: number;
  quality: number;
}

export const DATASETS: readonly Dataset[] = [
  { id: "web", price: 0, quality: 40 },
  { id: "curated", price: 2_000, quality: 65 },
  { id: "licensed", price: 8_000, quality: 90 },
];

export const DATASET_IDS: readonly DatasetId[] = [
  "web",
  "curated",
  "licensed",
];

export function getDataset(id: DatasetId): Dataset {
  return DATASETS.find((dataset) => dataset.id === id) ?? DATASETS[0];
}
