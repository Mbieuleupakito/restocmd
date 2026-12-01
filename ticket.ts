// Ticket client format imprimante thermique 58 mm (≈ 32 caractères / 48 mm imprimables).
// Bilingue FR / EN. Imprimé dans une iframe isolée : uniquement le ticket, fond blanc.
// ⚠️ Ce ticket n'est pas un ticket de caisse certifié (le TPE / la caisse restent la référence légale).
import { RESTAURANT } from './menu'
import { sourceLabel } from './config'
import { libelleTable } from './commandes'
import type { Commande } from './types'

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const e2 = (n: number) => (Number(n) || 0).toFixed(2).replace('.', ',')

export function ticketHTML(cmd: Commande, opts: { paiement?: string; tauxTVA?: number } = {}) {
  const d = new Date(cmd.heure_creation)
  const date = d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  const total = Number(cmd.montant_total) || 0
  const taux = opts.tauxTVA ?? 10
  const ht = total / (1 + taux / 100)
  const tva = total - ht
  const table = libelleTable(cmd)

  const lignes = cmd.lignes
    .map(
      l => `<tr><td class="q">${l.quantite}</td><td class="d">${esc(l.nom_plat)}${
        l.complement_nom ? `<div class="s">+ ${esc(l.complement_nom)}</div>` : ''
      }</td><td class="m">${e2(l.sous_total)}</td></tr>`,
    )
    .join('')

  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Ticket ${cmd.id}</title><style>
  @page { size: 58mm auto; margin: 0; }
  * { margin:0; padding:0; box-sizing:border-box; }
  html,body { background:#fff; color:#000; }
  body { width:48mm; margin:0 auto; padding:3mm 0 6mm; font-family:'Courier New',Courier,monospace; font-size:11px; line-height:1.35; }
  .c { text-align:center; } .b { font-weight:bold; }
  .t { font-size:16px; font-weight:900; letter-spacing:1px; }
  .hr { border-top:1px dashed #000; margin:5px 0; }
  .hr2 { border-top:2px solid #000; margin:5px 0; }
  .row { display:flex; justify-content:space-between; gap:4px; }
  table { width:100%; border-collapse:collapse; }
  td { vertical-align:top; padding:1px 0; }
  td.q { width:6mm; font-weight:bold; } td.m { text-align:right; white-space:nowrap; padding-left:2px; }
  .s { font-size:10px; }
  .tot { font-size:15px; font-weight:900; }
  .small { font-size:9.5px; }
</style></head><body>
  <div class="c t">${esc(RESTAURANT.nom.toUpperCase())}</div>
  <div class="c small">${esc(RESTAURANT.adresse)}<br>${esc(RESTAURANT.codePostal)} ${esc(RESTAURANT.ville)}<br>Tél. ${esc(RESTAURANT.tel)}</div>
  ${RESTAURANT.siret ? `<div class="c small">SIRET ${esc(RESTAURANT.siret)}</div>` : ''}
  ${RESTAURANT.tva ? `<div class="c small">TVA ${esc(RESTAURANT.tva)}</div>` : ''}
  <div class="hr"></div>
  <div class="row"><span class="b">N° ${String(cmd.id).padStart(4, '0')}</span><span>${date} ${heure}</span></div>
  <div class="row"><span>${esc(sourceLabel(cmd.source))}</span><span>${esc(table)}</span></div>
  <div class="hr2"></div>
  <table>${lignes}</table>
  <div class="hr2"></div>
  <div class="row tot"><span>TOTAL TTC</span><span>${e2(total)} €</span></div>
  <div class="row small"><span>dont TVA ${taux}% / VAT</span><span>${e2(tva)} €</span></div>
  <div class="row small"><span>Total HT / excl. VAT</span><span>${e2(ht)} €</span></div>
  ${opts.paiement ? `<div class="row"><span>Règlement / Paid</span><span class="b">${esc(opts.paiement)}</span></div>` : ''}
  <div class="hr"></div>
  <div class="c">Merci de votre visite !<br>Thank you for your visit!</div>
  <div class="c b" style="margin-top:3px">À très bientôt au Bassamba</div>
  <div class="c small" style="margin-top:4px">Métro Simplon · Porte de Clignancourt (L4)</div>
  <div class="c small" style="margin-top:4px">Document non fiscal · Non-fiscal receipt</div>
</body></html>`
}

export function imprimerHTML(html: string) {
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
  document.body.appendChild(iframe)
  const doc = iframe.contentWindow?.document
  if (!doc) return
  doc.open(); doc.write(html); doc.close()
  const lancer = () => {
    iframe.contentWindow?.focus()
    iframe.contentWindow?.print()
    setTimeout(() => iframe.remove(), 2000)
  }
  setTimeout(lancer, 350)
}
