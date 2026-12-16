import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react';
import { isAxiosError, type AxiosRequestConfig } from 'axios';
import api from './api';

export const statuses = { PENDING: '待处理', REVIEWED: '已查看', RESOLVED: '已解决' };
export type FeedbackStatus = keyof typeof statuses;
export type Options = { applications: Record<string, string>; categories: Record<string, string> };
export type Access = { owner: boolean; invited?: boolean; successorId?: string | null; pending?: number; mailEnabled?: boolean; retrying?: number };
type Draft = { app: string; category: string; subject: string; message: string };
export type Feedback = Draft & {
  id: string;
  createdAt: string;
  status: FeedbackStatus;
  user?: { username: string } | null;
  replies: { id: string; message: string; createdAt: string }[];
};
type Page = { items: Feedback[]; total: number; pageSize: number };
type Filters = { account: string; manage: boolean; page: number; status?: string; app?: string };

const request: BaseQueryFn<AxiosRequestConfig, unknown, string> = async (config, { signal }) => {
  try {
    const { data } = await api({ ...config, signal, timeout: 15000 });
    return { data };
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.response?.status === 401) return { error: '登录已过期，请重新登录。' };
      const reason = error.response?.data?.message;
      if (typeof reason === 'string') return { error: reason };
    }
    return { error: '操作未完成，请稍后重试。' };
  }
};

export const feedbackApi = createApi({
  reducerPath: 'feedback',
  baseQuery: request,
  keepUnusedDataFor: 0,
  tagTypes: ['Access', 'List'],
  endpoints: build => ({
    options: build.query<Options, void>({ query: () => ({ url: '/feedback/options' }) }),
    // The account ID partitions the local cache. The server uses the session.
    access: build.query<Access, string>({
      query: () => ({ url: '/feedback/access' }),
      providesTags: ['Access'],
    }),
    list: build.query<Page, Filters>({
      query: ({ manage, page, status, app }) => ({
        url: manage ? '/feedback/manage' : '/feedback',
        params: { page, status, app },
      }),
      providesTags: ['List'],
    }),
    submit: build.mutation<Feedback, Draft>({
      query: data => ({ method: 'post', url: '/feedback', data }),
      invalidatesTags: ['Access', 'List'],
    }),
    update: build.mutation<Feedback, { id: string; status: FeedbackStatus; reply?: string }>({
      query: ({ id, ...data }) => ({ method: 'put', url: '/feedback/' + id, data }),
      invalidatesTags: ['Access', 'List'],
    }),
    handoff: build.mutation<void, { invite: string } | 'accept' | 'cancel'>({
      query: action => ({
        method: action === 'cancel' ? 'delete' : 'post',
        url: action === 'accept' ? '/feedback/handoff/accept' : '/feedback/handoff',
        data: typeof action === 'object' ? { userId: action.invite } : undefined,
      }),
      invalidatesTags: ['Access'],
    }),
  }),
});
