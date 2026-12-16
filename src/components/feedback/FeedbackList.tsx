import { useState } from 'react';
import { Link } from 'react-router-dom';
import { InboxOutlined, ReloadOutlined } from '@ant-design/icons';
import { feedbackApi, statuses, type Feedback, type FeedbackStatus, type Options } from '../../service/feedbackService';

const date = (value: string) => new Date(value).toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });

function ResponseForm({ item, saved }: { item: Feedback; saved: () => void }) {
  const [update, { isLoading, error }] = feedbackApi.useUpdateMutation();
  const [status, setStatus] = useState(item.status);
  const [reply, setReply] = useState('');

  return (
    <form onSubmit={async event => {
      event.preventDefault();
      const result = await update({ id: item.id, status, reply: reply.trim() || undefined });
      if (result.data) {
        setReply('');
        setStatus(result.data.status);
        saved();
      }
    }}>
      <label>回复用户
        <textarea value={reply} onChange={e => {
          if (!reply.trim() && e.target.value.trim() && status === 'PENDING') setStatus('REVIEWED');
          setReply(e.target.value);
        }} rows={3} maxLength={4000} placeholder="回复内容对提交人可见，可留空仅更新状态。" />
      </label>
      {error && <p role="alert">{String(error)}</p>}
      <div className="fb-row">
        <select aria-label="处理状态" value={status} onChange={e => setStatus(e.target.value as FeedbackStatus)}>
          {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <button className="fb-primary" disabled={isLoading || (!reply.trim() && status === item.status)}>
          {reply.trim() ? '发送回复' : '保存状态'}
        </button>
      </div>
    </form>
  );
}

export default function FeedbackList({ manage, account, options }: {
  manage: boolean; account: string; options: Options;
}) {
  const [status, setStatus] = useState('');
  const [app, setApp] = useState('');
  const [page, setPage] = useState(1);
  const [saved, setSaved] = useState('');
  const { currentData: data, isFetching, error, refetch } = feedbackApi.useListQuery({
    account, manage, app: app || undefined, status: status || undefined, page,
  }, { refetchOnFocus: true });
  return (
    <>
      <div className="fb-filters">
        <select aria-label="筛选应用" value={app} onChange={e => { setApp(e.target.value); setPage(1); setSaved(''); }}>
          <option value="">全部应用</option>
          {Object.entries(options.applications).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select aria-label="筛选状态" value={status} onChange={e => { setStatus(e.target.value); setPage(1); setSaved(''); }}>
          <option value="">全部状态</option>
          {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <button aria-label="刷新列表" disabled={isFetching} onClick={() => { setSaved(''); void refetch(); }}><ReloadOutlined spin={isFetching} /></button>
      </div>
      {saved && <p className="fb-ok" role="status">已更新「{saved}」</p>}
      {error ? <p role="alert">{String(error)}</p> : !data ? <p role="status">正在加载…</p> : <>
        {!data.items.length && <div className="fb-card fb-empty">
          <InboxOutlined />
          <p>{status || app || page > 1 ? '没有符合条件的反馈' : manage ? '暂时没有用户反馈' : '你还没有提交过反馈'}</p>
          {!manage && <Link to="/feedback">写一条反馈</Link>}
        </div>}
        {data.items.map(item => (
          <article key={item.id} className="fb-card fb-item">
            <div className="fb-row">
              <span className="fb-meta">
                {options.applications[item.app] ?? item.app} · {options.categories[item.category] ?? item.category}
              </span>
              <span className={'fb-state ' + item.status}>{statuses[item.status]}</span>
            </div>
            <h2>{item.subject}</h2>
            <div className="fb-muted">{item.user && item.user.username + ' · '}{date(item.createdAt)}</div>
            <p className="fb-message">{item.message}</p>
            {item.replies.map(reply => (
              <div className="fb-reply" key={reply.id}>
                <div className="fb-muted">负责人回复 · {date(reply.createdAt)}</div>
                <p className="fb-message">{reply.message}</p>
              </div>
            ))}
            {manage && <details className="fb-actions">
              <summary>回复或更新状态</summary>
              <ResponseForm key={item.status} item={item} saved={() => setSaved(item.subject)} />
            </details>}
          </article>
        ))}
        {(page > 1 || data.total > data.pageSize) && <div className="fb-row">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>上一页</button>
          <span>第 {page} 页 · 共 {data.total} 条</span>
          <button disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>下一页</button>
        </div>}
      </>}
    </>
  );
}
