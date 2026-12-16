import { Alert, Button, Spin } from 'antd';
import { useEffect, type ReactNode } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { buildAuthStartUrl, getAuthReturnPath } from '../../service/authService';
import { initializeAuthAsync } from '../../slices/authSlice';
import type { AppDispatch, RootState } from '../../store';

const authErrors = new Map([
  ['auth_failed', '统一登录未完成，请重试。'],
  ['account_link_required', '该邮箱已有主站账号，请联系管理员关联 Linany 账号。'],
]);

type AuthEntryProps = {
  mode: 'login' | 'register';
  children: ReactNode;
};

const AuthEntry = ({ mode, children }: AuthEntryProps) => {
  const dispatch = useDispatch<AppDispatch>();
  const { provider, status, user } = useSelector((state: RootState) => state.auth);
  const [searchParams] = useSearchParams();
  const returnTo = getAuthReturnPath(searchParams.get('returnTo'));
  const error = authErrors.get(searchParams.get('error') ?? '');
  const legacyLogin = mode === 'login' && searchParams.get('legacy') === '1';
  const startUrl = provider === 'casdoor' && !legacyLogin ? buildAuthStartUrl(mode, returnTo) : null;
  const alternate = mode === 'login' ? 'register' : 'login';

  useEffect(() => {
    if (startUrl && !error && !user) window.location.replace(startUrl);
  }, [startUrl, error, user]);

  if (status === 'unavailable') {
    return (
      <div className="space-y-4">
        <Alert title="暂时无法连接登录服务" type="error" showIcon />
        <Button block onClick={() => void dispatch(initializeAuthAsync())}>重试</Button>
      </div>
    );
  }

  if (status !== 'ready') {
    return <div className="flex justify-center py-4"><Spin /></div>;
  }

  if (provider === 'legacy') return children;
  if (user && !error) return <Navigate to={returnTo} replace />;
  if (legacyLogin) return children;

  return (
    <div className="space-y-4">
      {error && <Alert title={error} type="error" showIcon />}
      {searchParams.get('error') === 'account_link_required' && (
        <Link className="block text-center text-annie-cyan" to="/login?legacy=1">使用原博客密码登录</Link>
      )}
      <Button block href={startUrl ?? undefined} type="primary">
        {mode === 'login' ? '前往统一登录' : '前往统一注册'}
      </Button>
      <div className="text-center text-sm text-white/65">
        <Link
          className="text-annie-cyan hover:text-cyan-400 transition-colors"
          to={{ pathname: `/${alternate}`, search: new URLSearchParams({ returnTo }).toString() }}
        >
          {alternate === 'login' ? '登录已有账号' : '注册新账号'}
        </Link>
      </div>
    </div>
  );
};

export default AuthEntry;
