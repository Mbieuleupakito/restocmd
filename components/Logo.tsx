// Le monogramme du restaurant, retracé d'après son logo (R noir, L au trait, B jaune).
const NOIR = 'M95 1210H203V235H368V92H850V1080H1222V1345H368V1270H95Z'
const BLANC = 'M425 130H792V332C742 272 652 235 550 235H425ZM422 430H545C630 430 672 490 672 585S630 740 545 740H422ZM790 828L752 868V995L790 1060ZM422 940H460V1280H1120V1140H836L820 1118H1160V1305H422ZM1105 340H1210V457H1105ZM1105 698H1210V833H1105Z'
const JAUNE = 'M850 95H1370A98 98 0 0 1 1468 193V460C1468 520 1420 565 1360 578C1420 592 1468 635 1468 695V985A95 95 0 0 1 1373 1080H850Z'

/** Monogramme seul. `noir` permet de l'éclaircir sur fond sombre. */
export function Monogramme({ className, noir = '#1A1A1A', blanc = '#fff', jaune = '#FFDF1B' }: { className?: string; noir?: string; blanc?: string; jaune?: string }) {
  return (
    <svg className={className} viewBox="85 82 1393 1273" aria-hidden="true">
      <path d={NOIR} fill={noir} /><path d={JAUNE} fill={jaune} /><path d={BLANC} fill={blanc} />
    </svg>
  )
}

/** Logo sur sa pastille blanche : lisible sur tous les fonds. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 1800 1800" aria-hidden="true">
      <rect width="1800" height="1800" rx="380" fill="#fff" />
      <g transform="translate(118 181)"><path d={NOIR} fill="#1A1A1A" /><path d={JAUNE} fill="#FFDF1B" /><path d={BLANC} fill="#fff" /></g>
    </svg>
  )
}
