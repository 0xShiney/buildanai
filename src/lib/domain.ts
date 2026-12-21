/**
 * Derive the company email domain from its name.
 * "Saint Systems" → saint.ai, "Nusa Labs" → nusa.ai.
 * A single-letter or empty first word falls back to "<name>-ai.ai".
 */
export function getCompanyDomain(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = (words[0] ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (first.length >= 2) return `${first}.ai`;
  const slug = words
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "company"}-ai.ai`;
}
