import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { feedbackApi, type Access } from '../../service/feedbackService';

export default function Handoff({ access, email }: { access: Access; email: string }) {
  const [transfer, { isLoading, error }] = feedbackApi.useHandoffMutation();
  const [open, setOpen] = useState(!!access.invited || !!access.successorId);
  const [id, setId] = useState('');
  const navigate = useNavigate();

  return (
    <details className="fb-handoff" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>{access.invited ? '你收到了反馈负责人交接邀请' : '通知与负责人交接'}</summary>
      {access.invited ? <>
        <p>接受后，你将接手所有应用的历史反馈和新反馈。原负责人将失去管理权限，新通知将发往 {email}。</p>
        <button className="fb-primary" disabled={isLoading} onClick={async () => {
          const result = await transfer('accept');
          if (!result.error) navigate('/feedback/manage');
        }}>确认接任</button>
      </> : <>
        <p>通知邮箱为 {email}。对方接受后，你将失去管理权限，通知也会转交给对方。</p>
        {access.successorId ? (
          <div className="fb-row">
            <span>等待用户 <code>{access.successorId}</code> 在「我的反馈」中确认。</span>
            <button disabled={isLoading} onClick={() => transfer('cancel')}>撤销邀请</button>
          </div>
        ) : (
          <form onSubmit={async event => {
            event.preventDefault();
            const result = await transfer({ invite: id.trim() });
            if (!result.error) setId('');
          }}>
            <label>接任人的主站用户 ID
              <input value={id} onChange={e => setId(e.target.value)} required maxLength={36} pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}" placeholder="从对方的个人资料页复制" />
            </label>
            <div className="fb-row">
              <span className="fb-muted">请先核对账号。邀请 24 小时内有效，可随时撤销。</span>
              <button disabled={isLoading || !id.trim()}>发起交接</button>
            </div>
          </form>
        )}
      </>}
      {error && <p role="alert">{String(error)}</p>}
    </details>
  );
}
