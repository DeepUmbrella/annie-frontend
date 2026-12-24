import {
  AppstoreOutlined, ArrowRightOutlined, BarsOutlined, CloseOutlined, SearchOutlined,
} from '@ant-design/icons';
import { Spin } from 'antd';
import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import { BlogMeta } from '../components/blog/BlogMeta';
import { summary } from '../components/blog/postText';
import { blogApi, type BlogPost } from '../service/blogService';
import './Blog.css';

function useBlogFilters() {
  const [params, setParams] = useSearchParams();
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  return {
    query: params.get('q') ?? '',
    search: (text: string) => change('q', text),
    grid: params.get('view') === 'grid',
    setGrid: (grid: boolean) => change('view', grid ? 'grid' : ''),
  };
}

function FeaturedPost({ post }: { post: BlogPost }) {
  const { search } = useLocation();
  return (
    <Link className="blog-feature" to={`/blog/${encodeURIComponent(post.slug)}`} state={{ search }} aria-labelledby="featured-title">
      <div className="blog-feature-copy">
        <div className="blog-byline">
          <span className="blog-latest">最新发布</span>
          <BlogMeta post={post} />
        </div>
        <h2 id="featured-title">{post.title}</h2>
        <p>{summary(post)}</p>
        <span className="blog-read">阅读全文 <ArrowRightOutlined aria-hidden /></span>
      </div>
    </Link>
  );
}

function Archive({ posts }: { posts: BlogPost[] }) {
  const { search: returnSearch } = useLocation();
  const { query, search, grid, setGrid } = useBlogFilters();
  const keyword = query.trim().toLowerCase();
  // Number from the oldest post so publishing or searching doesn't shuffle existing covers.
  const results = posts.map((post, index) => ({
    post,
    cover: index === 0 ? 'latest' : (posts.length - index - 1) % 4,
    excerpt: summary(post),
  })).filter(({ post, excerpt }, index) => {
    if (!keyword) return index > 0;
    const tags = post.tags?.map(({ tag }) => tag.name) ?? [];
    return [post.title, excerpt, ...tags].some(value => value.toLowerCase().includes(keyword));
  });

  if (!keyword && !results.length) return null;

  return (
    <section className="blog-archive" aria-labelledby="archive-title">
      <div className="blog-row">
        <h2 id="archive-title">
          {keyword ? '搜索结果' : '往期文章'}
          <span aria-live="polite">{results.length} 篇</span>
        </h2>
        {results.length > 0 && (
          <div className="blog-views" role="group" aria-label="文章布局">
            <button type="button" aria-label="列表视图" title="列表视图" aria-pressed={!grid} onClick={() => setGrid(false)}>
              <BarsOutlined />
            </button>
            <button type="button" aria-label="网格视图" title="网格视图" aria-pressed={grid} onClick={() => setGrid(true)}>
              <AppstoreOutlined />
            </button>
          </div>
        )}
      </div>
      {results.length ? (
        <div className={grid ? 'blog-grid' : 'blog-list'}>
          {results.map(({ post, cover, excerpt }) => (
            <Link className="blog-story" key={post.id} to={`/blog/${encodeURIComponent(post.slug)}`} state={{ search: returnSearch }}
              aria-labelledby={`story-${post.id}`}>
              <div className="blog-cover" data-cover={cover} />
              <div className="blog-preview">
                <BlogMeta post={post} />
                <h3 id={`story-${post.id}`}>{post.title}</h3>
                <p>{excerpt}</p>
              </div>
              <ArrowRightOutlined aria-hidden className="blog-arrow" />
            </Link>
          ))}
        </div>
      ) : (
        <div className="blog-message" role="status">
          <h3>没有找到匹配的文章</h3>
          <button className="blog-read" onClick={() => search('')}>
            查看全部文章
          </button>
        </div>
      )}
    </section>
  );
}

const Blog = () => {
  const { data: posts = [], isFetching, isError, refetch } = blogApi.usePostsQuery();
  const { query, search } = useBlogFilters();
  const navigation = useNavigationType();
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (navigation === 'PUSH') window.scrollTo(0, 0);
  }, [navigation]);

  return (
    <div className="blog-page">
      <div className="portal-width">
        <div className="blog-row blog-heading">
          <h1>AI 开发笔记<svg aria-hidden="true" viewBox="0 0 35 32" width="35" height="32">
            <path fill="#b1a1ff" d="M10 4h4v6h4v4h5v4h-5v4h-4v6h-4v-6H6v-4H1v-4h5v-4h4z"/>
            <path fill="#90e4ff" d="M27 0h3v4h4v3h-4v4h-3V7h-4V4h4z"/>
          </svg></h1>
          {!!posts.length && (
            <div className="blog-search" role="search">
              <SearchOutlined aria-hidden />
              <input ref={input} type="search" placeholder="搜索文章" aria-label="搜索文章" value={query}
                onChange={event => search(event.target.value)} />
              {query && <button aria-label="清空搜索" onClick={() => { search(''); input.current?.focus(); }}>
                <CloseOutlined />
              </button>}
            </div>
          )}
        </div>
        {isFetching && <div className="blog-message" role="status"><Spin size="large" />正在加载文章…</div>}
        {isError && (
          <div className="blog-message" role="alert">
            <h2>暂时无法加载文章</h2>
            <button className="blog-read" onClick={() => refetch()}>重新加载</button>
          </div>
        )}
        {!isFetching && !isError && !posts.length && (
          <div className="blog-feature">
            <div className="blog-feature-copy">
              <h2>还没有发布笔记</h2>
              <Link className="blog-read" to="/features">浏览技术专题 <ArrowRightOutlined aria-hidden /></Link>
            </div>
          </div>
        )}
        {!!posts.length && !query.trim() && <FeaturedPost post={posts[0]} />}
        {!!posts.length && <Archive posts={posts} />}
      </div>
    </div>
  );
};

export default Blog;
