// Strategies de visualizacion (patron Strategy): cada seccion y cada tipo de punto define como se muestra.
import { Fragment, type FC } from 'react'
import { computeMetrics, computeVerdict, leader, offenseSummary, type Side as Side2 } from '../analysis'
import { ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts'
import { bestPlayerId, teamPlaysOf } from '../playerAnalysis'
import { posName, posRank } from '../positions'
import { teamName } from '../teams'
import { Importance, PlayerImpact } from './players'
import type { ViewModel } from '../types'

type Side = 'home' | 'away' | 'ball'
interface PointStrategy { color: string; r: number }
export const pointStrategies: Record<Side, PointStrategy> = {
  home: { color: '#2563eb', r: 5 },
  away: { color: '#dc2626', r: 5 },
  ball: { color: '#facc15', r: 3 },
}
const dot = (s: PointStrategy) => (p: { cx?: number; cy?: number }) =>
  <circle cx={p.cx} cy={p.cy} r={s.r} fill={s.color} stroke="#fff" strokeWidth={0.5} />

const teamColors = { home: pointStrategies.home.color, away: pointStrategies.away.color }
const card = 'rounded-xl bg-slate-800 p-4'
const label = 'text-xs uppercase text-slate-400'
const DASH = '\u2014'
const SEP = ' \u00b7 '

const Header: FC<{ vm: ViewModel }> = ({ vm }) => (
  <section className={card}>
    <div className="flex justify-around text-sm text-slate-400">
      <span>{vm.loc.date(vm.game.gameDate)} - {vm.game.gameTimeEastern} ET</span><span>{vm.loc.t.week} {vm.game.week}</span>
    </div>
    <div className="text-center text-3xl font-bold">Q{vm.play.quarter}{SEP}{vm.play.gameClock}</div>
    <div className="mt-2 flex justify-around text-center">
      <div><div className="text-2xl font-bold text-blue-500">{teamName(vm.game.homeTeamAbbr)}</div><div className="text-4xl font-extrabold">{vm.play.preSnapHomeScore}</div></div>
      <div><div className="text-2xl font-bold text-red-500">{teamName(vm.game.visitorTeamAbbr)}</div><div className="text-4xl font-extrabold">{vm.play.preSnapVisitorScore}</div></div>
    </div>
  </section>
)

interface Pt { x: number; y: number; jersey?: number; name?: string; pos?: string; color: string }
// Tooltip: numero del jugador con el color de su equipo (el balon no muestra nada)
const PlayerTip = ({ active, payload }: { active?: boolean; payload?: readonly { payload?: Pt }[] }) => {
  const pt = payload?.[0]?.payload
  if (!active || !pt || pt.jersey == null) return null
  return <div className="rounded px-2 py-1 text-sm font-bold text-white shadow" style={{ background: pt.color }}>#{pt.jersey} {pt.name}<div className="text-xs font-normal">{posName(pt.pos)}</div></div>
}

const Field: FC<{ vm: ViewModel }> = ({ vm }) => {
  const { track, frame, play, game, loc } = vm
  const pts: Record<Side, Pt[]> = { home: [], away: [], ball: [] }
  track.ids.forEach((_, i) => {
    const t = track.teams[i]
    const side: Side = t === 'football' ? 'ball' : t === game.homeTeamAbbr ? 'home' : 'away'
    const pl = vm.players[String(track.ids[i])]
    pts[side].push({ x: frame[i][0], y: frame[i][1], jersey: pl?.jersey, name: pl?.name, pos: pl?.pos, color: pointStrategies[side].color })
  })
  return (
    <section className={card}>
      <div className="mb-2 text-sm text-slate-400">
        {loc.t.direction}: {track.direction === 'right' ? loc.t.right : loc.t.left}
      </div>
      <div className="rounded-lg bg-green-800">
        <ResponsiveContainer width="100%" aspect={2.2}>
          <ScatterChart margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
            <XAxis type="number" dataKey="x" domain={[0, 120]} hide />
            <YAxis type="number" dataKey="y" domain={[0, 53.3]} hide />
            {[10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110].map((v) => <ReferenceLine key={v} x={v} stroke="#ffffff55" />)}
            <ReferenceLine x={play.absoluteYardlineNumber} stroke="#38bdf8" strokeWidth={2} />
            <Tooltip cursor={false} isAnimationActive={false} content={PlayerTip} />
            {(Object.keys(pts) as Side[]).map((k) => (
              <Scatter key={k} data={pts[k]} shape={dot(pointStrategies[k])} isAnimationActive={false} />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

const Results: FC<{ vm: ViewModel }> = ({ vm }) => {
  const { play: p, loc } = vm
  return (
    <section className={`${card} grid grid-cols-3 gap-4`}>
      <div><div className={label}>{loc.t.playResult}</div>{p.playResult} {loc.t.yards}</div>
      <div><div className={label}>{loc.t.passResult}</div>{(p.passResult && loc.pass[p.passResult]) ?? p.passResult ?? DASH}</div>
      <div><div className={label}>{loc.t.description}</div>{loc.description(p.description)}</div>
    </section>
  )
}

const TeamPanel: FC<{ vm: ViewModel; side: 'home' | 'away' }> = ({ vm, side }) => {
  const abbr = side === 'home' ? vm.game.homeTeamAbbr : vm.game.visitorTeamAbbr
  const { color } = pointStrategies[side]
  const { play: p, loc } = vm
  const v = (x: string | number | null) => x ?? DASH
  const scheme = p.possessionTeam === abbr
    ? `${loc.t.offense}: ${v(p.offenseFormation)}${SEP}${v(p.personnelO)}${SEP}${v(p.dropBackType)}`
    : `${loc.t.defense}: ${v(p.personnelD)}${SEP}${v(p.pff_passCoverage)} (${v(p.pff_passCoverageType)})${SEP}${loc.t.box}: ${v(p.defendersInBox)}`
  // Lista fija durante todo el partido: todos los jugadores del equipo, ordenados por posicion y numero
  const roster = Object.entries(vm.players)
    .filter(([, pl]) => pl.team === abbr)
    .sort(([ia, a], [ib, b]) => posRank(a.pos) - posRank(b.pos) || (a.jersey ?? 999) - (b.jersey ?? 999) || Number(ia) - Number(ib))
  const best = bestPlayerId(vm.playerStats, vm.players, abbr, teamPlaysOf(vm.game, vm.stats))
  return (
    <section className={card}>
      <h3 className="mb-1 text-lg font-bold" style={{ color }}>{teamName(abbr)}</h3>
      <div className="mb-1 min-h-10 text-sm text-slate-300">{scheme}</div>
      <div className="mb-2 text-xs text-yellow-400">{loc.p.legend}</div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
        {roster.map(([id, pl]) => {
          const gold = id === best
          return (
            <div key={id} className={`rounded-lg border-l-4 p-2 text-xs ${gold ? 'bg-yellow-900/40 ring-2 ring-yellow-400' : 'bg-slate-900'}`}
              style={{ borderColor: color }}>
              <b className="text-sm" style={gold ? { color: '#ffd700' } : undefined}>#{pl.jersey} {pl.name}</b><br />
              {posName(pl.pos)}<br />
              {loc.height(pl.height)}{SEP}{loc.weight(pl.weight)}<br />
              {pl.college}<br />
            </div>
          )
        })}
      </div>
    </section>
  )
}
// Analisis acumulado: quien domina, tabla de indicadores y descripcion del ataque de cada equipo
const Dominance: FC<{ vm: ViewModel }> = ({ vm }) => {
  const { stats, game, play, loc } = vm
  if (!stats) return null
  const metrics = computeMetrics(stats)
  if (!metrics.length) return null
  const verdict = computeVerdict(metrics, stats)
  const name: Record<Side2, string> = { home: teamName(game.homeTeamAbbr), away: teamName(game.visitorTeamAbbr) }
  const other = (s: Side2): Side2 => (s === 'home' ? 'away' : 'home')
  const scoreLeader: Side2 | null = play.preSnapHomeScore === play.preSnapVisitorScore ? null
    : play.preSnapHomeScore > play.preSnapVisitorScore ? 'home' : 'away'
  const lead = verdict?.leader ?? null
  const reasons = verdict && lead ? verdict.lagging.slice(0, 3)
    .map((m) => `${loc.a.metric[m.id].toLowerCase()} (${lead === 'home' ? m.awayText : m.homeText} vs ${lead === 'home' ? m.homeText : m.awayText})`).join(', ') : ''
  const sides: Side2[] = ['home', 'away']
  return (
    <section className={card}>
      <h3 className="text-lg font-bold">{loc.a.title}</h3>
      <p className="mb-3 text-xs text-slate-400">{loc.a.subtitle}</p>
      {verdict && (
        <div className="mb-3 rounded-lg bg-slate-900 p-3 text-sm">
          <div className="font-semibold">
            {lead && verdict.level !== 'even'
              ? loc.a.verdict(name[lead], verdict.level, verdict.wins[lead], verdict.total)
              : loc.a.even(verdict.wins.home, verdict.total)}
          </div>
          {lead && scoreLeader && scoreLeader !== lead && <div className="mt-1 text-amber-400">{loc.a.scoreNote(name[scoreLeader], name[lead])}</div>}
          {lead && reasons && <div className="mt-1 text-slate-300">{loc.a.struggle(name[other(lead)], reasons)}</div>}
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto_1fr] gap-x-4 gap-y-1 text-center text-sm">
        <div className="font-bold" style={{ color: pointStrategies.home.color }}>{name.home}</div><div />
        <div className="font-bold" style={{ color: pointStrategies.away.color }}>{name.away}</div>
        {metrics.map((m) => {
          const l = leader(m)
          const cls = (s: Side2) => (l === s ? 'font-bold text-white' : 'text-slate-400')
          return (
            <Fragment key={m.id}>
              <div className={cls('home')}>{m.homeText}</div>
              <div className={label}>{loc.a.metric[m.id]}</div>
              <div className={cls('away')}>{m.awayText}</div>
            </Fragment>
          )
        })}
      </div>
      {sides.some((s) => offenseSummary(stats[s])) && (
        <div className="mt-4">
          <h4 className="mb-2 font-semibold">{loc.a.offenseTitle}</h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            {sides.map((s) => {
              const o = offenseSummary(stats[s])
              if (!o) return <div key={s} />
              return (
                <div key={s} className="rounded-lg border-l-4 bg-slate-900 p-3" style={{ borderColor: pointStrategies[s].color }}>
                  <div>{loc.a.offenseLine(name[s], o.ypp, o.success)}</div>
                  <ul className="mt-1 list-disc pl-5 text-slate-300">{o.notes.map((n) => <li key={n.id}>{loc.a.note(n)}</li>)}</ul>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}

const Teams: FC<{ vm: ViewModel }> = ({ vm }) => (
  <div className="flex flex-col gap-4">
    <div className="grid grid-cols-2 gap-4"><TeamPanel vm={vm} side="home" /><TeamPanel vm={vm} side="away" /></div>
    <Importance vm={vm} colors={teamColors} />
  </div>
)
const Impact: FC<{ vm: ViewModel }> = ({ vm }) => <PlayerImpact vm={vm} colors={teamColors} />
// Para agregar o quitar una vista basta con editar estas listas.
export const headerStrategy = Header
export const sectionStrategies: { id: string; Component: FC<{ vm: ViewModel }> }[] = [
  { id: 'field', Component: Field },
  { id: 'results', Component: Results },
  { id: 'dominance', Component: Dominance },
  { id: 'teams', Component: Teams },
  { id: 'impact', Component: Impact },
]
