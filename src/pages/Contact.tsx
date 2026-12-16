import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useState, type FormEvent } from 'react';
import { ArrowRightOutlined, CheckCircleFilled, SendOutlined } from '@ant-design/icons';
import type { RootState } from '../store';
import { feedbackApi, type Options } from '../service/feedbackService';
import FeedbackList from '../components/feedback/FeedbackList';
import Handoff from '../components/feedback/Handoff';
import './Contact.css';

function Composer({ options, initialApp, signedIn }: {
  options: Options; initialApp: string; signedIn: boolean;
}) {
  const [submit, { isLoading, error, isSuccess, reset }] = feedbackApi.useSubmitMutation();
  const [app, setApp] = useState(initialApp);
  const [category, setCategory] = useState('issue');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!signedIn || isLoading || !message.trim() || !subject.trim()) return;
    const result = await submit({ app, category, subject: subject.trim(), message: message.trim() });
    if (result.data) {
      setSubject('');
      setMessage('');
    }
  };
  return (
    <form onSubmit={send} className="fb-card fb-compose" onChange={() => isSuccess && reset()}>
      <fieldset disabled={!signedIn || isLoading}>
        <div className="fb-fields">
          <label>所属应用
            <select value={app} onChange={e => setApp(e.target.value)}>
              {Object.entries(options.applications).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>
          </label>
          <fieldset>
            <legend>反馈类型</legend>
            <div className="fb-categories">
              {Object.entries(options.categories).map(([key, label]) => (
                <label key={key}>
                  <input type="radio" name="category" value={key} checked={key === category} onChange={() => setCategory(key)} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <label>主题
          <input value={subject} onChange={e => setSubject(e.target.value)} maxLength={120} required placeholder="用一句话概括你的问题或建议" />
        </label>
        <label>消息
          <textarea rows={6} value={message} onChange={e => setMessage(e.target.value)} required maxLength={4000}
            placeholder={category === 'issue' ? '在哪一步遇到了问题？你看到了什么？' : '说说你希望如何改进，以及它能帮你解决什么问题。'} />
        </label>
        <div className="fb-row fb-muted fb-hint"><span>请勿填写密码、验证码等敏感信息。</span><span>{message.length} / 4000</span></div>
        <div className="fb-row">
          {isSuccess ? <span className="fb-ok" role="status"><CheckCircleFilled /> 反馈已提交，<Link to="/feedback/mine">查看进度</Link></span>
            : error ? <span role="alert">{String(error)}</span> : <span className="fb-muted">回复会显示在「我的反馈」里。</span>}
          <button className="fb-primary" disabled={isLoading || !subject.trim() || !message.trim()}>
            <SendOutlined aria-hidden /> {isLoading ? '提交中…' : '提交反馈'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

const Contact = ({ view = 'new', about = false }: { view?: 'new' | 'mine' | 'manage'; about?: boolean }) => {
  const { user, status } = useSelector((state: RootState) => state.auth);
  const [params] = useSearchParams();
  const location = useLocation();
  const { data, isError, refetch } = feedbackApi.useOptionsQuery();
  const access = feedbackApi.useAccessQuery(user?.id ?? '', { skip: !user, refetchOnMountOrArgChange: true });
  const rights = access.currentData;
  const app = params.get('app') ?? '';
  const source = data && Object.hasOwn(data.applications, app) ? app : 'portal';
  const login = '/login?' + new URLSearchParams({ returnTo: location.pathname + location.search });
  const waiting = status === 'idle' || status === 'loading';
  return (
    <main className="feedback">
      <div className="fb-heading">
        <h1>{about ? '关于本站' : '反馈中心'}</h1>
        <p>{about ? 'Linany 零安妮汇集了应用、博客和开发者文档。欢迎告诉我们你的使用体验。'
          : view === 'manage' ? '查看各个应用的反馈，回复用户并更新处理进度。'
          : view === 'mine' ? '在这里查看你提交的问题、建议和收到的回复。'
          : '遇到问题，或有想要的功能？告诉我们。'}</p>
      </div>
      <nav className="fb-tabs" aria-label="反馈中心">
        <NavLink to={about ? '/contact' : '/feedback'} end>写反馈</NavLink>
        <NavLink to="/feedback/mine">我的反馈</NavLink>
        {rights?.owner && <NavLink to="/feedback/manage">反馈管理 {!!rights.pending && <b>{rights.pending}</b>}</NavLink>}
      </nav>
      {!user && !waiting && (
        <div className="fb-notice fb-row">
          <span>{status === 'unavailable' ? '暂时无法连接登录服务。' : '登录后即可提交反馈、查看进度和回复。'}</span>
          <Link to={login}>前往登录 <ArrowRightOutlined /></Link>
        </div>
      )}
      {view === 'manage' && rights?.owner && (
        rights.mailEnabled === false ?
          <p className="fb-notice" role="status">邮件通知尚未启用。新反馈已保存在这里，配置发信服务后会补发通知。</p>
          : !!rights.retrying && <p className="fb-notice" role="status">有 {rights.retrying} 条反馈的邮件通知发送失败，系统会自动重试。</p>
      )}
      {user && rights && (rights.invited || (view === 'manage' && rights.owner)) &&
        <Handoff access={rights} email={user.email} />}
      {isError ? <div className="fb-card" role="alert">反馈服务暂时不可用。<button onClick={() => refetch()}>重新加载</button></div>
        : !data || waiting ? <p role="status">正在加载…</p>
        : view === 'new' ? <Composer key={source + user?.id} options={data} initialApp={source} signedIn={!!user} />
        : !user ? null
        : view === 'manage' && !rights?.owner ? (
          <div className="fb-card">
            {access.isError ? <button onClick={() => access.refetch()}>重新加载权限</button> :
              access.isFetching ? '正在核对权限…' : '仅当前反馈负责人可以访问反馈管理。'}
          </div>
        ) : <FeedbackList key={view + user.id} manage={view === 'manage'} options={data} account={user.id} />}
    </main>
  );
};

export default Contact;
