"""Procesamiento del juego con patron Strategy: cada estrategia produce una parte de la respuesta."""
import re
from abc import ABC, abstractmethod
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd

from backend.player_events import FUMBLE_LOST, build_events

DATA = Path(__file__).resolve().parent.parent / "data"
GAME_ID = 2021090900


def clean(v):
    """Convierte NaN y tipos numpy a tipos JSON."""
    if isinstance(v, np.integer):
        return int(v)
    if isinstance(v, np.floating):
        return None if np.isnan(v) else float(v)
    return None if pd.isna(v) else v


class Strategy(ABC):
    key: str

    @abstractmethod
    def process(self, ctx: dict): ...


class GameInfoStrategy(Strategy):
    key = "game"

    def process(self, ctx):
        g = ctx["games"].loc[ctx["games"].gameId == ctx["gameId"]].iloc[0]
        return {k: clean(g[k]) for k in ["gameDate", "gameTimeEastern", "homeTeamAbbr", "visitorTeamAbbr", "week", "season"]}


class RosterStrategy(Strategy):
    key = "players"

    def process(self, ctx):
        t, p = ctx["tracking"], ctx["players"]
        info = t.dropna(subset=["nflId"]).groupby("nflId")[["jerseyNumber", "team"]].first()
        out = {}
        for r in p[p.nflId.isin(info.index)].itertuples():
            j = info.loc[r.nflId]
            out[str(int(r.nflId))] = {"name": r.displayName, "pos": r.officialPosition, "height": r.height,
                                      "weight": clean(r.weight), "college": clean(r.collegeName),
                                      "jersey": clean(j.jerseyNumber), "team": j.team}
        return out


def game_plays(ctx) -> pd.DataFrame:
    """Jugadas del juego que tienen tracking, en orden cronologico."""
    pl = ctx["plays"]
    return pl[(pl.gameId == ctx["gameId"]) & pl.playId.isin(ctx["tracking"].playId.unique())].sort_values("playId")


class PlaysStrategy(Strategy):
    key = "plays"
    FIELDS = ["playId", "quarter", "down", "yardsToGo", "possessionTeam", "defensiveTeam", "gameClock",
              "preSnapHomeScore", "preSnapVisitorScore", "passResult", "playResult", "offenseFormation",
              "personnelO", "personnelD", "defendersInBox", "pff_passCoverage", "pff_passCoverageType",
              "dropBackType", "absoluteYardlineNumber"]

    def process(self, ctx):
        out = []
        for _, r in game_plays(ctx).iterrows():
            d = {k: clean(r[k]) for k in self.FIELDS}
            # Quita el texto entre parentesis de la descripcion
            d["description"] = re.sub(r"\s+", " ", re.sub(r"\([^)]*\)", "", r.playDescription)).strip()
            out.append(d)
        return out


COUNTERS = ["yards", "plays", "firstDowns", "possessions", "passAtt", "comp", "sacks", "ints",
            "fumblesLost", "thirdAtt", "thirdConv", "successes", "penalties", "penaltyYards"]
SUCCESS_SHARE = {1: 0.4, 2: 0.6, 3: 1.0, 4: 1.0}  # fraccion de yardas por ganar que hace exitosa la jugada
# Castigos aceptados: "PENALTY on TB-C.Davis, Defensive Holding, 5 yards" (los declinados/compensados van en minuscula)
PENALTY = re.compile(r"PENALTY on ([A-Z]{2,3})(?:-[^,]*)?, [^,]*, (-?\d+) yards?")


