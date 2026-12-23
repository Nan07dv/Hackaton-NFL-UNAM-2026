import type { LocaleStrategy } from './strategies/locale'
export type Frame = [number, number, number, number, number][] // x, y, s, a, o por jugador
export interface Game { gameDate: string; gameTimeEastern: string; homeTeamAbbr: string; visitorTeamAbbr: string; week: number; season: number }
export interface Player { name: string; pos: string; height: string; weight: number; college: string | null; jersey: number; team: string }
export interface Play {
  playId: number; quarter: number; down: number; yardsToGo: number; possessionTeam: string; defensiveTeam: string
  gameClock: string; preSnapHomeScore: number; preSnapVisitorScore: number; passResult: string | null; playResult: number
  offenseFormation: string | null; personnelO: string | null; personnelD: string | null; defendersInBox: number | null
  pff_passCoverage: string | null; pff_passCoverageType: string | null; dropBackType: string | null
  absoluteYardlineNumber: number; description: string
}
export interface Track { ids: number[]; teams: string[]; direction: 'left' | 'right'; frames: Frame[]; events: [number, string][] }
// Contadores acumulados por equipo hasta una jugada (inclusive); solo cuentan jugadas de pase
export interface TeamStats {
  yards: number; plays: number; firstDowns: number; possessions: number; passAtt: number; comp: number; sacks: number
  ints: number; fumblesLost: number; thirdAtt: number; thirdConv: number; successes: number; penalties: number; penaltyYards: number
}
export interface GameStats { home: TeamStats; away: TeamStats }
// Eventos de un jugador en una jugada: solo viene lo que no es cero. key = 1 si fue una jugada clave para el jugador.
export interface PlayerTotals {
  att: number; comp: number; passYds: number; passTd: number; ints: number; sacked: number
  tgt: number; rec: number; recYds: number; recTd: number; car: number; rushYds: number; rushTd: number
  fd: number; third: number; expl: number; fumLost: number
  sacks: number; intsMade: number; defTd: number; pressures: number; key: number
}
export type PlayerEvent = { id: number } & Partial<PlayerTotals>
export interface GameData { game: Game; players: Record<string, Player>; plays: Play[]; stats?: GameStats[]; playerEvents?: PlayerEvent[][]; tracks: Record<string, Track> }
export interface ViewModel { game: Game; players: Record<string, Player>; play: Play; track: Track; frame: Frame; frameIdx: number; loc: LocaleStrategy; stats?: GameStats; playerStats: Record<string, PlayerTotals> }

export interface GameSummary { gameId: number; week: number; gameDate: string; gameTimeEastern: string; homeTeamAbbr: string; visitorTeamAbbr: string }

