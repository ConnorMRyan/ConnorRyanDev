import { CHARGER, HEIGHT, TURRET, WIDTH } from '../live/kilnrunGame';
import type { Frame, Room } from '../live/kilnrunReplay';

export const palette = { bot: '#ffd16d', random: '#94e5f1', player: '#c5eca4', enemy: '#ff947b', shot: '#f6e9b9', bullet: '#f06974' };

function Diamond({ x, y, rx, ry, opacity }: { x: number; y: number; rx: number; ry: number; opacity?: number }) {
  return <path d={`M${x} ${y - ry} L${x + rx} ${y} L${x} ${y + ry} L${x - rx} ${y}Z`} fill={palette.enemy} opacity={opacity} />;
}

function Enemy({ at: [x, y], kind, r, dash: [dx, dy] }: Frame['enemies'][number]) {
  if (kind === TURRET) return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} rx={.04} fill={palette.enemy} />;
  if (kind !== CHARGER) return <circle cx={x} cy={y} r={r} fill={palette.enemy} />;
  if (!dx && !dy) return <Diamond x={x} y={y} rx={r} ry={r * 1.25} />;
  // A dashing charger stretches along its path and leaves a streak, so the burst of speed reads as an attack.
  const long = r * 1.45, thin = r * .8;
  return (
    <>
      {[.85, .55, .3].map((back, i) => (
        <Diamond key={back} x={x - dx * back} y={y - dy * back} rx={dx ? long : thin} ry={dx ? thin : long} opacity={.14 + i * .12} />
      ))}
      <Diamond x={x} y={y} rx={dx ? long : thin} ry={dx ? thin : long} />
    </>
  );
}

export default function KilnrunRoom({ room, frame, color, id, label }: { room: Room; frame: Frame; color: string; id: string; label: string }) {
  const [x, y, hp, safe] = frame.player;
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`Room layout and entity positions for ${label}`}>
      <defs>
        <pattern id={`kilnrun-grid-${id}`} width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M1 0H0V1" fill="none" stroke="#35434b" strokeWidth=".035" />
        </pattern>
      </defs>
      <rect width={WIDTH} height={HEIGHT} fill="#202e36" />
      <rect width={WIDTH} height={HEIGHT} fill={`url(#kilnrun-grid-${id})`} />
      {room.blocks.map(([bx, by]) => (
        <g key={`${bx},${by}`}>
          <rect x={bx + .035} y={by + .035} width=".93" height=".93" rx=".07" fill="#52646c" stroke="#82909a" strokeWidth=".045" />
          <path d={`M${bx + .12} ${by + .79}H${bx + .88}`} stroke="#394a52" strokeWidth=".08" />
        </g>
      ))}
      {frame.shots.map(([sx, sy], i) => <circle key={i} cx={sx} cy={sy} r=".1" fill={palette.shot} />)}
      {frame.bullets.map(([bx, by], i) => <circle key={i} cx={bx} cy={by} r=".115" fill={palette.bullet} stroke="#ffb0a1" strokeWidth=".025" />)}
      {frame.enemies.map((e) => <Enemy key={e.id} {...e} />)}
      <circle cx={x} cy={y} r=".3" fill={color} stroke="#15232b" strokeWidth=".065" opacity={hp > 0 ? 1 : .45} />
      {safe > 0 && hp > 0 && <circle cx={x} cy={y} r=".44" fill="none" stroke={color} strokeDasharray=".16 .12" strokeWidth=".045" />}
      <circle cx={x} cy={y} r=".085" fill="#16232a" />
      <rect x=".035" y=".035" width={WIDTH - .07} height={HEIGHT - .07} fill="none" stroke="#8899a1" strokeWidth=".07" />
    </svg>
  );
}
