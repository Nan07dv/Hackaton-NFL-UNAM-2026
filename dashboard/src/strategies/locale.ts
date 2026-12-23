// Strategies de idioma (patron Strategy): textos y formato de unidades para cada interfaz.
import type { MetricId, Note } from '../analysis'
import { allTd, efficiency, offenseTd, opportunities, performance, yards, type CriterionId, type QuestionId } from '../playerAnalysis'
import type { PlayerTotals } from '../types'
export type Lang = 'es' | 'en'
type Key = 'week' | 'prev' | 'next' | 'play' | 'playResult' | 'passResult' | 'description' | 'yards'
  | 'direction' | 'right' | 'left' | 'offense' | 'defense' | 'box' | 'loading' | 'error' | 'games'

// Textos del analisis "quien domina"
export interface AnalysisText {
  title: string
  subtitle: string
  metric: Record<MetricId, string>
  verdict: (team: string, level: 'dominates' | 'edge', wins: number, total: number) => string
  even: (wins: number, total: number) => string
  scoreNote: (scoreTeam: string, statsTeam: string) => string
  offenseTitle: string
  offenseLine: (team: string, ypp: number, success: number) => string
  note: (n: Note) => string
  struggle: (team: string, reasons: string) => string
}

// Textos de las preguntas sobre jugadores y del ranking Player Impact
export interface PlayerText {
  title: string
  subtitle: string
  legend: string
  others: string
  question: Record<QuestionId, string>
  detail: Record<QuestionId, (t: PlayerTotals) => string>
  impactTitle: string
  impactSubtitle: string
  criterion: Record<CriterionId, string>
  value: Record<CriterionId, (v: number, t: PlayerTotals, teamPlays: number) => string>
}

const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const join = (xs: (string | false)[], sep = ' \u00b7 ') => xs.filter((x): x is string => x !== false).join(sep)

export interface LocaleStrategy {
  code: Lang
  t: Record<Key, string>
  a: AnalysisText
  p: PlayerText
  pass: Record<string, string>
  date: (d: string) => string // games.csv usa MM/DD/YYYY
  height: (h: string) => string // players.csv usa "6-1" (pies-pulgadas)
  weight: (lb: number) => string
  description: (d: string) => string // traduce playDescription
}

const parseHeight = (h: string) => {
  if (!h.includes('-')) { const tot = Number(h); return { ft: Math.floor(tot / 12), inch: tot % 12 } }
  const [ft, inch] = h.split('-').map(Number)
  return { ft, inch: inch || 0 }
}

