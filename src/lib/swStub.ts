// Used only by the standalone (single-file) build where the PWA plugin is disabled.
export function registerSW(_options?: unknown): (reloadPage?: boolean) => Promise<void> {
  return async () => {};
}
