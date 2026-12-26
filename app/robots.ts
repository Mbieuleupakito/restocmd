import type { MetadataRoute } from 'next'

// Google peut référencer le site public. Les robots qui aspirent les pages pour entraîner des IA sont refusés.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'CCBot', 'Google-Extended', 'Applebot-Extended', 'Bytespider', 'Meta-ExternalAgent', 'Amazonbot', 'cohere-ai', 'Diffbot', 'ImagesiftBot', 'Omgilibot'], disallow: '/' },
      { userAgent: '*', allow: '/', disallow: ['/api/'] },
    ],
  }
}