// Diccionario de frases frecuentes en playDescription (se aplica de la frase mas larga a la mas corta)
const DESC_ES: Record<string, string> = {
  'pass incomplete': 'pase incompleto', 'pass': 'pase',
  'short right': 'corto a la derecha', 'short left': 'corto a la izquierda', 'short middle': 'corto por el centro',
  'deep right': 'profundo a la derecha', 'deep left': 'profundo a la izquierda', 'deep middle': 'profundo por el centro',
  'sacked ob at': 'capturado (sack) fuera del campo en', 'sacked at': 'capturado (sack) en',
  'pushed ob at': 'empujado fuera del campo en', 'ran ob at': 'sali\u00f3 del campo en',
  'scrambles': 'escapa', 'up the middle': 'por el centro', 'right end': 'por el extremo derecho', 'left end': 'por el extremo izquierdo',
  'right guard': 'por el guardia derecho', 'left guard': 'por el guardia izquierdo', 'right tackle': 'por el tackle derecho', 'left tackle': 'por el tackle izquierdo',
  'PENALTY on': 'CASTIGO a', 'Penalty on': 'Castigo a', 'enforced between downs': 'aplicado entre downs', 'enforced at': 'aplicado en',
  'No Play': 'Jugada anulada', 'was injured during the play': 'se lesion\u00f3 durante la jugada', 'His return is Questionable': 'Su regreso es dudoso',
  'His return is Probable': 'Su regreso es probable', 'FUMBLES': 'SUELTA EL BAL\u00d3N', 'RECOVERED by': 'RECUPERADO por', 'recovered by': 'recuperado por',
  'and recovers at': 'y recupera en', 'INTERCEPTED by': 'INTERCEPTADO por', 'intended for': 'dirigido a', 'declined': 'rechazado', 'offsetting': 'compensados',
  'Defensive Pass Interference': 'Interferencia de pase defensiva', 'Offensive Pass Interference': 'Interferencia de pase ofensiva',
  'Offensive Holding': 'Sujeci\u00f3n ofensiva', 'Defensive Holding': 'Sujeci\u00f3n defensiva', 'Roughing the Passer': 'Rudeza contra el pasador',
  'Defensive Offside': 'Fuera de lugar defensivo', 'Unnecessary Roughness': 'Rudeza innecesaria', 'Illegal Use of Hands': 'Uso ilegal de las manos',
  'Face Mask': 'Agarre de m\u00e1scara', 'Illegal Contact': 'Contacto ilegal', 'Illegal Formation': 'Formaci\u00f3n ilegal',
  'Intentional Grounding': 'Lanzamiento intencional al suelo', 'Taunting': 'Provocaci\u00f3n', 'False Start': 'Salida en falso', 'Delay of Game': 'Retraso de juego',
  'Neutral Zone Infraction': 'Invasi\u00f3n de zona neutral', 'Illegal Block Above the Waist': 'Bloqueo ilegal arriba de la cintura',
  'Encroachment': 'Invasi\u00f3n', 'Illegal Shift': 'Movimiento ilegal', 'Illegal Motion': 'Movimiento ilegal', 'Ineligible Downfield Pass': 'Jugador inelegible adelantado',
  'reported in as eligible': 'se report\u00f3 como elegible', 'and the play was REVERSED': 'y la jugada fue REVOCADA', 'and the play was Upheld': 'y la jugada se mantuvo',
  'The ruling on the field stands': 'La decisi\u00f3n en el campo se mantiene', 'The Replay Official reviewed': 'El oficial de repetici\u00f3n revis\u00f3',
  'the pass completion ruling': 'la decisi\u00f3n de pase completo', 'the pass incomplete ruling': 'la decisi\u00f3n de pase incompleto',
  'TWO-POINT CONVERSION ATTEMPT': 'INTENTO DE CONVERSI\u00d3N DE DOS PUNTOS', 'ATTEMPT FAILS': 'INTENTO FALLIDO', 'ATTEMPT SUCCEEDS': 'INTENTO EXITOSO',
  'ball out of bounds at': 'bal\u00f3n fuera del campo en', 'is complete': 'es completo', 'is incomplete': 'es incompleto', 'touched at': 'tocado en',
  'Caught at': 'Atrapado en', 'for no gain': 'sin ganancia', 'yards': 'yardas', 'yard': 'yarda', 'for': 'por', 'at': 'en', 'and': 'y', 'to': 'para',
  'kneels': 'se arrodilla', 'spiked the ball': 'clav\u00f3 el bal\u00f3n', 'Touchback': 'Touchback',
}
const escRe = (k: string) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const DESC_RE = new RegExp(`\\b(${Object.keys(DESC_ES).sort((a, b) => b.length - a.length).map(escRe).join('|')})\\b`, 'g')
const translateEs = (d: string) => d
  .replace(/\bto (?=[A-Z]{2,3} -?\d|-?\d)/g, 'hasta ') // "to TB 45" = hasta la yarda
  .replace(DESC_RE, (m) => DESC_ES[m])

