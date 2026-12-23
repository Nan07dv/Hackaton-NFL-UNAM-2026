// Secciones de jugadores: "¿Qué jugador está siendo el más importante?" y Player Impact.
import type { FC } from 'react'
import { answerQuestions, playerImpact, teamPlaysOf, type Ranked } from '../playerAnalysis'
import { posName } from '../positions'
import { teamName } from '../teams'
import type { ViewModel } from '../types'

type Colors = { home: string; away: string }
const card = 'rounded-xl bg-slate-800 p-4'
const label = 'text-xs uppercase text-slate-400'

const PlayerName: FC<{ vm: ViewModel; r: Ranked }> = ({ vm, r }) => {
  const pl = vm.players[r.id]
  return <><b>#{pl.jersey} {pl.name}</b> <span className="text-slate-400">({posName(pl.pos)})</span></>
}

// Respuestas por equipo. Cada pregunta solo aparece si hay datos para responderla.
export const Importance: FC<{ vm: ViewModel; colors: Colors }> = ({ vm, colors }) => {
  const { game, players, playerStats, stats, loc } = vm
  const plays = teamPlaysOf(game, stats)
  const teams = [{ side: 'home' as const, abbr: game.homeTeamAbbr }, { side: 'away' as const, abbr: game.visitorTeamAbbr }]
    .map((t) => ({ ...t, answers: answerQuestions(playerStats, players, t.abbr, plays) }))
  if (teams.every((t) => t.answers.length === 0)) return null
  return (
    <section className={card}>
      <h3 className="text-lg font-bold">{loc.p.title}</h3>
      <p className="mb-3 text-xs text-slate-400">{loc.p.subtitle}</p>
      <div className="grid grid-cols-2 gap-4">
        {teams.map(({ side, abbr, answers }) => (
          <div key={abbr} className="rounded-lg border-l-4 bg-slate-900 p-3 text-sm" style={{ borderColor: colors[side] }}>
            <div className="mb-2 font-bold" style={{ color: colors[side] }}>{teamName(abbr)}</div>
            {answers.map((a) => (
              <div key={a.id} className="mb-3 last:mb-0">
                <div className={label}>{loc.p.question[a.id]}</div>
                <div><PlayerName vm={vm} r={a.top} /></div>
                <div className="text-slate-300">{loc.p.detail[a.id](a.top.t)}</div>
                {a.others && (
                  <div className="mt-1 border-t border-slate-700 pt-1">
                    <span className="text-xs text-slate-400">{loc.p.others}: </span>
                    <PlayerName vm={vm} r={a.others} />
                    <div className="text-slate-300">{loc.p.detail[a.id](a.others.t)}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}

// Ranking de jugadores de ambos equipos segun varios criterios (no es una metrica unica)
export const PlayerImpact: FC<{ vm: ViewModel; colors: Colors }> = ({ vm, colors }) => {
  const { game, players, playerStats, stats, loc } = vm
  const plays = teamPlaysOf(game, stats)
  const rankings = playerImpact(playerStats, players, plays)
  if (!rankings.length) return null
  return (
    <section className={card}>
      <h3 className="text-lg font-bold">{loc.p.impactTitle}</h3>
      <p className="mb-3 text-xs text-slate-400">{loc.p.impactSubtitle}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
        {rankings.map((c) => (
          <div key={c.id} className="rounded-lg bg-slate-900 p-3 text-sm">
            <div className="mb-2 font-semibold">{loc.p.criterion[c.id]}</div>
            <ol className="flex flex-col gap-2">
              {c.rows.map((r, i) => (
                <li key={r.id} className="border-l-4 pl-2" style={{ borderColor: r.team === game.homeTeamAbbr ? colors.home : colors.away }}>
                  <div>{i + 1}. <PlayerName vm={vm} r={r} /></div>
                  <div className="text-xs text-slate-400">{teamName(r.team)}</div>
                  <div className="text-xs text-slate-300">{loc.p.value[c.id](r.value, r.t, plays[r.team] ?? 0)}</div>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  )
}
