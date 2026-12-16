import { feedbackApi } from '../service/feedbackService';
import { Button, Empty, Form, Input, message, Spin } from 'antd';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import PageHero from '../components/common/PageHero';
import GlassCard from '../components/common/GlassCard';
import Section from '../components/common/Section';
import { updateProfile, type UserProfile } from '../service/authService';
import { profileUpdated } from '../slices/authSlice';
import type { AppDispatch, RootState } from '../store';

const Profile = () => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const dispatch = useDispatch<AppDispatch>();
  const { user, status } = useSelector((state: RootState) => state.auth);

  const { currentData: access } = feedbackApi.useAccessQuery(user?.id ?? '', { skip: !user });

  useEffect(() => {
    if (user) {
      form.setFieldsValue({
        displayName: user.profile?.displayName || '',
        bio: user.profile?.bio || '',
      });
    }
  }, [form, user]);

  const handleSubmit = async (values: UserProfile) => {
    if (!user) return;
    setSaving(true);
    try {
      const response = await updateProfile(values);
      dispatch(profileUpdated(response.data.profile));
      message.success('个人资料更新成功');
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  if (status === 'idle' || status === 'loading') {
    return (
      <Section>
        <div className="mx-auto flex min-h-[320px] max-w-4xl items-center justify-center">
          <Spin size="large" />
        </div>
      </Section>
    );
  }

  if (!user) {
    return (
      <Section>
        <GlassCard className="mx-auto max-w-3xl p-12 text-center">
          <Empty description={<span className="text-white/72">请先登录后查看个人资料</span>} />
          <Link className="text-annie-cyan" to="/login?returnTo=%2Fprofile">前往登录</Link>
        </GlassCard>
      </Section>
    );
  }

  return (
    <div>
      <PageHero
        eyebrow="Profile"
        title="个人资料"
        description="查看账号信息并维护你的基础资料。"
      />

      <Section>
        <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <GlassCard className="p-6 md:p-8">
            <h2 className="mb-4 text-xl font-semibold text-white">账号信息</h2>
            <div className="space-y-3 break-all text-sm text-white/75">
              <div><span className="text-white/45">用户名：</span>{user.username}</div>
              <div><span className="text-white/45">邮箱：</span>{user.email}</div>
              <div><span className="text-white/45">主站角色：</span>{user.role}</div>
              {access?.owner && <div><span className="text-white/45">反馈权限：</span>反馈负责人</div>}
              <div className="break-all"><span className="text-white/45">主站用户 ID：</span><code className="select-all">{user.id}</code></div>
              <div><span className="text-white/45">注册时间：</span>{user.createdAt?.slice(0, 10)}</div>
            </div>
            <div className="mt-6 flex flex-wrap gap-5 border-t border-white/10 pt-5 text-sm text-annie-cyan">
              <Link to="/feedback/mine">我的反馈{access?.invited && ' · 有交接邀请'}</Link>
              {access?.owner && <Link to="/feedback/manage">反馈管理 · {access.pending} 条待处理</Link>}
            </div>
          </GlassCard>

          <GlassCard className="p-6 md:p-8">
            <h2 className="mb-6 text-xl font-semibold text-white">编辑资料</h2>
            <Form form={form} layout="vertical" onFinish={handleSubmit}>
              <Form.Item name="displayName" label={<span className="text-white/85">显示名称</span>}>
                <Input placeholder="比如：Annie Builder" />
              </Form.Item>
              <Form.Item name="bio" label={<span className="text-white/85">简介</span>}>
                <Input.TextArea rows={5} placeholder="简单介绍一下你自己" />
              </Form.Item>
              <Form.Item className="mb-0">
                <Button type="primary" htmlType="submit" loading={saving}>
                  保存资料
                </Button>
              </Form.Item>
            </Form>
          </GlassCard>
        </div>
      </Section>
    </div>
  );
};

export default Profile;
