import { ArrowLeftOutlined, CopyOutlined, DownOutlined, MenuOutlined } from '@ant-design/icons';
import { Spin } from 'antd';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { BlogMeta } from '../components/blog/BlogMeta';
import { articleBody } from '../components/blog/postText';
import { blogApi, type BlogPost } from '../service/blogService';
import './Blog.css';
import './BlogDetail.css';

const codeTheme = {
  ...oneDark,
  comment: { ...oneDark.comment, color: '#9baac9' },
};

function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [label, setLabel] = useState('复制');

  useEffect(() => {
    if (label === '复制') return;
    const timer = window.setTimeout(() => setLabel('复制'), 2500);
    return () => clearTimeout(timer);
  }, [label]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setLabel('已复制');
    } catch {
      setLabel('请手动复制');
    }
  }

  return (
    <div className="article-code">
      <div>
        <span>{language || '代码'}</span>
        <button onClick={copy} aria-live="polite"><CopyOutlined aria-hidden />{label}</button>
      </div>
      <SyntaxHighlighter language={language || 'text'} style={codeTheme}
        codeTagProps={{ className: `language-${language || 'text'}` }}
        customStyle={{ margin: 0, padding: '16px 20px', background: 'transparent', color: '#dce4f5' }}>
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

const components: Components = {
  pre({ node, children }) {
    const code = node?.children[0];
    if (code?.type !== 'element' || code.tagName !== 'code') return <pre>{children}</pre>;
    const text = code.children[0];
    const lang = /language-([\w+-]+)/.exec(String(code.properties.className));
    return <CodeBlock language={lang?.[1]} code={text?.type === 'text' ? text.value.replace(/\n$/, '') : ''} />;
  },
  table: ({ children }) => <div className="article-table"><table>{children}</table></div>,
  a: ({ href, children }) => (
    <a href={href} target={href?.startsWith('#') ? undefined : '_blank'} rel="noopener noreferrer">
      {children}
    </a>
  ),
};

type Section = { id: string; title: string };

function Contents({ sections }: { sections: Section[] }) {
  const [active, setActive] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const headings = sections.map(section => document.getElementById(section.id));
    const update = () => {
      const current = headings.findLast(heading => heading && heading.getBoundingClientRect().top <= 125);
      setActive(current?.id ?? '');
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [sections]);

  return (
    <nav className="article-contents" aria-label="文章目录">
      <h2><MenuOutlined aria-hidden />文章目录</h2>
      <button type="button" aria-expanded={open} aria-controls="article-index" onClick={() => setOpen(!open)}>
        <MenuOutlined aria-hidden />文章目录<DownOutlined aria-hidden rotate={open ? 180 : 0} />
      </button>
      <div id="article-index">
        {sections.map(({ id, title }) => (
          <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}>{title}</a>
        ))}
      </div>
    </nav>
  );
}

function Article({ post, back }: { post: BlogPost; back: string }) {
  const [sections, setSections] = useState<Section[]>([]);
  // Derive anchors from rendered headings, including inline Markdown but excluding fenced code.
  const collectSections = useCallback((body: HTMLDivElement | null) => {
    if (!body) return;
    const headings = Array.from(body.querySelectorAll(':scope > h2'), (heading, index) => {
      heading.id = `section-${index + 1}`;
      return { id: heading.id, title: heading.textContent || '' };
    });
    setSections(headings);
  }, []);

  // Wait for the contents column to take up space before positioning a shared link.
  useLayoutEffect(() => {
    const target = sections.find(({ id }) => `#${id}` === window.location.hash);
    if (target) document.getElementById(target.id)?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [sections]);

  return (
    <article className="article-layout">
      <header className="article-heading">
        <h1>{post.title}</h1>
        <div className="blog-byline">
          <BlogMeta post={post} />
          {post.author?.username && <span>作者 {post.author.username}</span>}
          {post.tags?.map(({ tag }) => <span className="article-tag" key={tag.id}>#{tag.name}</span>)}
        </div>
        {post.excerpt && <p>{post.excerpt}</p>}
      </header>
      {sections.length > 1 && <Contents sections={sections} />}
      <div className="article-body" ref={collectSections}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{articleBody(post)}</ReactMarkdown>
      </div>
      <Link className="article-back" to={back}><ArrowLeftOutlined aria-hidden />返回文章列表</Link>
    </article>
  );
}

const BlogDetail = () => {
  const { slug = '' } = useParams();
  const { state } = useLocation();
  const back = `/blog${state?.search ?? ''}`;
  const { currentData: post, isFetching, error, refetch } = blogApi.usePostQuery(slug);
  const failed = error && error !== 404;

  return (
    <div className="blog-page">
      <div className="portal-width article-width">
        <Link className="article-back" to={back}><ArrowLeftOutlined aria-hidden />返回博客</Link>
        {post ? <Article key={slug} post={post} back={back} /> : isFetching ? (
          <div className="blog-message" role="status"><Spin size="large" />正在加载文章…</div>
        ) : (
          <div className="blog-message" role="alert">
            <h1>{failed ? '暂时无法加载文章' : '文章不存在或尚未发布'}</h1>
            {failed && <button className="blog-read" onClick={() => refetch()}>重新加载</button>}
          </div>
        )}
      </div>
    </div>
  );
};

export default BlogDetail;
