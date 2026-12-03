/** Display name of a provider, used as the brand on review cards. Browser safe. */
export function providerLabel(providerId: string | null | undefined): string {
  if (!providerId) return "";
  if (providerId.startsWith("google")) return "Google";
  return providerId.charAt(0).toUpperCase() + providerId.slice(1).replace(/[-_]+/g, " ");
}
