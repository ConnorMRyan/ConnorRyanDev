"""Turns one saved ZetaStar game into the data behind the replay page.

Needs mpyq and s2protocol: python scripts/zetastar.py <file.SC2Replay> <name>
writes src/data/<name>.json.
"""
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import mpyq
from s2protocol import versions

LOOPS = 22.4  # game steps per second at the normal competitive speed
WORKERS = {'Probe', 'SCV', 'MULE', 'Drone'}
SKIP = ('Beacon', 'Mineral', 'Vespene', 'Interceptor', 'KD8', 'ForceField', 'AdeptPhaseShift', 'DisruptorPhased', 'AutoTurret', 'Phoenix')
SIZE = {'Nexus': 5, 'CommandCenter': 5, 'OrbitalCommand': 5, 'PlanetaryFortress': 5, 'SupplyDepot': 2, 'MissileTurret': 2, 'SensorTower': 2, 'Pylon': 2, 'PhotonCannon': 2, 'ShieldBattery': 2, 'DarkShrine': 2}
BUILDINGS = {*SIZE, 'Assimilator', 'AssimilatorRich', 'Gateway', 'WarpGate', 'CyberneticsCore', 'Forge', 'TwilightCouncil',
             'RoboticsFacility', 'RoboticsBay', 'Stargate', 'FleetBeacon', 'TemplarArchive',
             'Refinery', 'RefineryRich', 'Barracks', 'Factory', 'Starport', 'EngineeringBay', 'Armory', 'Bunker', 'GhostAcademy', 'FusionCore'}
ADDONS = ('TechLab', 'Reactor')  # drawn as part of the building they belong to
# Units of distance per second. Anything else gets the most common speed.
SPEED = defaultdict(lambda: 3.15, Stalker=4.13, Archon=3.94, HighTemplar=2.82, Observer=2.63, WarpPrism=4.13, VoidRay=3.85,
                    Adept=3.5, Medivac=3.5, Marauder=3.15, Hellion=5.95, Banshee=3.85, VikingFighter=3.85, Liberator=4.72)
RANGE = defaultdict(lambda: 5, Zealot=0.5, Archon=3, Stalker=6, Immortal=6, Colossus=7, Tempest=10)
MOVE, ATTACK, BLINK = 43, 46, 220  # the replay format's numbers for these orders

archive = mpyq.MPQArchive(sys.argv[1])
protocol = versions.build(versions.latest().decode_replay_header(archive.header['user_data_header']['content'])['m_version']['m_baseBuild'])
events = list(protocol.decode_replay_tracker_events(archive.read_file('replay.tracker.events')))
seconds = lambda e: round(e['_gameloop'] / LOOPS, 1)

units, deaths, stats, others = {}, [], {}, set()
for e in events:
    kind = e['_event'].split('.')[-1]
    key = (e.get('m_unitTagIndex'), e.get('m_unitTagRecycle'))
    if kind in ('SUnitBornEvent', 'SUnitInitEvent') and e['m_controlPlayerId'] in (1, 2):
        name = e['m_unitTypeName'].decode()
        if name.startswith(SKIP) or name.endswith(ADDONS):
            continue
        units[key] = {'who': e['m_controlPlayerId'], 'name': name, 'at': seconds(e), 'x': e['m_x'], 'y': e['m_y'], 'end': None}
    elif kind == 'SUnitDiedEvent' and key in units:
        u = units[key]
        u['end'] = seconds(e)
        # Two templar that merge into an archon also "die", with nobody credited for it.
        if e['m_killerPlayerId'] is None and u['name'] in ('HighTemplar', 'DarkTemplar'):
            continue
        deaths.append([seconds(e), u['who'], e['m_x'], e['m_y'], 'building' if u['name'] in BUILDINGS else 'worker' if u['name'] in WORKERS else 'army', u['name']])
    elif kind == 'SPlayerStatsEvent':
        s = e['m_stats']
        row = stats.setdefault(seconds(e), {})
        row[e['m_playerId']] = [s['m_scoreValueMineralsUsedCurrentArmy'] + s['m_scoreValueVespeneUsedCurrentArmy'], s['m_scoreValueWorkersActiveCount']]

# Every so often the replay notes where units that took or dealt damage are standing.
by_index, seen = {}, defaultdict(list)
for e in events:
    kind = e['_event'].split('.')[-1]
    if kind in ('SUnitBornEvent', 'SUnitInitEvent'):
        by_index[e['m_unitTagIndex']] = (e['m_unitTagIndex'], e['m_unitTagRecycle'])
    elif kind == 'SUnitPositionsEvent':
        index, items = e['m_firstUnitIndex'], e['m_items']
        for i in range(0, len(items), 3):
            index += items[i]
            seen[by_index.get(index)].append((seconds(e), items[i + 1], items[i + 2]))
for e in events:
    if e['_event'].endswith('SUnitDiedEvent'):
        seen[(e['m_unitTagIndex'], e['m_unitTagRecycle'])].append((seconds(e), e['m_x'], e['m_y']))

