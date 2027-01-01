import type { Frame, Replay } from '../live/kilnrunReplay';

export const palette = { bot: '#ffd16d', random: '#94e5f1', player: '#c5eca4', enemy: '#ff947b', shot: '#f6e9b9', bullet: '#f06974' };

function Enemy({ x, y, kind, radius }: { x: number; y: number; kind: number; radius: number }) {
  const r = Math.max(radius, .16);
  if (kind === 1) {
    return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} rx={.04} fill={palette.enemy} />;
  }
  if (kind === 2) {
    return <path d={`M${x} ${y - r * 1.25} L${x + r} ${y} L${x} ${y + r * 1.25} L${x - r} ${y}Z`} fill={palette.enemy} />;
  }
  return <circle cx={x} cy={y} r={r} fill={palette.enemy} />;
}

export default function KilnrunRoom({ replay, frame, color, id, label }: { replay: Replay; frame: Frame; color: string; id: string; label: string }) {
  const [x, y, hp, , invulnerable] = frame.player;
  return (
    <svg viewBox={`0 0 ${replay.width} ${replay.height}`} role="img" aria-label={`Room layout and entity positions for ${label}`}>
        <defs>
          <pattern id={`kilnrun-grid-${id}`} width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M1 0H0V1" fill="none" stroke="#35434b" strokeWidth=".035" />
          </pattern>
        </defs>
        <rect width={replay.width} height={replay.height} fill="#202e36" />
        <rect width={replay.width} height={replay.height} fill={`url(#kilnrun-grid-${id})`} />
        {replay.blocks.map(([bx, by]) => (
          <g key={`${bx},${by}`}>
            <rect x={bx + .035} y={by + .035} width=".93" height=".93" rx=".07" fill="#52646c" stroke="#82909a" strokeWidth=".045" />
            <path d={`M${bx + .12} ${by + .79}H${bx + .88}`} stroke="#394a52" strokeWidth=".08" />
          </g>
        ))}
        {frame.shots.map(([sx, sy], i) => <circle key={i} cx={sx} cy={sy} r=".09" fill={palette.shot} />)}
        {frame.bullets.map(([bx, by], i) => <circle key={i} cx={bx} cy={by} r=".105" fill={palette.bullet} stroke="#ffb0a1" strokeWidth=".025" />)}
        {frame.enemies.map(([ex, ey, kind, , r], i) => <Enemy key={i} x={ex} y={ey} kind={kind} radius={r} />)}
        <circle cx={x} cy={y} r=".26" fill={color} stroke="#15232b" strokeWidth=".065" opacity={hp > 0 ? 1 : .45} />
        {invulnerable > 0 && hp > 0 && <circle cx={x} cy={y} r=".4" fill="none" stroke={color} strokeDasharray=".16 .12" strokeWidth=".045" />}
        <circle cx={x} cy={y} r=".085" fill="#16232a" />
        <rect x=".035" y=".035" width={replay.width - .07} height={replay.height - .07} fill="none" stroke="#8899a1" strokeWidth=".07" />
      </svg>
  );
}
