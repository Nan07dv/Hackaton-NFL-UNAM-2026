// Analisis de jugadores: logica pura sin texto (los textos viven en las strategies de idioma).
// Solo hay jugadas de pase: las unicas jugadas por tierra son los scrambles del mariscal.
import type { Game, GameStats, Player, PlayerEvent, PlayerTotals } from './types'

export const emptyTotals = (): PlayerTotals => ({
  att: 0, comp: 0, passYds: 0, passTd: 0, ints: 0, sacked: 0, tgt: 0, rec: 0, recYds: 0, recTd: 0, car: 0, rushYds: 0,
  rushTd: 0, fd: 0, third: 0, expl: 0, fumLost: 0, sacks: 0, intsMade: 0, defTd: 0, pressures: 0, key: 0,
})

// Suma los eventos de las jugadas 0..upTo (inclusive) por jugador
export function accumulate(events: PlayerEvent[][] | undefined, upTo: number): Record<string, PlayerTotals> {
  const out: Record<string, PlayerTotals> = {}
  if (!events) return out
  for (let i = 0; i <= Math.min(upTo, events.length - 1); i++) {
    for (const { id, ...counts } of events[i]) {
      const t = (out[String(id)] ??= emptyTotals())
      for (const k of Object.keys(counts) as (keyof PlayerTotals)[]) t[k] += counts[k] ?? 0
    }
  }
  return out
}

const r1 = (x: number) => Math.round(x * 10) / 10

// Medidas derivadas
export const yards = (t: PlayerTotals) => t.passYds + t.recYds + t.rushYds
export const opportunities = (t: PlayerTotals) => t.att + t.tgt + t.car // pases intentados + targets + acarreos
export const isPasser = (t: PlayerTotals) => t.att > 0
export const offenseTd = (t: PlayerTotals) => t.passTd + t.recTd + t.rushTd
export const allTd = (t: PlayerTotals) => offenseTd(t) + t.defTd
// Yardas generadas + 10 por cada primer down (incluye conversiones de 3er down) o touchdown
export const impact = (t: PlayerTotals) => yards(t) + 10 * (t.fd + offenseTd(t))
// Puntos de desempeno, al estilo de fantasy: 1 punto por 25 yardas de pase o 10 de recepcion/carrera, 4 por TD de pase,
// 6 por otros TD, 0.5 por recepcion, -2 por intercepcion o balon perdido, y en defensa 3 por sack, 4 por intercepcion
// y 0.5 por presion (hurry o hit)
export const performance = (t: PlayerTotals) => r1(
  0.04 * t.passYds + 4 * t.passTd - 2 * (t.ints + t.fumLost) + 0.1 * (t.rushYds + t.recYds) + 6 * (t.rushTd + t.recTd + t.defTd)
  + 0.5 * t.rec + 3 * t.sacks + 4 * t.intsMade + 0.5 * t.pressures,
)
// Yardas por oportunidad, solo con una muestra minima (8 para pasadores, 4 para los demas)
export const MIN_OPP_PASSER = 8
export const MIN_OPP_OTHER = 4
export const efficiency = (t: PlayerTotals): number | null => {
  const n = opportunities(t)
  return n >= (isPasser(t) ? MIN_OPP_PASSER : MIN_OPP_OTHER) ? yards(t) / n : null
}
// Participacion: jugadas del equipo en que el jugador recibio o corrio el balon (los pasadores participan en todas)
export const MIN_TEAM_PLAYS = 8
export const participation = (t: PlayerTotals, teamPlays: number): number | null =>
  !isPasser(t) && t.tgt + t.car > 0 && teamPlays >= MIN_TEAM_PLAYS ? ((t.tgt + t.car) / teamPlays) * 100 : null

export interface Ranked { id: string; team: string; value: number; t: PlayerTotals }
type Scorer = (t: PlayerTotals, teamPlays: number) => number | null

// Orden: valor, luego puntos de desempeno y por ultimo id (para que el orden sea siempre el mismo)
function rank(stats: Record<string, PlayerTotals>, players: Record<string, Player>, scorer: Scorer,
  teamPlays: Record<string, number>, only?: (t: PlayerTotals, team: string) => boolean): Ranked[] {
  const rows: Ranked[] = []
  for (const [id, t] of Object.entries(stats)) {
    const team = players[id]?.team
    if (!team || (only && !only(t, team))) continue
    const value = scorer(t, teamPlays[team] ?? 0)
    if (value != null && value > 0) rows.push({ id, team, value, t })
  }
  return rows.sort((a, b) => b.value - a.value || performance(b.t) - performance(a.t) || Number(a.id) - Number(b.id))
}

export type QuestionId = 'standout' | 'impact' | 'opps' | 'efficiency' | 'turning'
export type CriterionId = 'production' | 'efficiency' | 'keyPlays' | 'participation' | 'performance'

const QUESTION_SCORER: Record<QuestionId, Scorer> = {
  standout: (t) => performance(t),
  impact: (t) => impact(t),
  opps: (t) => opportunities(t),
  efficiency: (t) => efficiency(t),
  turning: (t) => t.key,
}
const CRITERION_SCORER: Record<CriterionId, Scorer> = {
  production: (t) => yards(t),
  efficiency: (t) => efficiency(t),
  keyPlays: (t) => t.key,
  participation: (t, plays) => participation(t, plays),
  performance: (t) => performance(t),
}

export interface QuestionAnswer { id: QuestionId; top: Ranked; others?: Ranked } // others: mejor de los que no son pasadores

// Respuestas de un equipo. Si el lider es el pasador, se agrega el mejor de los demas para no repetir siempre al mariscal.
// Las preguntas sin datos suficientes no aparecen.
export function answerQuestions(stats: Record<string, PlayerTotals>, players: Record<string, Player>, team: string,
  teamPlays: Record<string, number>): QuestionAnswer[] {
  const mine = (_: PlayerTotals, tm: string) => tm === team
  const out: QuestionAnswer[] = []
  for (const id of Object.keys(QUESTION_SCORER) as QuestionId[]) {
    const ranked = rank(stats, players, QUESTION_SCORER[id], teamPlays, mine)
    if (!ranked.length) continue
    const top = ranked[0]
    const others = isPasser(top.t) ? ranked.find((r) => !isPasser(r.t)) : undefined
    out.push({ id, top, others })
  }
  return out
}

export interface CriterionRanking { id: CriterionId; rows: Ranked[] }

// Player Impact: ranking de los 3 mejores de ambos equipos por cada criterio
export function playerImpact(stats: Record<string, PlayerTotals>, players: Record<string, Player>,
  teamPlays: Record<string, number>): CriterionRanking[] {
  return (Object.keys(CRITERION_SCORER) as CriterionId[])
    .map((id) => ({ id, rows: rank(stats, players, CRITERION_SCORER[id], teamPlays).slice(0, 3) }))
    .filter((c) => c.rows.length > 0)
}

// Mejor jugador del equipo hasta el momento: el de mayor puntaje de desempeno (null si nadie ha hecho nada)
export function bestPlayerId(stats: Record<string, PlayerTotals>, players: Record<string, Player>, team: string,
  teamPlays: Record<string, number>): string | null {
  const [best] = rank(stats, players, QUESTION_SCORER.standout, teamPlays, (_, tm) => tm === team)
  return best?.id ?? null
}

// Jugadas de pase de cada equipo hasta la jugada actual (para la participacion)
export const teamPlaysOf = (game: Game, stats?: GameStats): Record<string, number> =>
  stats ? { [game.homeTeamAbbr]: stats.home.plays, [game.visitorTeamAbbr]: stats.away.plays } : {}
