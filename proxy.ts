// Politique de sécurité du contenu (CSP) : seuls NOS scripts, marqués d'un jeton unique, peuvent s'exécuter.
import { NextRequest, NextResponse } from 'next/server'
import { SUPABASE_URL } from '@/lib/supabase'

const hote = new URL(SUPABASE_URL).host
const PRIVE = /^\/(equipe|accueil|cuisine|patron|historique|tables|admin|api)(\/|$)/

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const dev = process.env.NODE_ENV === 'development'
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "media-src 'self' blob: data:",
    "worker-src 'self'",
    `connect-src 'self' https://${hote} wss://${hote}${dev ? ' ws: http://localhost:*' : ''}`,
    "frame-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ')
  const entetes = new Headers(request.headers)
  entetes.set('x-nonce', nonce)
  entetes.set('Content-Security-Policy', csp)
  const reponse = NextResponse.next({ request: { headers: entetes } })
  reponse.headers.set('Content-Security-Policy', csp)
  if (PRIVE.test(request.nextUrl.pathname)) reponse.headers.set('X-Robots-Tag', 'noindex, nofollow')
  return reponse
}

export const config = { matcher: ['/((?!_next/static|_next/image|.*\\.(?:png|jpg|webp|svg|ico|js|json|txt)$).*)'] }
