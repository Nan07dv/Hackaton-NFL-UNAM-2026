"""Eventos por jugador en cada jugada de pase.

plays.csv no trae el id del pasador ni del receptor, solo su nombre abreviado en la descripcion ("T.Brady",
"Aa.Rodgers"). Se busca el nombre de los jugadores que estaban en la jugada (tracking) dentro del texto y se
asigna su rol segun el contexto ("X pass ... to Y", "X sacked", "X scrambles", "intended for Y", "INTERCEPTED by Z").
Las capturas (sacks) y presiones salen de pffScoutingData, que si trae nflId.

El dataset solo tiene jugadas de pase: las unicas jugadas por tierra son los scrambles del mariscal.
"""
import re

import pandas as pd

FUMBLE_LOST = re.compile(r"(?i:fumbles).*?(?i:recovered by) ([A-Z]{2,3})-")
SUFFIXES = {"jr", "sr", "ii", "iii", "iv", "v"}
HEAD = re.compile(r"^\s*(?:\([^)]*\)\s*)*")  # "(13:33) (Shotgun) "
PENALTY_TAIL = re.compile(r"\s*(?:PENALTY|Penalty) on\b.*", re.S)  # un castigo no cambia quien hizo la jugada
ACTOR = re.compile(r"@(\d+)@ (?:pass|sacked|scrambles|to)\b")  # quien lanza, es capturado o corre
FIRST = re.compile(r"\s*@(\d+)@")
TARGET = re.compile(r"(?:\bto|intended for) @(\d+)@")
EXPLOSIVE_YARDS = 20


def name_pattern(display_name) -> re.Pattern | None:
    """Regex del nombre como aparece en la descripcion: 'Tom Brady' -> T|To|Tom + '.Brady'."""
    parts = str(display_name).replace(",", " ").split()
    while len(parts) > 1 and parts[-1].strip(".").lower() in SUFFIXES:
        parts.pop()
    if len(parts) < 2:
        return None
    first = re.sub(r"[^A-Za-z]", "", parts[0])  # "D.J." -> "DJ"
    if not first:
        return None
    # "Tom" -> T|To|Tom; "DJ" tambien se escribe "Dj"
    forms = {first[:n] for n in (3, 2, 1) if n <= len(first)} | {first[:n].capitalize() for n in (3, 2, 1) if n <= len(first)}
    prefixes = "|".join(re.escape(p) for p in sorted(forms, key=len, reverse=True))
    last = r"\s*".join(re.escape(p) for p in parts[1:])
    return re.compile(rf"(?<![A-Za-z])(?:{prefixes})\.\s?{last}(?![A-Za-z])")


def _tokenize(text: str, candidates: list[tuple[int, re.Pattern]]) -> str:
    for pid, pat in candidates:
        text = pat.sub(f"@{pid}@", text)
    return text


def _add(ev: dict, pid: int, **kw) -> None:
    d = ev.setdefault(pid, {})
    for k, v in kw.items():
        d[k] = d.get(k, 0) + v


def _play_events(r, onfield, pats, pff_rows) -> dict:
    desc = r.playDescription or ""
    if "No Play" in desc or "TWO-POINT" in desc:
        return {}
    res = r.passResult
    gained = 0 if pd.isna(r.prePenaltyPlayResult) else int(r.prePenaltyPlayResult)
    td = "TOUCHDOWN" in desc and "NULLIFIED" not in desc
    togo = r.yardsToGo
    body = PENALTY_TAIL.sub("", HEAD.sub("", desc, count=1))
    before, _, after = body.partition("INTERCEPTED by")
    off = [(p, pats[p]) for p, team in onfield if team == r.possessionTeam and pats.get(p)]
    dfn = [(p, pats[p]) for p, team in onfield if team == r.defensiveTeam and pats.get(p)]
    before, after = _tokenize(before, off), _tokenize(after, dfn)
    m = ACTOR.search(before)
    actor = int(m.group(1)) if m else None
    m = TARGET.search(before) if res in ("C", "I", "IN") else None
    target = int(m.group(1)) if m else None

    ev: dict = {}
    key: set[int] = set()
    carrier = None
    if res in ("C", "I", "IN") and actor:
        _add(ev, actor, att=1, comp=int(res == "C"), passYds=gained if res == "C" else 0, ints=int(res == "IN"))
        if res == "IN":
            key.add(actor)
    if res in ("C", "I", "IN") and target:
        _add(ev, target, tgt=1, rec=int(res == "C"), recYds=gained if res == "C" else 0)
    if res == "C" and target:
        carrier = target
    elif res == "R" and actor:
        _add(ev, actor, car=1, rushYds=gained)
        carrier = actor
    elif res == "S" and actor:
        _add(ev, actor, sacked=1)

    conv = res != "IN" and gained >= togo
    if carrier:
        if conv and not td:
            _add(ev, carrier, fd=1)
        if conv and r.down == 3:
            _add(ev, carrier, third=1)
            key.add(carrier)
        if gained >= EXPLOSIVE_YARDS:
            _add(ev, carrier, expl=1)
            key.add(carrier)
    if td and res == "C" and actor and target:
        _add(ev, actor, passTd=1)
        _add(ev, target, recTd=1)
        key.update((actor, target))
    elif td and res == "R" and actor:
        _add(ev, actor, rushTd=1)
        key.add(actor)

    if res == "IN":
        m = FIRST.match(after)
        if m:
            pick = int(m.group(1))
            _add(ev, pick, intsMade=1, defTd=int(td))
            key.add(pick)

    fum = FUMBLE_LOST.search(desc)
    if fum and fum.group(1) != r.possessionTeam:
        fumbler = target if res == "C" and target else actor
        if fumbler:
            _add(ev, fumbler, fumLost=1)
            key.add(fumbler)

    for pid, hurry, hit, sack in pff_rows:
        if sack > 0:
            _add(ev, pid, sacks=1)
            key.add(pid)
        elif hurry > 0 or hit > 0:
            _add(ev, pid, pressures=1)

    for pid in key:
        ev[pid]["key"] = 1
    return ev


def build_events(game_id: int, plays: pd.DataFrame, tracking: pd.DataFrame, players: pd.DataFrame,
                 pff: pd.DataFrame) -> list[list[dict]]:
    """Una lista de eventos por jugada (mismo orden que `plays`): [{"id": nflId, contador: n, ...}, ...]."""
    t = tracking.dropna(subset=["nflId"]).drop_duplicates(["playId", "nflId"])
    onfield = {pid: [(int(r.nflId), r.team) for r in g.itertuples()] for pid, g in t.groupby("playId")}
    names = players.set_index("nflId").displayName
    pats = {int(i): name_pattern(names.get(i)) for i in t.nflId.unique() if i in names.index}
    rows = pff[(pff.gameId == game_id) & ((pff.pff_hurry > 0) | (pff.pff_hit > 0) | (pff.pff_sack > 0))]
    by_play: dict[int, list] = {}
    for r in rows.itertuples():
        by_play.setdefault(int(r.playId), []).append((int(r.nflId), r.pff_hurry, r.pff_hit, r.pff_sack))
    out = []
    for r in plays.itertuples():
        ev = _play_events(r, onfield.get(r.playId, []), pats, by_play.get(int(r.playId), []))
        out.append([{"id": pid, **c} for pid, c in ev.items()])
    return out
