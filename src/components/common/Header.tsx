import { feedbackApi } from '../../service/feedbackService';
import { message } from 'antd';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRightOutlined, CloseOutlined, InboxOutlined, MenuOutlined } from '@ant-design/icons';
import { navigation } from '../../portal';
import { useDispatch, useSelector } from 'react-redux';
import { useEffect, useRef, useState } from 'react';
import type { RootState, AppDispatch } from '../../store';
import { initializeAuthAsync, logout } from '../../slices/authSlice';
import { signOut } from '../../service/authService';

const Header = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { user, provider } = useSelector((state: RootState) => state.auth);
  const { currentData: access } = feedbackApi.useAccessQuery(user?.id ?? '', {
    skip: !user, pollingInterval: 60000, skipPollingIfUnfocused: true, refetchOnFocus: true,
  });
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    void dispatch(initializeAuthAsync());
  }, [dispatch]);

  const handleLogout = async () => {
    if (provider === 'legacy') {
      dispatch(logout());
      navigate('/');
      return;
    }
    setSigningOut(true);
    try {
      const { data } = await signOut();
      dispatch(logout());
      const redirectUrl = new URL(data.redirectUrl, window.location.origin);
      window.location.assign(['https:', 'http:'].includes(redirectUrl.protocol) ? redirectUrl.href : '/');
    } catch {
      message.error('暂时无法退出，请重试');
      setSigningOut(false);
    }
  };

  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = () => setOpen(false);

  return (
    <header
      className={`portal-header z-50 text-white ${pathname === '/' ? 'absolute inset-x-0 top-0' : 'sticky top-0 border-b border-white/10 bg-[#070d20]/95 backdrop-blur-xl'}`}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          closeMenu();
          menuButton.current?.focus();
        }
      }}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeMenu();
      }}
    >
      <div className="portal-width flex h-16 items-center justify-between gap-2 lg:h-20">
        <Link to="/" onClick={closeMenu} aria-label="Linany 主站" className="flex items-center gap-2 text-[21px] font-semibold tracking-[-.045em] lg:text-[26px]">
          <img width="40" height="40" src="/portal/linany.svg" alt="" className="w-8 lg:w-10" />
          Linany
        </Link>
        <div className="order-last flex min-w-0 items-center gap-1 text-sm sm:gap-3 lg:text-[15px]">
          {user ? (
            <>
              {(access?.owner || access?.invited) && (
                <Link
                  to={access.owner ? '/feedback/manage' : '/feedback/mine'}
                  onClick={closeMenu}
                  aria-label={access.owner ? `反馈管理，${access.pending} 条待处理` : '查看反馈交接邀请'}
                  className="relative grid h-9 w-8 shrink-0 place-items-center text-xl hover:text-annie-lavender"
                >
                  <InboxOutlined />
                  {(access.invited || !!access.pending) && (
                    <span className="absolute -right-1 -top-0.5 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[11px] leading-4 text-white">
                      {access.invited ? '!' : Math.min(access.pending ?? 0, 99)}
                    </span>
                  )}
                </Link>
              )}
              <Link to="/profile" onClick={closeMenu} className="max-w-20 truncate px-1 hover:text-annie-lavender sm:max-w-40">
                {user.username}
              </Link>
              <button
                onClick={() => { closeMenu(); void handleLogout(); }}
                disabled={signingOut}
                className="min-h-10 shrink-0 rounded-full border border-white/20 px-3 hover:bg-white/10 sm:px-5"
              >
                退出
              </button>
            </>
          ) : (
            <>
              <Link onClick={closeMenu} to="/login" className="grid min-h-11 min-w-11 place-items-center hover:text-annie-lavender">登录</Link>
              <Link onClick={closeMenu} to="/register" className="grid min-h-10 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 px-4 backdrop-blur hover:bg-white/20 sm:px-6">注册</Link>
            </>
          )}
          <button
            type="button"
            className="grid h-11 w-10 shrink-0 place-items-center text-xl lg:hidden"
            aria-label={open ? '关闭导航' : '打开导航'}
            aria-expanded={open}
            aria-controls="portal-menu"
            ref={menuButton}
            onClick={() => setOpen(!open)}
          >
            {open ? <CloseOutlined /> : <MenuOutlined />}
          </button>
        </div>
        <nav
          aria-label="主导航"
          id="portal-menu"
          className={`${open ? 'flex' : 'hidden'} absolute inset-x-4 top-16 flex-col rounded-2xl border border-white/15 bg-[#101932] p-3 shadow-2xl lg:static lg:flex lg:flex-row lg:items-center lg:gap-6 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none xl:gap-9`}
        >
          {navigation.map(({ label, to, hideOnHome }) => {
            if (hideOnHome && pathname === '/') return null;
            const itemClass = 'flex min-h-11 items-center gap-1 px-3 text-[15px] text-[#ced6ed] transition hover:text-white lg:px-0';
            return to.startsWith('https://') ? (
              <a key={to} href={to} className={itemClass} onClick={closeMenu}>
                {label}<ArrowRightOutlined aria-hidden rotate={-45} className="text-xs" />
              </a>
            ) : (
              <NavLink key={to} to={to} onClick={closeMenu} className={`${itemClass} relative aria-[current=page]:text-white lg:aria-[current=page]:after:absolute lg:aria-[current=page]:after:inset-x-1/4 lg:aria-[current=page]:after:bottom-0 lg:aria-[current=page]:after:h-0.5 lg:aria-[current=page]:after:bg-[#b7bcff]`}>
                {label}
              </NavLink>
            );
          })}
        </nav>
      </div>
    </header>
  );
};

export default Header;
