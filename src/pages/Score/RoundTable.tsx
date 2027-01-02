import { useRef, useState, type PointerEvent } from 'react';
import { PlusOutlined, SwapOutlined, TeamOutlined } from '@ant-design/icons';
import { displayScore, type Player, type Room } from './api';

type Props = {
  room: Room;
  busy: boolean;
  join: (seat: number) => void;
  give: (player: Player) => void;
  pick: () => void;
  empty: (seat: number) => void;
  move?: (seat: number) => void;
};

type Drag = { x: number; y: number; target?: Player };

function Points({ score, large = false }: { score: number; large?: boolean }) {
  const text = displayScore(score);
  return <strong style={{ fontSize: text.length > 4 ? ((large ? 10 : 6.5) / text.length) + 'em' : undefined }}>{text}</strong>;
}

export default function RoundTable({ room, busy, join, give, pick, empty, move }: Props) {
  const table = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const moved = useRef(false);
  const origin = useRef({ x: 0, y: 0 });
  const me = room.players.find(p => p.seat === room.me?.seat);
  const centered = move ? undefined : me;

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

  function traceDrag(e: PointerEvent<HTMLButtonElement>) {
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
        if (seat === centered?.seat) return null;
        // Both seat pickers show the original layout with seat 1 at the bottom.
        const angle = 2 * Math.PI * (seat - (centered?.seat ?? 1)) / room.size;
        const player = room.players.find(p => p.seat === seat);
        const active = drag?.target?.seat === seat;
        const own = me && seat === me.seat;
        let label: string;
        if (own) label = '我的座位，' + seat + ' 号';
        else if (!me) label = player ? seat + ' 号座位，' + player.name + ' 已入座' : '加入 ' + seat + ' 号座位';
        else if (move) label = player ? '请求与 ' + player.name + ' 换座' : '换到 ' + seat + ' 号位';
        else label = player ? '给 ' + player.name + ' 记分' : seat + ' 号空位，换座或邀请';
        function selectSeat() {
          if (!me) join(seat);
          else if (move) move(seat);
          else if (player) give(player);
          else empty(seat);
        }
        return (
          <button key={seat} data-seat={seat} aria-label={label} disabled={busy || own || (!!player && !me)}
            style={{ left: 50 - Math.sin(angle) * 37.5 + '%', top: 50 + Math.cos(angle) * 37.5 + '%' }}
            className={'sc-seat ' + (player ? 'sc-taken' : 'sc-empty') + (active || own ? ' sc-hit' : '')}
            onClick={selectSeat}>
            {player ? (
              <>
                <small>{seat}</small>
                <span className="sc-seat-name">{own ? '我' : player.name}</span>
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
      {move ? (
        <div className="sc-center sc-choose"><SwapOutlined /><b>选择新座位</b><span>当前 {me?.seat} 号</span></div>
      ) : me ? (
        <button data-seat={me.seat} disabled={busy} className={'sc-me' + (drag ? ' sc-dragging' : '')}
          onContextMenu={e => e.preventDefault()}
          onPointerDown={start} onPointerMove={traceDrag} onPointerUp={end}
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
