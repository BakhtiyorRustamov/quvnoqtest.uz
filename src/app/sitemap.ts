import type { MetadataRoute } from 'next';
import { abs, sitemapEntries } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries().map((e) => ({ url: abs(e.path), changeFrequency: e.freq, priority: e.priority }));
}
