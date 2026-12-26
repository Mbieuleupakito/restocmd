import { createClient } from '@supabase/supabase-js'

// Variables d'environnement en priorité (Vercel : NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).
// Repli sur les valeurs actuelles pour ne pas casser le déploiement tant que Vercel n'est pas corrigé.
// La clé "anon" est publique par nature : la vraie protection doit venir des politiques RLS (voir supabase/migrations).
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xacjkfquzkbyqxekazxi.supabase.co'
export const SUPABASE_CLE =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhhY2prZnF1emtieXF4ZWthenhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwODM3MDgsImV4cCI6MjEwMjY1OTcwOH0.6JWOKnDfwAuLiBvX2DUYxH9C3UzFq0VoTn76rEpP8S0'

export const supabase = createClient(SUPABASE_URL, SUPABASE_CLE, {
  realtime: { params: { eventsPerSecond: 20 } },
})
