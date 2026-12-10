import type { APIRoute } from 'astro';
import { previewDrafts } from '../lib/site';
export const GET: APIRoute = ({ site }) => new Response(
  `User-agent: *\n${site && !previewDrafts ? `Allow: /\nSitemap: ${new URL('/sitemap.xml', site).href}` : 'Disallow: /'}\n`,
  { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
);
