import type { BlogPost } from '../../service/blogService';

// Some posts start with the same ATX heading as the page title.
export function articleBody({ content, title }: BlogPost) {
  const heading = /^(?:[ \t]*\r?\n)* {0,3}#[ \t]+([^\r\n]+)/.exec(content);
  return heading?.[1].trim() === title.trim() ? content.slice(heading[0].length).trimStart() : content;
}

export function summary(post: BlogPost) {
  if (post.excerpt?.trim()) return post.excerpt.trim();
  return articleBody(post)
    .replace(/```.*?```/gs, '')
    .replace(/^\s*(?:#{1,6}|>|[-*])\s+/gm, '')
    .replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/[`*~]/g, '')
    .trim().slice(0, 160);
}