class StatsStrategy(Strategy):
    """Contadores acumulados por equipo hasta cada jugada (inclusive), alineados con `plays`.

    El dataset solo trae jugadas de pase, no el partido completo.
    Las yardas siguen la convencion de la NFL: yardas netas de pase (sacks restan) sin castigos, y las jugadas
    anuladas ("No Play") no cuentan como jugada ni suman yardas. Los castigos se llevan aparte.
    Los primeros downs si incluyen los obtenidos por castigo (p. ej. interferencia de pase defensiva).
    """
    key = "stats"

    def process(self, ctx):
        g = ctx["games"].loc[ctx["games"].gameId == ctx["gameId"]].iloc[0]
        sides = {g.homeTeamAbbr: "home", g.visitorTeamAbbr: "away"}
        acc = {s: dict.fromkeys(COUNTERS, 0) for s in sides.values()}
        out, prev_team = [], None
        for r in game_plays(ctx).itertuples():
            side = sides.get(r.possessionTeam)
            if side:
                a, desc, res, togo = acc[side], r.playDescription or "", r.passResult, r.yardsToGo
                if r.possessionTeam != prev_team:
                    a["possessions"] += 1
                    prev_team = r.possessionTeam
                td = "TOUCHDOWN" in desc and "NULLIFIED" not in desc
                if r.playResult >= togo and res != "IN" and not td:
                    a["firstDowns"] += 1
                if "No Play" not in desc:
                    gained = 0 if pd.isna(r.prePenaltyPlayResult) else r.prePenaltyPlayResult
                    a["yards"] += int(gained)
                    a["plays"] += 1
                    a["passAtt"] += res in ("C", "I", "IN")
                    a["comp"] += res == "C"
                    a["sacks"] += res == "S"
                    a["ints"] += res == "IN"
                    m = FUMBLE_LOST.search(desc)
                    a["fumblesLost"] += bool(m and m.group(1) != r.possessionTeam)
                    a["successes"] += int(res != "IN" and gained >= SUCCESS_SHARE.get(int(r.down), 1.0) * togo)
                    if r.down == 3:
                        a["thirdAtt"] += 1
                        a["thirdConv"] += int(res != "IN" and r.playResult >= togo)
            for team, yds in PENALTY.findall(r.playDescription or ""):  # castigo en contra del equipo infractor
                if team in sides:
                    acc[sides[team]]["penalties"] += 1
                    acc[sides[team]]["penaltyYards"] += abs(int(yds))
            out.append({s: dict(v) for s, v in acc.items()})
        return out


class PlayerEventsStrategy(Strategy):
    """Eventos por jugador en cada jugada (alineados con `plays`); el frontend los acumula hasta la jugada actual."""
    key = "playerEvents"

    def process(self, ctx):
        return build_events(ctx["gameId"], game_plays(ctx), ctx["tracking"], ctx["players"], ctx["pff"])


class TrackingStrategy(Strategy):
    """Por jugada: ids (0 = balon), equipos, direccion, frames [[x,y,s,a,o] por jugador] y eventos."""
    key = "tracks"

    def process(self, ctx):
        t = ctx["tracking"].copy()
        t["nflId"] = t["nflId"].fillna(0).astype(int)
        out = {}
        for pid, g in t.groupby("playId"):
            ids = sorted(g.nflId.unique())
            frames = [np.round(f.set_index("nflId").reindex(ids)[["x", "y", "s", "a", "o"]].fillna(0).to_numpy(), 1).tolist()
                      for _, f in g.groupby("frameId")]
            ev = g[g.event != "None"].drop_duplicates("frameId")
            out[str(int(pid))] = {"ids": [int(i) for i in ids],
                                  "teams": g.drop_duplicates("nflId").set_index("nflId").reindex(ids).team.tolist(),
                                  "direction": g.playDirection.iloc[0], "frames": frames,
                                  "events": [[int(r.frameId) - 1, r.event] for r in ev.itertuples()]}
        return out


STRATEGIES: list[Strategy] = [GameInfoStrategy(), RosterStrategy(), PlaysStrategy(), StatsStrategy(), PlayerEventsStrategy(), TrackingStrategy()]


@lru_cache(maxsize=1)
def base_tables() -> dict:
    """CSV comunes a todos los juegos, se leen una sola vez."""
    return {"games": pd.read_csv(DATA / "games.csv"),
            "players": pd.read_csv(DATA / "players.csv"),
            "plays": pd.read_csv(DATA / "plays.csv", na_values=["NA"]),
            "pff": pd.read_csv(DATA / "pffScoutingData.csv", usecols=["gameId", "playId", "nflId", "pff_hit", "pff_hurry", "pff_sack"]).fillna(0)}


def list_games() -> list[dict]:
    g = base_tables()["games"].sort_values(["week", "gameDate", "gameTimeEastern", "gameId"])
    cols = ["gameId", "week", "gameDate", "gameTimeEastern", "homeTeamAbbr", "visitorTeamAbbr"]
    return [{k: clean(r[k]) for k in cols} for _, r in g.iterrows()]


@lru_cache(maxsize=8)
def build_game(game_id: int = GAME_ID) -> dict:
    """Procesa un juego bajo demanda; los ultimos 8 quedan en memoria."""
    ctx = {"gameId": game_id, **base_tables(),
           "tracking": pd.read_csv(DATA / "tracking" / f"tracking_{game_id}.csv")}
    return {s.key: s.process(ctx) for s in STRATEGIES}
