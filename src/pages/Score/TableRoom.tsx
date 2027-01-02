import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCode } from 'antd';
import { ArrowLeftOutlined, ArrowRightOutlined, CheckCircleFilled, CopyOutlined, EditOutlined,
  QrcodeOutlined, RightOutlined, TeamOutlined } from '@ant-design/icons';
import { codePattern, displayCode, displayScore, requestRoom, RoomError, roomPath, saved, save,
  type Room, type Player } from './api';
import RoundTable from './RoundTable';
import Sheet from './Sheet';

function Invite({ close, code }: { close: () => void; code: string }) {
  const [message, setMessage] = useState('');
  const url = location.origin + roomPath(code);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage('邀请链接已复制');
    } catch {
      setMessage('长按复制房间号，或请朋友扫码加入');
    }
  }
  return (
    <Sheet title="邀请入座" close={close}>
      <p className="sc-muted">让朋友扫码，或在「加入房间」里输入房间号</p>
      <div className="sc-qr">
        <QRCode value={url} color="#0b1d18" bgColor="#ffffff" bordered={false} size={218} marginSize={4} />
      </div>
      <p className="sc-room-number">{displayCode(code)}</p>
      <button className="sc-action sc-secondary" onClick={copy}><CopyOutlined /> 复制邀请链接</button>
      {message && <p className="sc-tip" role="status">{message}</p>}
    </Sheet>
  );
}

