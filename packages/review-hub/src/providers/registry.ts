import { googleBusinessProfile } from "./google-business-profile";
import { googlePlaces } from "./google-places";
import type { ProviderRegistry, ReviewProvider } from "./types";

export const builtInProviders: ReviewProvider[] = [googleBusinessProfile, googlePlaces];

/** Built-in providers plus any custom ones. A custom provider with the same id replaces a built-in. */
export function createProviderRegistry(extra: ReviewProvider[] = []): ProviderRegistry {
  const registry = new Map<string, ReviewProvider>();
  for (const provider of [...builtInProviders, ...extra]) registry.set(provider.id, provider);
  return registry;
}
