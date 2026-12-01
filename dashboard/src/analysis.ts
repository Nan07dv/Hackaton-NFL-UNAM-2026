// Analisis acumulado del partido: logica pura sin texto (los textos viven en las strategies de idioma).
import type { GameStats, TeamStats } from './types'

export type Side = 'home' | 'away'
export type MetricId = 'yards' | 'firstDowns' | 'possessions' | 'yardsPerPlay' | 'yardsPerPossession'
  | 'successRate' | 'completion' | 'sacks' | 'turnovers' | 'penalties' | 'thirdDown'

export interface Metric {
  id: MetricId
  home: number; away: number // valores ya redondeados a lo que se muestra
  homeText: string; awayText: string
  better: 'high' | 'low' | null // null = solo informativa
  inVerdict: boolean
}

// Minimo de jugadas por equipo para mostrar razones y para emitir veredicto / descripcion
const MIN_RATIO = 5
const MIN_VERDICT = 8
const MIN_THIRD = 3

const r1 = (x: number) => Math.round(x * 10) / 10
const pct = (n: number, d: number) => Math.round((100 * n) / d)
const turnovers = (s: TeamStats) => s.ints + s.fumblesLost

export function computeMetrics({ home: h, away: a }: GameStats): Metric[] {
  if (h.plays + a.plays === 0) return []
  const rows: Metric[] = []
  const num = (id: MetricId, hv: number, av: number, better: Metric['better'], inVerdict: boolean, text: (v: number) => string = String) =>
    rows.push({ id, home: hv, away: av, homeText: text(hv), awayText: text(av), better, inVerdict })
  num('yards', h.yards, a.yards, 'high', true)
  num('firstDowns', h.firstDowns, a.firstDowns, 'high', true)
  num('possessions', h.possessions, a.possessions, null, false)
  if (h.plays >= MIN_RATIO && a.plays >= MIN_RATIO) {
    num('yardsPerPlay', r1(h.yards / h.plays), r1(a.yards / a.plays), 'high', true, (v) => v.toFixed(1))
    if (h.possessions > 0 && a.possessions > 0)
      num('yardsPerPossession', r1(h.yards / h.possessions), r1(a.yards / a.possessions), 'high', true, (v) => v.toFixed(1))
    num('successRate', pct(h.successes, h.plays), pct(a.successes, a.plays), 'high', true, (v) => `${v}%`)
  }
  if (h.passAtt >= MIN_RATIO && a.passAtt >= MIN_RATIO)
    num('completion', pct(h.comp, h.passAtt), pct(a.comp, a.passAtt), 'high', false, (v) => `${v}%`)
  num('sacks', h.sacks, a.sacks, 'low', false)
  num('turnovers', turnovers(h), turnovers(a), 'low', true)
  rows.push({
    id: 'penalties', home: h.penaltyYards, away: a.penaltyYards, better: 'low', inVerdict: false,
    homeText: ` ( yd)`, awayText: ` ( yd)`,
  })
  if (h.thirdAtt >= MIN_THIRD && a.thirdAtt >= MIN_THIRD) {
    rows.push({
      id: 'thirdDown', home: pct(h.thirdConv, h.thirdAtt), away: pct(a.thirdConv, a.thirdAtt), better: 'high', inVerdict: false,
      homeText: `${h.thirdConv}/${h.thirdAtt} (${pct(h.thirdConv, h.thirdAtt)}%)`,
      awayText: `${a.thirdConv}/${a.thirdAtt} (${pct(a.thirdConv, a.thirdAtt)}%)`,
    })
  }
  return rows
}

export function leader(m: Metric): Side | null {
  if (!m.better || m.home === m.away) return null
  return (m.home > m.away) === (m.better === 'high') ? 'home' : 'away'
}

export interface Verdict {
  leader: Side | null // null = parejo
  level: 'dominates' | 'edge' | 'even'
  wins: Record<Side, number>
  total: number // metricas que cuentan para el veredicto
  lagging: Metric[] // metricas donde va abajo el equipo en desventaja, de mayor a menor distancia
}

export function computeVerdict(metrics: Metric[], { home, away }: GameStats): Verdict | null {
  if (home.plays < MIN_VERDICT || away.plays < MIN_VERDICT) return null
  const counted = metrics.filter((m) => m.inVerdict)
  const wins: Record<Side, number> = { home: 0, away: 0 }
  counted.forEach((m) => { const l = leader(m); if (l) wins[l]++ })
  const diff = wins.home - wins.away
  const ahead: Side | null = diff === 0 ? null : diff > 0 ? 'home' : 'away'
  const level = Math.abs(diff) >= 2 ? 'dominates' : Math.abs(diff) === 1 ? 'edge' : 'even'
  const behind: Side | null = ahead && (ahead === 'home' ? 'away' : 'home')
  const gap = (m: Metric) => Math.abs(m.home - m.away) / Math.max(Math.abs(m.home), Math.abs(m.away), 1)
  const lagging = behind ? counted.filter((m) => leader(m) === ahead).sort((x, y) => gap(y) - gap(x)) : []
  return { leader: level === 'even' ? null : ahead, level, wins, total: counted.length, lagging }
}

export type NoteId = 'explosive' | 'stalled' | 'consistent' | 'inconsistent' | 'accurate' | 'inaccurate'
  | 'sacked' | 'turnovers' | 'thirdGood' | 'thirdBad'
export interface Note { id: NoteId; v: number }
export interface OffenseSummary { ypp: number; success: number; notes: Note[] }

// Umbrales: cuartiles inferior y superior de los 244 equipos-partido de la base (jugadas de pase)
export function offenseSummary(s: TeamStats): OffenseSummary | null {
  if (s.plays < MIN_VERDICT) return null
  const ypp = s.yards / s.plays
  const sr = s.successes / s.plays
  const notes: Note[] = []
  if (ypp >= 8.3) notes.push({ id: 'explosive', v: r1(ypp) })
  else if (ypp <= 5.4) notes.push({ id: 'stalled', v: r1(ypp) })
  if (sr >= 0.55) notes.push({ id: 'consistent', v: pct(s.successes, s.plays) })
  else if (sr <= 0.42) notes.push({ id: 'inconsistent', v: pct(s.successes, s.plays) })
  if (s.passAtt >= MIN_VERDICT) {
    const cp = s.comp / s.passAtt
    if (cp >= 0.7) notes.push({ id: 'accurate', v: pct(s.comp, s.passAtt) })
    else if (cp <= 0.57) notes.push({ id: 'inaccurate', v: pct(s.comp, s.passAtt) })
  }
  if (s.sacks >= 3) notes.push({ id: 'sacked', v: s.sacks })
  if (turnovers(s) >= 2) notes.push({ id: 'turnovers', v: turnovers(s) })
  if (s.thirdAtt >= 4) {
    const t = s.thirdConv / s.thirdAtt
    if (t >= 0.5) notes.push({ id: 'thirdGood', v: pct(s.thirdConv, s.thirdAtt) })
    else if (t <= 0.29) notes.push({ id: 'thirdBad', v: pct(s.thirdConv, s.thirdAtt) })
  }
  return { ypp: r1(ypp), success: pct(s.successes, s.plays), notes }
}
