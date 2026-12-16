import { getAuthReturnPath } from '../../service/authService';
import { Form, Input, Button, message } from 'antd';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import api from '../../service/api';
import type { AppDispatch, RootState } from '../../store';
import { loginAsync } from '../../slices/authSlice';
import AuthShell from '../../components/common/AuthShell';

const Login = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const [form] = Form.useForm();
  const [search] = useSearchParams();
  const provider = useSelector((state: RootState) => state.auth.provider);
  const returnTo = getAuthReturnPath(search.get('returnTo'));
  const oldAccount = provider === 'casdoor' && search.get('legacy') === '1';

  const handleSubmit = async (values: { email: string; password: string }) => {
    try {
      if (oldAccount) {
        await api.post('/auth/legacy-login', values);
        window.location.replace(returnTo);
        return;
      }
      await dispatch(loginAsync(values)).unwrap();
      message.success('登录成功！');
      navigate(returnTo);
    } catch (error) {
      message.error(oldAccount ? '登录失败，请检查原博客邮箱和密码。已关联账号请使用统一登录。' : error instanceof Error ? error.message : '登录失败');
    }
  };

  return (
    <AuthShell
      mode="login"
      title={oldAccount ? '旧账号登录' : '欢迎回来'}
      description={oldAccount ? '仅适用于还未关联统一账号的博客用户。请使用原博客邮箱和密码。' : '登录 Linany 主站，继续对话或管理个人资料。'}
    >
      <Form
        form={form}
        onFinish={handleSubmit}
        layout="vertical"
      >
        <Form.Item
          name="email"
          label={<span className="text-white/85">邮箱</span>}
          rules={[
            { required: true, message: '请输入邮箱' },
            { type: 'email', message: '请输入有效的邮箱地址' },
          ]}
        >
          <Input 
            placeholder="请输入邮箱"
            className="bg-white/[0.03] border-white/10 text-white placeholder:text-white/40"
          />
        </Form.Item>

        <Form.Item
          name="password"
          label={<span className="text-white/85">密码</span>}
          rules={[
            { required: true, message: '请输入密码' },
          ]}
        >
          <Input.Password 
            placeholder="请输入密码"
            className="bg-white/[0.03] border-white/10 text-white placeholder:text-white/40"
          />
        </Form.Item>

        <Form.Item className="mb-4">
          <Button 
            type="primary"
            htmlType="submit"
            block
            className="h-12 text-base font-semibold bg-gradient-to-r from-annie-purple via-fuchsia-500 to-annie-cyan border-0 hover:brightness-110"
          >
            登录
          </Button>
        </Form.Item>

        {oldAccount ? (
          <Link className="block text-center text-annie-cyan" to="/login">返回统一登录</Link>
        ) : <div className="text-center text-sm text-white/65">
          还没有账号？{' '}
          <Link 
            to="/register"
            className="text-annie-cyan hover:text-cyan-400 transition-colors"
          >
            立即注册
          </Link>
        </div>}
      </Form>
    </AuthShell>
  );
};

export default Login;
