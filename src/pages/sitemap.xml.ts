import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { sitemapXml } from '../lib/seo';
import { previewDrafts } from '../lib/site';

export const GET: APIRoute = async ({ site }) => {
  const slugs = (await getCollection('products')).filter(entry => entry.data.publicationStatus === 'published').map(entry => entry.data.slug);
  return new Response(sitemapXml(site, slugs, previewDrafts), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
