import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/config';
export default function robots(): MetadataRoute.Robots {
  return process.env.PUBLIC_INDEXING === '1'
    ? {
        rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/cauta', '/cereri', '/cont', '/rezervari', '/panou', '/setari', '/demo'] },
        sitemap: `${SITE_URL}/sitemap.xml`,
      }
    : { rules: { userAgent: '*', disallow: '/' } };
}
