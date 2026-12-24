import { createApi } from '@reduxjs/toolkit/query/react';
import { isAxiosError } from 'axios';
import api from './api';

export type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  content: string;
  publishedAt?: string | null;
  createdAt: string;
  tags?: Array<{ tag: { id: string; name: string; slug: string } }>;
  author?: { username: string };
};

export const blogApi = createApi({
  reducerPath: 'blog',
  baseQuery: async (slug: string | undefined, { signal }) => {
    const path = slug ? `/blog/posts/${encodeURIComponent(slug)}` : '/blog/posts';
    try {
      const { data } = await api.get(path, { signal, timeout: 15000 });
      if (slug && !data) return { error: 404 };
      if (slug ? typeof data.content !== 'string' : !Array.isArray(data)) return { error: 502 };
      return { data };
    } catch (error) {
      return { error: isAxiosError(error) ? error.response?.status ?? 500 : 500 };
    }
  },
  endpoints: build => ({
    posts: build.query<BlogPost[], void>({ query: () => undefined }),
    post: build.query<BlogPost, string>({ query: slug => slug }),
  }),
});
