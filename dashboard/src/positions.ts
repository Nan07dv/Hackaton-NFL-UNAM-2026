// Nombre completo de cada posicion (en ingles en ambos idiomas)
const POSITIONS: Record<string, string> = {
  QB: 'Quarterback', RB: 'Running Back', FB: 'Fullback', WR: 'Wide Receiver', TE: 'Tight End',
  T: 'Tackle', G: 'Guard', C: 'Center', DE: 'Defensive End', DT: 'Defensive Tackle', NT: 'Nose Tackle',
  OLB: 'Outside Linebacker', ILB: 'Inside Linebacker', MLB: 'Middle Linebacker', LB: 'Linebacker',
  CB: 'Cornerback', FS: 'Free Safety', SS: 'Strong Safety', DB: 'Defensive Back',
}
export const posName = (pos?: string) => (pos && POSITIONS[pos]) ?? pos

// Orden fijo de la lista de jugadores: ataque, linea defensiva, linebackers y secundaria
const POS_ORDER = Object.keys(POSITIONS)
export const posRank = (pos?: string) => { const i = POS_ORDER.indexOf(pos ?? ''); return i < 0 ? POS_ORDER.length : i }
