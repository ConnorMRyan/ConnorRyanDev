"""Turns one saved ZetaStar game into the data behind the replay page.

Needs mpyq and s2protocol: python scripts/zetastar.py <file.SC2Replay>
"""
import json
import sys
from pathlib import Path

import mpyq
from s2protocol import versions

LOOPS = 22.4  # game steps per second at the normal competitive speed
WORKERS = {'Probe'}
SKIP = ('Beacon', 'Mineral', 'Vespene', 'Interceptor', 'KD8', 'ForceField', 'AdeptPhaseShift', 'DisruptorPhased')
SIZE = {'Nexus': 5, 'Pylon': 2, 'PhotonCannon': 2, 'ShieldBattery': 2, 'DarkShrine': 2}
BUILDINGS = {*SIZE, 'Assimilator', 'AssimilatorRich', 'Gateway', 'WarpGate', 'CyberneticsCore', 'Forge', 'TwilightCouncil',
             'RoboticsFacility', 'RoboticsBay', 'Stargate', 'FleetBeacon', 'TemplarArchive'}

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
        if name.startswith(SKIP):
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

chat = [[seconds(e), e['m_string'].decode()] for e in protocol.decode_replay_message_events(archive.read_file('replay.message.events')) if 'm_string' in e]
# The bot's orders, with where each one was aimed. The built-in AI's orders are not stored in replays.
orders = []
for e in protocol.decode_replay_game_events(archive.read_file('replay.game.events')):
    if not e['_event'].endswith('SCmdEvent') or not e.get('m_data'):
        continue
    target = e['m_data'].get('TargetPoint') or (e['m_data'].get('TargetUnit') or {}).get('m_snapshotPoint')
    if target:
        orders.append([seconds(e), round(target['x'] / 4096), round(target['y'] / 4096)])

data = {
    'end': round(events[-1]['_gameloop'] / LOOPS, 1),
    'buildings': [[u['at'], u['end'], u['who'], u['x'], u['y'], SIZE.get(u['name'], 3), u['name']] for u in units.values() if u['name'] in BUILDINGS],
    'arrivals': [[u['at'], u['who'], u['x'], u['y'], u['name']] for u in units.values() if u['name'] not in BUILDINGS and u['name'] not in WORKERS],
    'deaths': deaths,
    'stats': [[t, *r[1], *r[2]] for t, r in sorted(stats.items()) if len(r) == 2],
    'chat': chat,
    'orders': orders,
}
out = Path(__file__).parent.parent / 'src/data/zetastar.json'
out.write_text(json.dumps(data, separators=(',', ':')) + '\n')
print({k: len(v) if hasattr(v, '__len__') else v for k, v in data.items()}, out.stat().st_size)