const es: LocaleStrategy = {
  code: 'es',
  t: {
    week: 'Semana', prev: '\u25c0 Anterior', next: 'Siguiente \u25b6', play: 'Jugada',
    playResult: 'Resultado de la jugada', passResult: 'Resultado del pase', description: 'Descripci\u00f3n',
    yards: 'yardas', direction: 'Direcci\u00f3n', right: '\u2192 derecha', left: '\u2190 izquierda',
    offense: 'Ataque', defense: 'Defensa', box: 'caja', loading: 'Cargando\u2026', error: 'No se pudo cargar el juego', games: 'Juegos',
  },
  a: {
    title: '\u00bfQu\u00e9 equipo est\u00e1 dominando realmente?',
    subtitle: 'Acumulado hasta esta jugada. Solo cuentan jugadas de pase: los datos no incluyen jugadas por tierra, punts ni goles de campo. Las yardas son netas de pase (los sacks restan) y no incluyen castigos; los primeros downs s\u00ed incluyen los obtenidos por castigo.',
    metric: {
      yards: 'Yardas totales', firstDowns: 'Primeros downs', possessions: 'Posesiones', yardsPerPlay: 'Yardas por jugada',
      yardsPerPossession: 'Yardas por posesi\u00f3n', successRate: 'Jugadas exitosas', completion: 'Pases completos',
      sacks: 'Sacks sufridos', turnovers: 'P\u00e9rdidas de bal\u00f3n', penalties: 'Castigos en contra', thirdDown: 'Tercer down convertido',
    },
    verdict: (team, level, wins, total) => level === 'dominates'
      ? `${team} domina: lidera en ${wins} de ${total} indicadores.`
      : `${team} tiene una ligera ventaja: lidera en ${wins} de ${total} indicadores.`,
    even: (wins, total) => `Partido parejo: ambos equipos lideran ${wins} de ${total} indicadores.`,
    scoreNote: (scoreTeam, statsTeam) => `El marcador favorece a ${scoreTeam}, pero los n\u00fameros favorecen a ${statsTeam}.`,
    offenseTitle: 'Ataque de cada equipo',
    offenseLine: (team, ypp, success) => `${team} promedia ${ypp.toFixed(1)} yardas por jugada y ${success}% de jugadas exitosas.`,
    note: ({ id, v }) => ({
      explosive: `Ataque explosivo: ${v} yardas por jugada.`,
      stalled: `Le cuesta avanzar: solo ${v} yardas por jugada.`,
      consistent: `Ataque consistente: ${v}% de jugadas exitosas.`,
      inconsistent: `Poca consistencia: solo ${v}% de jugadas exitosas.`,
      accurate: `Pases precisos: ${v}% completos.`,
      inaccurate: `Baja precisi\u00f3n: solo ${v}% de pases completos.`,
      sacked: `Ha sufrido ${v} sacks.`,
      turnovers: `${v} p\u00e9rdidas de bal\u00f3n.`,
      thirdGood: `Eficaz en tercer down: ${v}% convertidos.`,
      thirdBad: `Sufre en tercer down: solo ${v}% convertidos.`,
    })[id],
    struggle: (team, reasons) => `${team} parece tener m\u00e1s dificultades: va abajo en ${reasons}.`,
  },
  p: {
    title: '\u00bfQu\u00e9 jugador est\u00e1 siendo el m\u00e1s importante?',
    subtitle: 'Acumulado hasta esta jugada. Solo hay jugadas de pase: los acarreos son scrambles del mariscal. Puntos de desempe\u00f1o: 1 por cada 25 yardas de pase o 10 de recepci\u00f3n o carrera, 4 por TD de pase, 6 por los dem\u00e1s TD, 0.5 por recepci\u00f3n, 3 por sack, 4 por intercepci\u00f3n y 0.5 por presi\u00f3n; restan 2 por intercepci\u00f3n lanzada o bal\u00f3n perdido.',
    legend: 'Dorado: mejor desempe\u00f1o del equipo hasta esta jugada.',
    others: 'Entre los dem\u00e1s jugadores',
    question: {
      standout: '\u00bfQui\u00e9n es el jugador m\u00e1s destacado del partido?',
      impact: '\u00bfQui\u00e9n est\u00e1 generando m\u00e1s impacto ofensivo?',
      opps: '\u00bfQu\u00e9 jugador est\u00e1 teniendo m\u00e1s oportunidades?',
      efficiency: '\u00bfQui\u00e9n est\u00e1 aprovechando mejor sus oportunidades?',
      turning: '\u00bfQu\u00e9 jugador ha cambiado el rumbo del partido?',
    },
    detail: {
      standout: (t) => join([
        t.att > 0 && `${t.passYds} yardas por pase (${t.comp}/${t.att})`, t.passTd > 0 && `${t.passTd} TD de pase`,
        t.rec > 0 && `${t.recYds} yardas en ${pl(t.rec, 'recepci\u00f3n', 'recepciones')}`, t.recTd > 0 && `${t.recTd} TD de recepci\u00f3n`,
        t.car > 0 && `${t.rushYds} yardas en ${pl(t.car, 'acarreo', 'acarreos')}`, t.rushTd > 0 && `${t.rushTd} TD por tierra`,
        t.sacks > 0 && pl(t.sacks, 'sack', 'sacks'), t.intsMade > 0 && pl(t.intsMade, 'intercepci\u00f3n', 'intercepciones'),
        t.pressures > 0 && pl(t.pressures, 'presi\u00f3n', 'presiones'), t.defTd > 0 && `${t.defTd} TD defensivo`,
        t.ints > 0 && pl(t.ints, 'intercepci\u00f3n lanzada', 'intercepciones lanzadas'), t.fumLost > 0 && pl(t.fumLost, 'bal\u00f3n perdido', 'balones perdidos'),
        `${performance(t).toFixed(1)} pts`,
      ]),
      impact: (t) => join([
        `${yards(t)} yardas generadas`, t.fd > 0 && pl(t.fd, 'primer down', 'primeros downs'), offenseTd(t) > 0 && `${offenseTd(t)} TD`,
      ]),
      opps: (t) => join([
        t.att > 0 && pl(t.att, 'pase intentado', 'pases intentados'), t.tgt > 0 && pl(t.tgt, 'target', 'targets'),
        t.car > 0 && pl(t.car, 'acarreo', 'acarreos'),
      ]),
      efficiency: (t) => `${(efficiency(t) ?? 0).toFixed(1)} yardas por ${t.att > 0 ? 'pase intentado' : t.tgt > 0 ? 'target' : 'acarreo'} (${yards(t)} yardas en ${opportunities(t)})`,
      turning: (t) => `${pl(t.key, 'jugada clave', 'jugadas clave')}: ${join([
        allTd(t) > 0 && `${allTd(t)} TD`, t.third > 0 && pl(t.third, 'conversi\u00f3n de 3er down', 'conversiones de 3er down'),
        t.expl > 0 && pl(t.expl, 'jugada de 20+ yardas', 'jugadas de 20+ yardas'), t.sacks > 0 && pl(t.sacks, 'sack', 'sacks'),
        t.intsMade > 0 && pl(t.intsMade, 'intercepci\u00f3n', 'intercepciones'), t.ints > 0 && pl(t.ints, 'intercepci\u00f3n lanzada', 'intercepciones lanzadas'),
        t.fumLost > 0 && pl(t.fumLost, 'bal\u00f3n perdido', 'balones perdidos'),
      ], ', ')}`,
    },
    impactTitle: 'Player Impact',
    impactSubtitle: 'Los 3 mejores de ambos equipos seg\u00fan cada criterio. La eficiencia pide al menos 8 pases (pasadores) o 4 oportunidades (los dem\u00e1s). La participaci\u00f3n no incluye a los pasadores, que intervienen en todas las jugadas.',
    criterion: {
      production: 'Mayor producci\u00f3n ofensiva', efficiency: 'Mayor eficiencia', keyPlays: 'M\u00e1s jugadas importantes',
      participation: 'Mayor participaci\u00f3n en el ataque', performance: 'Mejor desempe\u00f1o',
    },
    value: {
      production: (v, t) => join([`${v} yardas`, offenseTd(t) > 0 && `${offenseTd(t)} TD`]),
      efficiency: (v) => `${v.toFixed(1)} yardas por oportunidad`,
      keyPlays: (v) => pl(v, 'jugada clave', 'jugadas clave'),
      participation: (v, t, plays) => `${t.tgt + t.car} de ${plays} jugadas (${Math.round(v)}%)`,
      performance: (v) => `${v.toFixed(1)} pts`,
    },
  },
  pass: { C: 'Completo', I: 'Incompleto', S: 'Sack', IN: 'Intercepci\u00f3n', R: 'Scramble' },
  date: (d) => { const [m, day, y] = d.split('/'); return `${day}/${m}/${y}` },
  height: (h) => { const { ft, inch } = parseHeight(h); return `${Math.round((ft * 12 + inch) * 2.54)} cm` },
  weight: (lb) => `${Math.round(lb * 0.4536)} kg`,
  description: translateEs,
}

