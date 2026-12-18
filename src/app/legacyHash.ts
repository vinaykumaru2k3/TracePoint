/**
 * The site used hash routes (`/#/stack/5`) before it moved to real paths (`/stack/5`). Links shared
 * before the move still arrive with the route in the hash, so turn that into the path once, before
 * the router reads the location. A plain in-page anchor (`#step-controls`) is left alone.
 */
export function hashToPath(hash: string): string | null {
  if (!hash.startsWith("#/")) return null;
  return hash.slice(1);
}

/** Replace a legacy hash route with its path, without a reload or a new history entry. */
export function redirectLegacyHash(): void {
  if (typeof window === "undefined") return;
  const path = hashToPath(window.location.hash);
  if (path) window.history.replaceState(null, "", path);
}