function History({ room, all = false }: { room: Room; all?: boolean }) {
  const name = (seat: number) => seat === room.me?.seat ? '我' : room.players.find(p => p.seat === seat)?.name;
  return (
    <ol className="sc-records">
      {room.history.slice(0, all ? 30 : 3).map(({ time, from, to, points }, i) => (
        <li key={room.revision - i}>
          <time>{new Date(time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}</time>
          <span>{name(from)}</span><ArrowRightOutlined /><span>{name(to)}</span>
          <b>{points} 分</b>
        </li>
      ))}
    </ol>
  );
}

type Payment = { to: Player; ticket: string };

function Amount({ payment, confirm, close, busy, error }: {
  payment: Payment; confirm: (points: number) => void; close: () => void; busy: boolean; error: string;
}) {
  const [amount, setAmount] = useState('');
  const points = Number(amount);
  const valid = /^[1-9]\d{0,4}$/.test(amount);
  return (
    <Sheet title={'给 ' + payment.to.name + ' 记分'} close={close} busy={busy}>
      <p className="sc-muted">{payment.to.seat} 号座位 · 确认后从你的积分中扣除</p>
      <form onSubmit={e => { e.preventDefault(); if (valid && !busy) confirm(points); }}>
        <div className="sc-amount">
          <input aria-label="分数" placeholder="输入分数" className="sc-field" inputMode="numeric"
            autoComplete="off" disabled={busy} value={amount} onChange={e => setAmount(e.target.value.trim())} />
          <span>分</span>
        </div>
        <div className="sc-presets">
          {[1, 5, 10, 20, 50, 100].map(value => (
            <button key={value} type="button" disabled={busy} aria-pressed={amount === String(value)}
              onClick={() => setAmount(String(value))}>{value}</button>
          ))}
        </div>
        {amount && !valid && <p role="alert" className="sc-error">请输入 1 到 99999 的整数</p>}
        {error && <p role="alert" className="sc-error">{error}</p>}
        <button className="sc-action sc-primary" disabled={!valid || busy} type="submit">
          {busy ? '正在给分…' : '确认给分' + (valid ? ' · ' + points + ' 分' : '')}
        </button>
      </form>
    </Sheet>
  );
}

export default function TableRoom({ code }: { code: string }) {
  const [room, setRoom] = useState<Room>();
  const [name, setName] = useState(() => saved('name'));
  const [unavailable, setUnavailable] = useState(!codePattern.test(code));
  const [network, setNetwork] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<'invite' | 'history' | 'pick' | 'rename' | { seat: number; ticket: string } | null>(null);
  const [notice, setNotice] = useState('');
  const close = () => { setPanel(null); setError(''); };

  function sync(next: Room) {
    setRoom(previous => previous && previous.revision >= next.revision ? previous : next);
    setNetwork('');
  }

  useEffect(() => {
    if (unavailable) return;
    let timer: number;
    let pending = false;
    let first = true;
    const controller = new AbortController();
    async function poll() {
      if (pending || document.hidden) return;
      clearTimeout(timer);
      pending = true;
      try {
        const next = await requestRoom('/' + code, undefined, controller.signal);
        if (controller.signal.aborted) return;
        if (first) save('recent', code);
        first = false;
        sync(next);
      } catch (e) {
        if (controller.signal.aborted) return;
        if ((e as RoomError).expired) {
          if (saved('recent') === code) save('recent', '');
          setUnavailable(true);
          return;
        }
        setNetwork((e as Error).message);
      } finally {
        pending = false;
      }
      timer = window.setTimeout(poll, 1500);
    }
    void poll();
    document.addEventListener('visibilitychange', poll);
    window.addEventListener('online', poll);
    return () => {
      clearTimeout(timer);
      controller.abort();
      document.removeEventListener('visibilitychange', poll);
      window.removeEventListener('online', poll);
    };
  }, [code, unavailable]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2400);
    return () => clearTimeout(timer);
  }, [notice]);

  const back = <Link to="/score" replace className="sc-icon" aria-label="返回计分首页"><ArrowLeftOutlined /></Link>;
  if (!room || unavailable) return (
    <div className="sc-shell">
      <header className="sc-top sc-row">{back}圆桌计分<span /></header>
      <div className="sc-loading">
        <h1>{unavailable ? '房间不存在或已过期' : network ? '连接中断，正在重试…' : '正在进入房间…'}</h1>
        <Link className="sc-text" to="/score" replace>返回计分首页</Link>
      </div>
    </div>
  );

  const me = room.players.find(p => p.seat === room.me?.seat);
  const others = room.players.filter(p => p !== me);
  const full = room.players.length === room.size;
  // Keep the selected seat fixed, but show the latest nickname while the sheet is open.
  const target = typeof panel === 'object' ? panel : null;
  const recipient = target && others.find(p => p.seat === target.seat);
  const payment = target && recipient ? { to: recipient, ticket: target.ticket } : null;
  const canRename = !!name.trim() && name.trim() !== me?.name && !busy;
  const invite = () => setPanel('invite');

  async function submit(action: { seat: number } | { nickname: string } | { payment: Payment; points: number }) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if ('seat' in action) {
        const nickname = name.trim();
        sync(await requestRoom('/' + code + '/seats', { seat: action.seat, name: nickname }));
        save('name', nickname);
      } else if ('nickname' in action) {
        sync(await requestRoom('/' + code + '/nickname', { name: action.nickname }));
        save('name', action.nickname);
        setNotice('昵称已更新');
      } else {
        const { payment: { ticket, to }, points } = action;
        sync(await requestRoom('/' + code + '/transfers', { ticket, to: to.seat, points }));
        setNotice('已给 ' + to.name + ' ' + points + ' 分');
      }
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function give(to: Player) {
    if (!room?.me || busy) return;
    setError('');
    setPanel({ seat: to.seat, ticket: room.me.ticket });
  }

  return (
    <div className="sc-shell sc-room">
      <header className="sc-top sc-row">
        {back}
        <h1>房间 <b>{displayCode(code)}</b></h1>
        <button className="sc-invite" onClick={invite}><QrcodeOutlined /> 邀请</button>
      </header>
      {network && <p role="alert" className="sc-error">连接中断，正在重试…</p>}
      {!me ? (
        <div className="sc-setup">
          <h2>{full ? '这桌已坐满' : '点空位入座'}</h2>
          <p className="sc-muted">{full ? '你可以在这里查看积分' : '按大家实际坐的位置选座'}</p>
          {!full && <label className="sc-name">
            <EditOutlined />
            <input aria-label="昵称" placeholder="你的昵称（选填）" maxLength={8} value={name}
              disabled={busy} onChange={e => { setName(e.target.value); setError(''); }} />
          </label>}
        </div>
      ) : (
        <div className="sc-row sc-status">
          <span><TeamOutlined /> {room.players.length}/{room.size} 已入座</span>
          <button className="sc-rename" aria-label="改名" disabled={busy} onClick={() => {
            setName(me.name);
            setError('');
            setPanel('rename');
          }}>
            <span className="sc-mine">{me.name}</span>
            <EditOutlined /> 改名
          </button>
        </div>
      )}
      {error && !payment && panel !== 'rename' && <p role="alert" className="sc-error">{error}</p>}
      <RoundTable room={room} busy={busy || !!network} join={seat => void submit({ seat })} give={give}
        pick={() => others.length ? setPanel('pick') : invite()} invite={invite} />
      {me && (
        <p className="sc-hint" aria-live="polite">
          {notice ? <span><CheckCircleFilled /> {notice}</span> : others.length
            ? '从中间滑向对方，松手选分'
            : <button onClick={invite}><QrcodeOutlined /> 邀请朋友扫码入座</button>}
        </p>
      )}
      {(me || full) && (
        <section className="sc-history">
          <div className="sc-row"><h2>给分记录</h2>
            {!!room.history.length && <button onClick={() => setPanel('history')}>查看明细 <RightOutlined /></button>}
          </div>
          {room.history.length ? <History room={room} /> : <p className="sc-muted">还没有给分记录</p>}
        </section>
      )}
      {!me && !full && <button className="sc-action sc-secondary" onClick={invite}><QrcodeOutlined /> 出示房间二维码</button>}
      {panel === 'rename' && me && (
        <Sheet title="修改昵称" busy={busy} close={close}>
          <p className="sc-muted">最多 8 个字，不能和同桌的人重名。</p>
          <form onSubmit={e => {
            e.preventDefault();
            if (canRename) void submit({ nickname: name.trim() });
          }}>
            <input className="sc-field sc-nickname" aria-label="新昵称" maxLength={8} placeholder="输入新昵称"
              autoComplete="nickname" value={name} disabled={busy} onFocus={e => e.target.select()}
              onChange={e => { setName(e.target.value); setError(''); }} />
            {error && <p className="sc-error" role="alert">{error}</p>}
            <button type="submit" className="sc-action sc-primary" disabled={!canRename}>
              {busy ? '正在保存…' : '保存昵称'}
            </button>
          </form>
        </Sheet>
      )}
      {panel === 'invite' && <Invite close={close} code={code} />}
      {panel === 'history' && (
        <Sheet title="给分记录" close={close}>
          <p className="sc-muted">保留最近 30 笔</p>
          <History room={room} all />
        </Sheet>
      )}
      {panel === 'pick' && (
        <Sheet title="给谁记分" close={close}>
          {others.sort((a, b) => a.seat - b.seat).map(p => (
            <button key={p.seat} className="sc-row sc-person" onClick={() => give(p)}>
              {p.seat} 号 · {p.name} <span>{displayScore(p.score)} <RightOutlined /></span>
            </button>
          ))}
        </Sheet>
      )}
      {payment && <Amount payment={payment} confirm={points => void submit({ payment, points })} close={close} busy={busy} error={error} />}
    </div>
  );
}