const en: LocaleStrategy = {
  code: 'en',
  t: {
    week: 'Week', prev: '\u25c0 Previous', next: 'Next \u25b6', play: 'Play',
    playResult: 'Play result', passResult: 'Pass result', description: 'Description',
    yards: 'yards', direction: 'Direction', right: '\u2192 right', left: '\u2190 left',
    offense: 'Offense', defense: 'Defense', box: 'box', loading: 'Loading\u2026', error: 'Could not load the game', games: 'Games',
  },
  a: {
    title: 'Which team is really dominating?',
    subtitle: 'Cumulative up to this play. Only pass plays count: the data has no rushes, punts or field goals. Yards are net passing yards (sacks subtract) and exclude penalties; first downs do include those earned by penalty.',
    metric: {
      yards: 'Total yards', firstDowns: 'First downs', possessions: 'Possessions', yardsPerPlay: 'Yards per play',
      yardsPerPossession: 'Yards per possession', successRate: 'Successful plays', completion: 'Completion %',
      sacks: 'Sacks taken', turnovers: 'Turnovers', penalties: 'Penalties against', thirdDown: 'Third-down conversions',
    },
    verdict: (team, level, wins, total) => level === 'dominates'
      ? `${team} is dominating: leads in ${wins} of ${total} indicators.`
      : `${team} has a slight edge: leads in ${wins} of ${total} indicators.`,
    even: (wins, total) => `Even game: each team leads ${wins} of ${total} indicators.`,
    scoreNote: (scoreTeam, statsTeam) => `The score favors ${scoreTeam}, but the numbers favor ${statsTeam}.`,
    offenseTitle: 'Each team\u2019s offense',
    offenseLine: (team, ypp, success) => `${team} averages ${ypp.toFixed(1)} yards per play with ${success}% successful plays.`,
    note: ({ id, v }) => ({
      explosive: `Explosive offense: ${v} yards per play.`,
      stalled: `Struggling to move the ball: only ${v} yards per play.`,
      consistent: `Consistent offense: ${v}% successful plays.`,
      inconsistent: `Inconsistent: only ${v}% successful plays.`,
      accurate: `Accurate passing: ${v}% completed.`,
      inaccurate: `Poor accuracy: only ${v}% of passes completed.`,
      sacked: `Has been sacked ${v} times.`,
      turnovers: `${v} turnovers.`,
      thirdGood: `Effective on third down: ${v}% converted.`,
      thirdBad: `Struggles on third down: only ${v}% converted.`,
    })[id],
    struggle: (team, reasons) => `${team} seems to be having more trouble: trailing in ${reasons}.`,
  },
  p: {
    title: 'Which player is being the most important?',
    subtitle: 'Cumulative up to this play. Only pass plays exist: carries are quarterback scrambles. Performance points: 1 per 25 passing yards or 10 receiving or rushing yards, 4 per passing TD, 6 per other TD, 0.5 per reception, 3 per sack, 4 per interception and 0.5 per pressure; minus 2 per interception thrown or fumble lost.',
    legend: 'Gold: the team\u2019s best performer up to this play.',
    others: 'Among the other players',
    question: {
      standout: 'Who is the standout player of the game?',
      impact: 'Who is generating the most offensive impact?',
      opps: 'Which player is getting the most opportunities?',
      efficiency: 'Who is making the best use of their opportunities?',
      turning: 'Which player has changed the course of the game?',
    },
    detail: {
      standout: (t) => join([
        t.att > 0 && `${t.passYds} passing yards (${t.comp}/${t.att})`, t.passTd > 0 && pl(t.passTd, 'passing TD', 'passing TDs'),
        t.rec > 0 && `${t.recYds} yards on ${pl(t.rec, 'reception', 'receptions')}`, t.recTd > 0 && pl(t.recTd, 'receiving TD', 'receiving TDs'),
        t.car > 0 && `${t.rushYds} yards on ${pl(t.car, 'carry', 'carries')}`, t.rushTd > 0 && pl(t.rushTd, 'rushing TD', 'rushing TDs'),
        t.sacks > 0 && pl(t.sacks, 'sack', 'sacks'), t.intsMade > 0 && pl(t.intsMade, 'interception', 'interceptions'),
        t.pressures > 0 && pl(t.pressures, 'pressure', 'pressures'), t.defTd > 0 && pl(t.defTd, 'defensive TD', 'defensive TDs'),
        t.ints > 0 && pl(t.ints, 'interception thrown', 'interceptions thrown'), t.fumLost > 0 && pl(t.fumLost, 'fumble lost', 'fumbles lost'),
        `${performance(t).toFixed(1)} pts`,
      ]),
      impact: (t) => join([
        `${yards(t)} yards generated`, t.fd > 0 && pl(t.fd, 'first down', 'first downs'), offenseTd(t) > 0 && pl(offenseTd(t), 'TD', 'TDs'),
      ]),
      opps: (t) => join([
        t.att > 0 && pl(t.att, 'pass attempt', 'pass attempts'), t.tgt > 0 && pl(t.tgt, 'target', 'targets'),
        t.car > 0 && pl(t.car, 'carry', 'carries'),
      ]),
      efficiency: (t) => `${(efficiency(t) ?? 0).toFixed(1)} yards per ${t.att > 0 ? 'pass attempt' : t.tgt > 0 ? 'target' : 'carry'} (${yards(t)} yards on ${opportunities(t)})`,
      turning: (t) => `${pl(t.key, 'key play', 'key plays')}: ${join([
        allTd(t) > 0 && pl(allTd(t), 'TD', 'TDs'), t.third > 0 && pl(t.third, 'third-down conversion', 'third-down conversions'),
        t.expl > 0 && pl(t.expl, '20+ yard play', '20+ yard plays'), t.sacks > 0 && pl(t.sacks, 'sack', 'sacks'),
        t.intsMade > 0 && pl(t.intsMade, 'interception', 'interceptions'), t.ints > 0 && pl(t.ints, 'interception thrown', 'interceptions thrown'),
        t.fumLost > 0 && pl(t.fumLost, 'fumble lost', 'fumbles lost'),
      ], ', ')}`,
    },
    impactTitle: 'Player Impact',
    impactSubtitle: 'Top 3 of both teams for each criterion. Efficiency needs at least 8 passes (passers) or 4 opportunities (everyone else). Participation excludes passers, who are involved in every play.',
    criterion: {
      production: 'Highest offensive production', efficiency: 'Highest efficiency', keyPlays: 'Most key plays',
      participation: 'Highest share of the offense', performance: 'Best performance',
    },
    value: {
      production: (v, t) => join([`${v} yards`, offenseTd(t) > 0 && pl(offenseTd(t), 'TD', 'TDs')]),
      efficiency: (v) => `${v.toFixed(1)} yards per opportunity`,
      keyPlays: (v) => pl(v, 'key play', 'key plays'),
      participation: (v, t, plays) => `${t.tgt + t.car} of ${plays} plays (${Math.round(v)}%)`,
      performance: (v) => `${v.toFixed(1)} pts`,
    },
  },
  pass: { C: 'Complete', I: 'Incomplete', S: 'Sack', IN: 'Interception', R: 'Scramble' },
  date: (d) => d,
  height: (h) => { const { ft, inch } = parseHeight(h); return `${ft}.${inch} ft` },
  weight: (lb) => `${lb} lb`,
  description: (d) => d,
}

export const localeStrategies: Record<Lang, LocaleStrategy> = { es, en }
