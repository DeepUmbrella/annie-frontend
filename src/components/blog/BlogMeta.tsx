import { CalendarOutlined, ClockCircleOutlined } from '@ant-design/icons';
import type { BlogPost } from '../../service/blogService';

export function BlogMeta({ post }: { post: BlogPost }) {
  const date = (post.publishedAt || post.createdAt).slice(0, 10);
  const minutes = Math.max(1, Math.ceil(post.content.length / 400));
  return (
    <span className="blog-meta">
      <time dateTime={date}><CalendarOutlined aria-hidden />{date.replaceAll('-', '.')}</time>
      <span><ClockCircleOutlined aria-hidden />{minutes} 分钟阅读</span>
    </span>
  );
}
