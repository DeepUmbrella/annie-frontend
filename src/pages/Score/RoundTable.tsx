import { useRef, useState, type PointerEvent } from 'react';
import { PlusOutlined, TeamOutlined } from '@ant-design/icons';
import { displayScore, type Player, type Room } from './api';

type Props = {
  room: Room;
  busy: boolean;
  join: (seat: number) => void;
  give: (player: Player) => void;
  pick: () => void;
  invite: () => void;
};

type Drag = { x: number; y: number; target?: Player };

function Points({ score, large = false }: { score: number; large?: boolean }) {
  const text = displayScore(score);
  return <strong style={{ fontSize: text.length > 4 ? ((large ? 10 : 6.5) / text.length) + 'em' : undefined }}>{text}</strong>;
}

export default function RoundTable({ room, busy, join, give, pick, invite }: Props) {
  const table = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const moved = useRef(false);
  const origin = useRef({ x: 0, y: 0 });
  const me = room.players.find(p => p.seat === room.me?.seat);

  function point(e: PointerEvent<HTMLButtonElement>): Drag {
    const box = table.current!.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width * 100;
    const y = (e.clientY - box.top) / box.height * 100;
    let target: Player | undefined;
    let nearest = Infinity;
    for (const player of room.players) {
      if (player === me) continue;
      const spot = table.current!.querySelector('[data-seat="' + player.seat + '"]');
      if (!spot) continue;
      const rect = spot.getBoundingClientRect();
      const distance = Math.hypot(e.clientX - rect.left - rect.width / 2, e.clientY - rect.top - rect.height / 2);
      if (distance <= rect.width / 2 + 8 && distance < nearest) {
        target = player;
        nearest = distance;
      }
    }
    return { x, y, target };
  }

  function start(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    origin.current = { x: e.clientX, y: e.clientY };
    moved.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y) > 6) moved.current = true;
    if (moved.current) setDrag(point(e));
  }

  function end(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { target } = point(e);
    setDrag(null);
    if (target && !busy) {
      moved.current = true;
      give(target);
    }
  }

  return (
    <div className={'sc-table' + (room.size > 6 ? ' sc-large' : '')} ref={table} aria-label="圆桌座位">
      <div className="sc-felt" />
      {Array.from({ length: room.size }, (_, i) => {
        const seat = i + 1;
        if (seat === me?.seat) return null;
        // Before joining, seat 1 is at the bottom. Afterwards rotate the
        // original table to put my seat at the bottom, then move only me.
        const angle = 2 * Math.PI * (seat - (me?.seat ?? 1)) / room.size;
        const player = room.players.find(p => p.seat === seat);
        const active = drag?.target?.seat === seat;
        const label = player
          ? (me ? '给 ' + player.name + ' 记分' : seat + ' 号座位，' + player.name + ' 已入座')
          : (me ? '邀请好友加入 ' + seat + ' 号座位' : '加入 ' + seat + ' 号座位');
        return (
          <button key={seat} data-seat={seat} aria-label={label} disabled={busy || (!!player && !me)}
            style={{ left: 50 - Math.sin(angle) * 37.5 + '%', top: 50 + Math.cos(angle) * 37.5 + '%' }}
            className={'sc-seat ' + (player ? 'sc-taken' : 'sc-empty') + (active ? ' sc-hit' : '')}
            onClick={() => !me ? join(seat) : player ? give(player) : invite()}>
            {player ? (
              <>
                <small>{seat}</small>
                <span className="sc-seat-name">{player.name}</span>
                <Points score={player.score} />
              </>
            ) : (
              <><PlusOutlined /><span>{seat} 号位</span></>
            )}
          </button>
        );
      })}
      {drag && (
        <svg className="sc-trail" viewBox="0 0 100 100" aria-hidden="true">
          <path d={'M50 50 L' + drag.x + ' ' + drag.y} stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
          {!drag.target && <circle cx={drag.x} cy={drag.y} r="2" fill="currentColor" />}
        </svg>
      )}
      {me ? (
        <button data-seat={me.seat} disabled={busy} className={'sc-me' + (drag ? ' sc-dragging' : '')}
          onContextMenu={e => e.preventDefault()}
          onPointerDown={start} onPointerMove={move} onPointerUp={end}
          onPointerCancel={() => setDrag(null)} onLostPointerCapture={() => setDrag(null)}
          onClick={e => { if (!moved.current || e.detail === 0) pick(); }}>
          <span>我 · {me.seat} 号</span>
          <Points large score={me.score} />
          <span>{drag?.target ? '松手选分' : '滑动给分'}</span>
        </button>
      ) : (
        <div className="sc-center">
          <TeamOutlined />
          <strong>{room.players.length} / {room.size}</strong>
          <span>已入座</span>
        </div>
      )}
    </div>
  );
}