chat = [[seconds(e), e['m_string'].decode()] for e in protocol.decode_replay_message_events(archive.read_file('replay.message.events')) if 'm_string' in e]
# The bot's orders for each unit, with where each one was aimed. The built-in AI's orders are not stored in replays.
sent = defaultdict(list)
selected, ability = [], None
for e in protocol.decode_replay_game_events(archive.read_file('replay.game.events')):
    kind = e['_event'].split('.')[-1]
    if kind == 'SSelectionDeltaEvent':
        selected = [] if 'ZeroIndices' in e['m_delta']['m_removeMask'] else selected
        selected = selected + [(tag >> 18, tag & 0x3FFFF) for tag in e['m_delta']['m_addUnitTags']]
        continue
    if kind == 'SCmdEvent':
        ability = (e['m_abil'] or {}).get('m_abilLink')
        point, unit = (e['m_data'] or {}).get('TargetPoint'), (e['m_data'] or {}).get('TargetUnit')
        target = point or (unit or {}).get('m_snapshotPoint')
    elif kind in ('SCmdUpdateTargetPointEvent', 'SCmdUpdateTargetUnitEvent'):
        unit = e['m_target'] if 'Unit' in kind else None
        target = e['m_target']['m_snapshotPoint'] if unit else e['m_target']
    else:
        continue
    if target and ability in (MOVE, ATTACK, BLINK):
        for key in selected:
            sent[key].append((seconds(e), ability, target['x'] / 4096, target['y'] / 4096, bool(unit)))

STEP = 0.5  # seconds between worked-out positions


def follow_orders(key, u):
    """Walks a unit along its orders in straight lines, then bends the path to pass through every place it was seen."""
    end = u['end'] or events[-1]['_gameloop'] / LOOPS
    fixes = [(u['at'], u['x'], u['y'])] + sorted(f for f in seen[key] if f[0] > u['at'])
    queue, path = sent[key], []
    for n, (start, x, y) in enumerate(fixes):
        until = fixes[n + 1][0] if n + 1 < len(fixes) else end
        past = [o for o in queue if o[0] <= start]
        ahead = [o for o in queue if start < o[0] <= until]
        order, leg, t = (past or [None])[-1], [], start
        while t <= until:
            while ahead and ahead[0][0] <= t:
                order = ahead.pop(0)
                if order[1] == BLINK:
                    d = math.dist((x, y), order[2:4])
                    k = min(1, 8 / d) if d else 0
                    x, y, order = x + (order[2] - x) * k, y + (order[3] - y) * k, None
            if order:
                d = math.dist((x, y), order[2:4]) - (RANGE[u['name']] if order[4] else 0)
                if d > 0:
                    k = min(d, SPEED[u['name']] * STEP) / math.dist((x, y), order[2:4])
                    x, y = x + (order[2] - x) * k, y + (order[3] - y) * k
            leg.append([t, x, y])
            t += STEP
        if n + 1 < len(fixes):
            _, fx, fy = fixes[n + 1]
            errors.append(math.dist((x, y), (fx, fy)))
            span = max(until - start, STEP)
            leg = [[t, px + (fx - x) * (t - start) / span, py + (fy - y) * (t - start) / span] for t, px, py in leg]
        path += leg
    return path


def between_sightings(key, u):
    """The built-in AI's orders aren't stored, so its units wait, then walk to where they were next seen."""
    path = [[u['at'], u['x'], u['y']]]
    for t, x, y in sorted(f for f in seen[key] if f[0] > u['at']):
        before, px, py = path[-1]
        leaves = t - math.dist((px, py), (x, y)) / SPEED[u['name']]
        if leaves > before:
            path.append([leaves, px, py])
        path.append([t, x, y])
    return path


def simplify(path, tolerance=1.0):
    """Drops the points that a straight line between their neighbours already covers."""
    if len(path) < 3:
        return path
    (t0, x0, y0), (t1, x1, y1) = path[0], path[-1]

    def off(p):
        k = (p[0] - t0) / (t1 - t0) if t1 > t0 else 0
        return math.dist((p[1], p[2]), (x0 + (x1 - x0) * k, y0 + (y1 - y0) * k))

    i = max(range(1, len(path) - 1), key=lambda i: off(path[i]))
    if off(path[i]) <= tolerance:
        return [path[0], path[-1]]
    return simplify(path[:i + 1])[:-1] + simplify(path[i:])


errors, army = [], []
for key, u in units.items():
    if u['name'] in BUILDINGS or u['name'] in WORKERS:
        continue
    path = simplify((follow_orders if u['who'] == 1 else between_sightings)(key, u))
    army.append([u['who'], u['name'], u['end'], [round(v, 1) for point in path for v in point]])
errors.sort()
print('guess before each correction, median and 90th percentile distance:', round(errors[len(errors) // 2], 1), round(errors[len(errors) * 9 // 10], 1), 'of', len(errors))
print('army types:', sorted({(a[0], a[1]) for a in army}))

data = {
    'end': round(events[-1]['_gameloop'] / LOOPS, 1),
    'buildings': [[u['at'], u['end'], u['who'], u['x'], u['y'], SIZE.get(u['name'], 3), u['name']] for u in units.values() if u['name'] in BUILDINGS],
    'army': army,
    'deaths': deaths,
    'stats': [[t, *r[1], *r[2]] for t, r in sorted(stats.items()) if len(r) == 2],
    'chat': chat,
}
out = Path(__file__).parent.parent / 'src/data' / f'{sys.argv[2]}.json'
out.write_text(json.dumps(data, separators=(',', ':')) + '\n')
print({k: len(v) if hasattr(v, '__len__') else v for k, v in data.items()}, out.stat().st_size)
