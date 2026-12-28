import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeftOutlined, ArrowRightOutlined, CloseOutlined, FullscreenOutlined,
  PlayCircleFilled, PlayCircleOutlined,
} from '@ant-design/icons';
import { games, type Game } from '../games';
import './Games.css';

function useGameTitle(title: string) {
  useEffect(() => {
    const original = document.title;
    document.title = title + ' · Linany';
    return () => { document.title = original; };
  }, [title]);
}

function Gamepad() {
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 5h10c2 0 3 2 3.5 4l1.7 7a2.7 2.7 0 0 1-4.6 2.5L15 15.7H9l-2.6 2.8A2.7 2.7 0 0 1 1.8 16l1.7-7C4 7 5 5 7 5Z" />
      <path d="M6 10.5h4m-2-2v4m6.4-1.1h.1m2.3-2.1h.1" />
    </svg>
  );
}

function PlayLink({ game }: { game: Game }) {
  return (
    <Link to={'/games/' + game.id} className="arcade-play" aria-label={'开始试玩' + game.title}>
      <Gamepad /> 开始试玩
    </Link>
  );
}

function Demo({ game, featured = false }: { game: Game; featured?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);

  function show() {
    const player = video.current!;
    setError(false);
    if (!dialog.current!.open) dialog.current!.showModal();
    // Start from a user gesture and keep every trailer off the initial network path.
    player.src = '/arcade/' + game.id + '.mp4';
    void player.play().catch(() => {
      // Browsers may require a second tap on the native controls.
    });
  }
  function unload() {
    const player = video.current!;
    player.pause();
    player.removeAttribute('src');
    player.load();
  }

  return (
    <>
      <button type="button" className={featured ? 'arcade-watch' : 'arcade-still'} onClick={show}
        aria-label={'观看' + game.title + '实机演示'} aria-haspopup="dialog">
        {!featured && <img src={'/arcade/' + game.id + '.webp'} width="1200" height="544" loading="lazy" alt="" />}
        <span>
          {featured ? <PlayCircleOutlined aria-hidden /> : <PlayCircleFilled aria-hidden />}
          实机演示 <small>{game.duration}</small>
        </span>
      </button>
      <dialog ref={dialog} className="arcade-dialog" aria-label={game.title + '实机演示'} onClose={unload}
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div>
          <header>
            <h2>{game.title} <span>实机演示</span></h2>
            <button type="button" aria-label="关闭演示" onClick={() => dialog.current?.close()}>
              <CloseOutlined aria-hidden />
            </button>
          </header>
          <video ref={video} controls playsInline preload="none" aria-label={game.title + '实机录像'}
            onError={e => { if (e.currentTarget.hasAttribute('src')) setError(true); }} />
          {error && <p role="alert">视频暂时无法播放。<button onClick={show}>重新加载</button></p>}
          <footer><p>{game.description}</p><PlayLink game={game} /></footer>
        </div>
      </dialog>
    </>
  );
}

export function Games() {
  useGameTitle('游戏厅');
  const { state } = useLocation();
  useLayoutEffect(() => {
    // A homepage tile can be a full viewport below the fold on phones.
    const card = document.getElementById('game-' + state?.returnGame);
    if (card) card.scrollIntoView({ block: 'nearest' });
    else window.scrollTo(0, 0);
  }, [state]);
  const [featured, ...more] = games;
  return (
    <div className="arcade-page">
      <div className="portal-width">
        <h1><Gamepad /> 游戏厅</h1>
        <section className="arcade-feature" aria-labelledby="featured-game">
          <img src={'/arcade/' + featured.id + '.webp'} alt="" width="1280" height="720" fetchPriority="high" />
          <div>
            <p className="arcade-series">灰烬公路 <span lang="en">ASH ROAD</span></p>
            <h2 id="featured-game">{featured.title}</h2>
            <p className="arcade-intro">{featured.description}</p>
            <div className="arcade-buttons">
              <PlayLink game={featured} />
              <Demo game={featured} featured />
            </div>
          </div>
        </section>
        <section aria-labelledby="other-games" className="arcade-archive">
          <h2 id="other-games">横版试验场</h2>
          <div className="arcade-grid">
            {more.map(game => (
              <article id={'game-' + game.id} key={game.id}>
                <Demo game={game} />
                <Link className="arcade-enter" to={'/games/' + game.id} aria-label={'开始试玩' + game.title}>
                  <h3>{game.title}</h3>
                  <p>{game.description}</p>
                  <span>开始试玩 <ArrowRightOutlined aria-hidden /></span>
                </Link>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function GamePlayer() {
  const { gameId } = useParams();
  const frame = useRef<HTMLIFrameElement>(null);
  const [expanded, setExpanded] = useState(false);
  const game = games.find(item => item.id === gameId);
  useGameTitle(game?.title ?? '游戏厅');
  if (!game) return <Navigate to="/games" replace />;

  async function fullscreen() {
    const el = frame.current!;
    el.focus();
    if (expanded) return setExpanded(false);
    try {
      await el.requestFullscreen();
    } catch {
      // Keep the running game alive on mobile browsers without iframe fullscreen.
      setExpanded(true);
    }
  }

  return (
    <main className={expanded ? 'arcade-player expanded' : 'arcade-player'}>
      <div className="arcade-controls">
        <Link to="/games" state={{ returnGame: game.id }} replace><ArrowLeftOutlined aria-hidden /> 游戏厅</Link>
        <h1>{game.title}</h1>
        {/* Keep keyboard focus in the game so its blur handler doesn't pause play. */}
        <button type="button" onMouseDown={event => event.preventDefault()} onClick={fullscreen}>
          <FullscreenOutlined aria-hidden /> {expanded ? '退出全屏' : '全屏'}
        </button>
      </div>
      <iframe key={game.id} ref={frame} title={game.title} src={'/arcade/' + game.id + '.html'}
        onLoad={e => e.currentTarget.focus()} allowFullScreen />
    </main>
  );
}
