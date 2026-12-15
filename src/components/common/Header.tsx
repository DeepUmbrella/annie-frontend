import { message } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useEffect, useState } from 'react';
import type { RootState, AppDispatch } from '../../store';
import { initializeAuthAsync, logout } from '../../slices/authSlice';
import { signOut } from '../../service/authService';

const Header = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { user, provider } = useSelector((state: RootState) => state.auth);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    void dispatch(initializeAuthAsync());
  }, [dispatch]);

  const navItems = [
    { key: 'features', label: '功能', to: '/features' },
    { key: 'docs', label: '文档', to: '/docs' },
    { key: 'blog', label: '博客', to: '/blog' },
    { key: 'contact', label: '联系', to: '/contact' },
  ];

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

  return (
    <header className="sticky top-0 z-50 px-4 pt-4 md:px-6">
      <div className="mx-auto flex max-w-8xl items-center justify-between gap-3 rounded-full border border-white/10 bg-white/[0.035] px-3 py-2.5 shadow-[0_12px_40px_rgba(2,6,23,0.45)] backdrop-blur-2xl sm:gap-6 sm:px-6 md:px-8">
        <Link to="/" className="min-w-0 truncate text-base font-bold tracking-[-0.02em] text-white sm:text-xl md:text-2xl">
          个人AI开发笔记
        </Link>

        <nav className="hidden items-center gap-8 md:flex xl:gap-10">
          {navItems.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              className="text-[15px] font-medium text-white/70 transition duration-200 hover:text-white xl:text-base"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex min-w-fit items-center justify-end gap-2 sm:gap-3">
          {user ? (
            <>
              <button
                onClick={() => navigate('/profile')}
                className="max-w-[6.25rem] truncate rounded-full border border-white/10 bg-white/[0.06] px-3 py-2.5 text-sm font-medium text-white backdrop-blur-md transition hover:bg-white/[0.12] sm:max-w-40 sm:px-5"
              >
                {user.username}
              </button>
              <button
                onClick={handleLogout}
                disabled={signingOut}
                className="rounded-full border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm text-white backdrop-blur-md transition hover:bg-white/[0.12]"
              >
                退出
              </button>
            </>
          ) : (
            <>
              {provider === 'casdoor' && (
                <>
                  <Link to="/login" className="inline-flex min-h-11 min-w-11 items-center justify-center whitespace-nowrap text-sm font-medium text-annie-cyan">登录</Link>
                  <Link to="/register" className="inline-flex min-h-11 min-w-11 items-center justify-center whitespace-nowrap text-sm font-medium text-white/85">注册</Link>
                </>
              )}
              <button
                onClick={() => navigate('/contact')}
                className={`${provider === 'casdoor' ? 'hidden sm:block' : ''} rounded-full border border-white/10 bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-white backdrop-blur-md transition hover:bg-white/[0.12]`}
              >
                关于
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
