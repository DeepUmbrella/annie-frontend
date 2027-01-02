import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftOutlined, ArrowRightOutlined, HistoryOutlined, MinusOutlined, PlusOutlined,
  QuestionCircleOutlined, ScanOutlined, TeamOutlined } from '@ant-design/icons';
import { codePattern, displayCode, requestRoom, roomPath, saved, save } from './api';
import TableRoom from './TableRoom';
import Scanner from './Scanner';
import Sheet from './Sheet';
import './score.css';

function Create({ close }: { close: () => void }) {
  const [size, setSize] = useState(4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function create() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const room = await requestRoom('', { size });
      save('recent', room.code);
      void navigate(roomPath(room.code));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Sheet title="选择人数" close={close} busy={busy}>
      <p className="sc-muted">算上你自己，一共 2–8 人。建房后人数固定。</p>
      <div className="sc-stepper">
        <button aria-label="减少人数" onClick={() => setSize(size - 1)} disabled={busy || size <= 2}><MinusOutlined /></button>
        <output aria-live="polite">{size}<small>人</small></output>
        <button aria-label="增加人数" onClick={() => setSize(size + 1)} disabled={busy || size >= 8}><PlusOutlined /></button>
      </div>
      {error && <p className="sc-error" role="alert">{error}</p>}
      <button className="sc-action sc-primary" disabled={busy} onClick={create}>
        {busy ? '正在建房…' : '创建 ' + size + ' 人房'} <ArrowRightOutlined />
      </button>
    </Sheet>
  );
}

function Join({ close }: { close: () => void }) {
  const [scan, setScan] = useState(false);
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  return (
    <Sheet title={scan ? '扫码加入' : '加入房间'} close={close}>
      {scan ? <Scanner onManual={() => setScan(false)} /> : (
        <>
          <button className="sc-action sc-primary" onClick={() => setScan(true)}><ScanOutlined /> 扫码加入</button>
          <p className="sc-divider">或输入房间号</p>
          <form onSubmit={e => {
            e.preventDefault();
            if (codePattern.test(code)) void navigate(roomPath(code));
          }}>
            <input className="sc-field sc-code" aria-label="房间号" placeholder="8 位房间号" inputMode="numeric"
              autoComplete="off" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} />
            <button disabled={!codePattern.test(code)} className="sc-action sc-secondary" type="submit">进入房间</button>
          </form>
        </>
      )}
    </Sheet>
  );
}

function Lobby() {
  const [panel, setPanel] = useState<'create' | 'join' | 'help' | null>(null);
  const close = () => setPanel(null);
  const recent = saved('recent');
  return (
    <div className="sc-shell sc-lobby">
      <header className="sc-row sc-top">
        <Link to="/" aria-label="返回主站"><ArrowLeftOutlined /> Linany</Link>
        <button onClick={() => setPanel('help')}><QuestionCircleOutlined /> 怎么玩</button>
      </header>
      <div className="sc-welcome">
        <img src="/portal/score.svg" width="360" height="238" alt="" />
        <h1>圆桌计分</h1>
        <p>扫码坐一桌，滑动就能给分</p>
      </div>
      <div className="sc-choices">
        <button className="sc-action sc-primary" onClick={() => setPanel('create')}><PlusOutlined /> 创建房间</button>
        <button className="sc-action sc-secondary" onClick={() => setPanel('join')}><ScanOutlined /> 加入房间</button>
        {codePattern.test(recent)
          ? <Link className="sc-text" to={roomPath(recent)}><HistoryOutlined /> 回到房间 {displayCode(recent)} <ArrowRightOutlined /></Link>
          : <p className="sc-tip"><TeamOutlined /> 2–8 人 · 无需登录</p>}
      </div>
      {panel === 'create' && <Create close={close} />}
      {panel === 'join' && <Join close={close} />}
      {panel === 'help' && (
        <Sheet title="怎么玩" close={close}>
          <ol className="sc-help">
            <li>一个人建房，选好人数。点击「邀请」，其他人扫码或输入房间号加入。</li>
            <li>按实际座次点空位入座。你的按钮会移到正中间，其他人按座次围着你。点昵称旁的「改名」就能修改自己的昵称。</li>
            <li>点「换座」再选新座位。空位可以直接换，有人时等对方同意。积分和给分记录会跟着你。</li>
            <li>从中间滑到对方的名字上，选分或输入分数，确认后你扣分、对方加分。每人从 0 分开始，可以是负分。</li>
          </ol>
          <p className="sc-muted">请用同一个浏览器回到原座位。房间在最后一次变更的 24 小时后过期。</p>
          <button className="sc-action sc-primary" onClick={close}>知道了</button>
        </Sheet>
      )}
    </div>
  );
}

export default function Score() {
  const { code } = useParams();
  useEffect(() => {
    const title = document.title;
    document.title = '圆桌计分 · Linany';
    const theme = document.querySelector('meta[name="theme-color"]');
    const original = theme?.getAttribute('content');
    theme?.setAttribute('content', '#0c211f');
    return () => {
      document.title = title;
      if (original) theme?.setAttribute('content', original);
    };
  }, []);
  return <main className="score-page">{code ? <TableRoom key={code} code={code} /> : <Lobby />}</main>;
}
