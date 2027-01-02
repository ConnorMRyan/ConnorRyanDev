import {
  BOSS_ROOM,
  CENTER_X,
  CENTER_Y,
  DOOR_POS,
  GRID_HEIGHT,
  GRID_WIDTH,
  ROOM_H,
  ROOM_MAX_X,
  ROOM_MAX_Y,
  ROOM_MIN_X,
  ROOM_MIN_Y,
  ROOM_W,
  START_ROOM,
  TREASURE_ROOM,
  type FloorFrame,
  type FloorScenario,
} from '../live/isaacFloor';

export const isaacPalette = {
  swapped: '#f0c45c',
  endToEnd: '#79c0ff',
  enemy: '#e26266',
  boss: '#d6456b',
  tear: '#8cc9ff',
  bullet: '#ff964f',
  treasure: '#f0c45c',
  doorOpen: '#48b87d',
  doorLocked: '#963b42',
};

const OY = -85;
const gy = (y: number) => y + OY;

const ROLE_COLORS: Record<number, string> = {
  [START_ROOM]: '#9ca8ba',
  2: '#6b829e',
  [BOSS_ROOM]: '#d6456b',
  [TREASURE_ROOM]: '#f0c45c',
};

export function FloorMinimap({
  scenario,
  frame,
  compact = false,
}: {
  scenario: FloorScenario;
  frame: FloorFrame;
  compact?: boolean;
}) {
  const visited = new Set(frame.visited);
  const cleared = new Set(frame.cleared);
  return (
    <svg
      className={compact ? 'isaac-minimap compact' : 'isaac-minimap'}
      viewBox={`0 0 ${GRID_WIDTH * 12} ${GRID_HEIGHT * 10}`}
      role="img"
      aria-label="Floor map showing visited, cleared, treasure and boss rooms"
    >
      <rect width={GRID_WIDTH * 12} height={GRID_HEIGHT * 10} rx="4" fill="#171312" />
      {scenario.kind.map((role, cell) => {
        if (!role) return null;
        const x = (cell % GRID_WIDTH) * 12 + 1.5;
        const y = Math.floor(cell / GRID_WIDTH) * 10 + 1.5;
        const isVis = visited.has(cell);
        const isCur = cell === frame.cell;
        return (
          <g key={cell}>
            <rect
              x={x}
              y={y}
              width="9"
              height="7"
              rx="1.2"
              fill={ROLE_COLORS[role] ?? '#6b829e'}
              opacity={isVis ? 1 : 0.34}
              stroke={isCur ? '#ffffff' : 'none'}
              strokeWidth={isCur ? 1.4 : 0}
            />
            {cleared.has(cell) && role === 2 && (
              <circle cx={x + 7.2} cy={y + 2} r="1.1" fill="#ffffff" opacity="0.7" />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function IsaacRoom({
  scenario,
  frame,
  color,
  id,
  label,
  compact = false,
}: {
  scenario: FloorScenario;
  frame: FloorFrame;
  color: string;
  id: string;
  label: string;
  compact?: boolean;
}) {
  const [px, py, hp] = frame.player;
  const rx = ROOM_MIN_X - 20;
  const ry = gy(ROOM_MIN_Y - 20);
  const rw = ROOM_MAX_X - ROOM_MIN_X + 40;
  const rh = ROOM_MAX_Y - ROOM_MIN_Y + 40;

  return (
    <div className="isaac-stage">
      <svg
        viewBox={`0 0 ${ROOM_W} ${ROOM_H}`}
        role="img"
        aria-label={`Dungeon room state for ${label}`}
      >
        <defs>
          <pattern id={`isaac-grid-${id}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={ROOM_W} height={ROOM_H} fill="#211a17" />
        <rect x={rx} y={ry} width={rw} height={rh} fill="#362c25" />
        <rect x={rx} y={ry} width={rw} height={rh} fill={`url(#isaac-grid-${id})`} />
        <rect x={rx} y={ry} width={rw} height={rh} fill="none" stroke="#645448" strokeWidth="4" />

        {frame.doors.map((status, d) => {
          if (!status) return null;
          const [dx, dy] = DOOR_POS[d];
          const open = status === 2;
          const w = d < 2 ? 16 : 38;
          const h = d < 2 ? 38 : 16;
          return (
            <rect
              key={d}
              x={dx - w / 2}
              y={gy(dy) - h / 2}
              width={w}
              height={h}
              rx="2"
              fill={open ? isaacPalette.doorOpen : isaacPalette.doorLocked}
              stroke={open ? '#9be7be' : '#d97880'}
              strokeWidth="2"
            />
          );
        })}

        {frame.rocks.map(([bx, by, kind], i) => (
          <rect
            key={i}
            x={bx - 18}
            y={gy(by) - 18}
            width="36"
            height="36"
            rx="4"
            fill={kind === 1 ? '#6e645b' : '#161720'}
            stroke={kind === 1 ? '#94897e' : '#31364a'}
            strokeWidth="2"
          />
        ))}

        {frame.treasureVisible && (
          <g>
            <circle cx={CENTER_X} cy={gy(CENTER_Y)} r="22" fill="rgba(240,196,92,0.22)" />
            <path
              d={`M${CENTER_X} ${gy(CENTER_Y) - 12} L${CENTER_X + 12} ${gy(CENTER_Y)} L${CENTER_X} ${gy(CENTER_Y) + 12} L${CENTER_X - 12} ${gy(CENTER_Y)}Z`}
              fill={isaacPalette.treasure}
            />
          </g>
        )}

        {frame.tears.map(([tx, ty, dy], i) => {
          const lift = Math.max(0, (-5 - dy) * 0.4);
          return (
            <g key={i}>
              <ellipse cx={tx} cy={gy(ty) + 4} rx="5.5" ry="2.6" fill="rgba(0,0,0,0.3)" />
              <circle cx={tx} cy={gy(ty) - lift} r="6.5" fill={isaacPalette.tear} />
            </g>
          );
        })}

        {frame.bullets.map(([bx, by], i) => (
          <circle
            key={i}
            cx={bx}
            cy={gy(by)}
            r="5"
            fill={isaacPalette.bullet}
            stroke="#ffd480"
            strokeWidth="1.2"
          />
        ))}

        {frame.enemies.map(([ex, ey, typ, ehp, emhp, rad], i) => {
          const isBoss = typ === 57;
          const r = isBoss ? rad + 4 : rad;
          const bw = isBoss ? 40 : 24;
          const ratio = Math.max(0, Math.min(1, emhp > 0 ? ehp / emhp : 0));
          return (
            <g key={i}>
              <circle
                cx={ex}
                cy={gy(ey)}
                r={r}
                fill={isBoss ? isaacPalette.boss : isaacPalette.enemy}
                stroke={isBoss ? '#f0c45c' : '#f3a1a3'}
                strokeWidth={isBoss ? 3 : 1.5}
              />
              <rect x={ex - bw / 2} y={gy(ey) - r - 10} width={bw} height="4" fill="rgba(0,0,0,0.65)" />
              <rect x={ex - bw / 2} y={gy(ey) - r - 10} width={bw * ratio} height="4" fill={isBoss ? '#f0c45c' : '#48b87d'} />
            </g>
          );
        })}

        <circle
          cx={px}
          cy={gy(py)}
          r="10.5"
          fill={color}
          stroke="#181210"
          strokeWidth="2.5"
          opacity={hp <= 0 ? 0.4 : frame.hit ? 0.55 : 1}
        />
        {frame.hit && hp > 0 && (
          <circle cx={px} cy={gy(py)} r="15" fill="none" stroke={color} strokeDasharray="5 4" strokeWidth="2" />
        )}
      </svg>
      <FloorMinimap scenario={scenario} frame={frame} compact={compact} />
    </div>
  );
}
