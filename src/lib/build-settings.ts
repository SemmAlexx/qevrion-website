export function resolveBuildSettings(values: Record<string, string | undefined>) {
  const site = values.SITE_URL || undefined;
  const previewDrafts = values.QEVRION_PREVIEW_DRAFTS === 'true';
  if (site) {
    const origin = new URL(site);
    if (origin.protocol !== 'https:' || origin.pathname !== '/' || origin.search || origin.hash || origin.username || origin.password) {
      throw new Error('SITE_URL must be a bare HTTPS origin without credentials.');
    }
  }
  if (previewDrafts && site) throw new Error('Draft preview must not be built with a public SITE_URL.');
  return {
    site,
    previewDrafts,
    outDir: previewDrafts ? './.preview-dist' : './dist',
    cacheDir: previewDrafts ? './.preview-astro' : './.astro',
  };
}
