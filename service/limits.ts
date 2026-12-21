const DEFAULT_LIMIT = 200_000;
const ONE_MILLION = 1_000_000;

/**
 * Models with a 1M window whose id does not say so. Taken from the local
 * Claude provider's catalog on 2026-11-15, for when it cannot be read.
 */
const KNOWN_LIMITS: Record<string, number> = {
  'claude-opus-5-5': ONE_MILLION,
  'claude-fable-5-2': ONE_MILLION,
  'claude-fable-5-1': ONE_MILLION,
  'claude-sonnet-5-5': ONE_MILLION,
  'claude-haiku-5-5': ONE_MILLION,
  'claude-sonnet-5': ONE_MILLION,
  'claude-opus-4-8': ONE_MILLION,
  'claude-opus-4-7': ONE_MILLION,
};

const ASTRA_MODELS = new Set(['openai/gpt-6-astra', 'openai/gpt-6.2-astra', 'openai/gpt-6.3-astra']);

function fallbackLimit(model: string | null): number {
  if (!model) return DEFAULT_LIMIT;
  const id = model.toLowerCase();
  if (id.includes('1m')) return ONE_MILLION;
  const bareId = id.slice(id.lastIndexOf('/') + 1);
  return KNOWN_LIMITS[bareId] ?? DEFAULT_LIMIT;
}

const positive = (n?: number | null) => typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : undefined;

export function modelWindow(model: string | null, catalog: { catalogLimit: number | null; catalogInput?: number }, hostLimit?: number) {
  const astra = model !== null && ASTRA_MODELS.has(model.replace(/-fast$/, ''));
  const context = positive(catalog.catalogLimit);
  const limit = positive(hostLimit) ?? context ?? (astra ? 400_000 : positive(catalog.catalogInput) ?? fallbackLimit(model));
  // The public catalog can describe a larger window than the signed-in account has.
  const input = !context || context === limit ? positive(catalog.catalogInput) : undefined;
  const fallback = astra && limit === 400_000 ? 272_000 : limit;
  return { limit, input: Math.min(limit, input ?? fallback) };
}
