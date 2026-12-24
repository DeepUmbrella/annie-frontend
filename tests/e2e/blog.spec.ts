import { expect, test } from '@playwright/test';

const command = 'npm install ' + 'a'.repeat(150);
const title = '开发环境配置笔记：安装 Node.js 和 npm 包';
const featured = {
  id: 'a', slug: 'node-setup', title, excerpt: '配置开发环境的几个步骤。',
  createdAt: '2026-05-01', publishedAt: '2026-05-16', author: { username: 'Annie' },
  content: [
    '# ' + title, '先检查当前环境。', '## 准备工作',
    '```bash\n' + command + '\n## 这是一行注释\n```',
    '## 安装流程', '|工具|版本|命令|说明|文档|\n|---|---|---|---|---|\n|Node|22|npm|测试|查看|',
    '后续说明。\n\n'.repeat(25),
  ].join('\n\n'),
};
const previous = {
  id: 'b', slug: 'tools', title: '选择合适的 AI 工具', createdAt: '2026-04-20',
  tags: [{ tag: { id: 'tag', name: '工作流', slug: 'workflow' } }],
  content: '# 另一个标题\n\n先从 **日常任务** 出发。',
};

test.beforeEach(async ({ page, baseURL }) => {
  const headers = { 'access-control-allow-origin': new URL(baseURL!).origin };
  await page.route('**/api/v1/auth/config', route => route.fulfill({ headers, json: { provider: 'legacy' } }));
  await page.route('**/api/v1/blog/posts', route => route.fulfill({ headers, json: [featured, previous] }));
  await page.route('**/api/v1/blog/posts/*', route => {
    const post = [featured, previous].find(p => route.request().url().endsWith('/' + p.slug));
    return route.fulfill({ headers, status: post ? 200 : 404, json: post ?? null });
  });
});

test('首屏突出最新文章，正文去重并保留 Markdown、目录与代码复制', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read']);
  await page.goto('/blog');
  await expect(page.getByText('阅读全文')).toBeInViewport();
  await expect(page.getByRole('heading', { name: title })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: previous.title })).toBeInViewport();
  await expect(page.getByText('先检查当前环境。')).toHaveCount(0);
  await page.getByText('阅读全文').click();
  await expect(page).toHaveURL('/blog/node-setup');
  await expect(page.getByRole('heading', { name: title })).toHaveCount(1);
  await expect(page.getByText(featured.excerpt)).toHaveCount(1);
  const contents = page.getByRole('navigation', { name: '文章目录' });
  await expect(contents.getByRole('link')).toHaveCount(2);
  await contents.getByRole('link', { name: '安装流程' }).click();
  await expect(page).toHaveURL(/#section-2$/);
  await expect(page.getByRole('heading', { name: '安装流程' })).toBeInViewport();
  await page.reload();
  await expect(page.getByRole('heading', { name: '安装流程' })).toBeInViewport();
  await page.getByRole('button', { name: '复制' }).click();
  await expect(page.getByText('已复制')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(command + '\n## 这是一行注释');
});

test('搜索可匹配最新笔记、摘要和标签，返回后保留关键词和视图', async ({ page }) => {
  await page.goto('/blog');
  const search = page.getByRole('searchbox');
  await search.fill('node.JS');
  await expect(page.getByRole('link', { name: title })).toBeVisible();
  await expect(page.getByText(previous.title)).toHaveCount(0);
  await search.fill('几个步骤');
  await expect(page.getByRole('link', { name: title })).toBeVisible();
  await search.fill('工作流');
  await page.getByRole('button', { name: '网格视图' }).click();
  await page.getByRole('link', { name: previous.title }).click();
  await expect(page.getByRole('heading', { name: '另一个标题' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: '文章目录' })).toHaveCount(0);
  await page.getByRole('link', { name: '返回博客' }).click();
  await expect(search).toHaveValue('工作流');
  await expect(page.getByRole('button', { name: '网格视图' })).toHaveAttribute('aria-pressed', 'true');
  await search.fill('没有这样的文章');
  await page.getByRole('button', { name: '查看全部文章' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByText('最新发布')).toBeVisible();
});

test('窄屏可读长标题和代码，横向滚动仅限代码与表格内部', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/blog');
  await expect(page.getByText('阅读全文')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('heading', { name: title }).click();
  await expect(page.getByRole('table')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(await page.locator('pre').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
  await page.getByRole('button', { name: '文章目录' }).click();
  await page.getByRole('link', { name: '安装流程' }).click();
  await expect(page.getByRole('heading', { name: '安装流程' })).toBeInViewport();
  await page.getByRole('link', { name: '返回文章列表' }).click();
  await expect(page.getByText('阅读全文')).toBeInViewport();
});

test('区分无文章、请求失败与文章不存在，允许重新加载', async ({ page, baseURL }) => {
  const headers = { 'access-control-allow-origin': new URL(baseURL!).origin };
  await page.route('**/api/v1/blog/posts', route => route.fulfill({ status: 503, headers }), { times: 1 });
  await page.goto('/blog');
  await expect(page.getByRole('alert')).toContainText('暂时无法加载文章');
  await page.getByRole('button', { name: '重新加载' }).click();
  await expect(page.getByText('最新发布')).toBeVisible();
  await page.route('**/api/v1/blog/posts', route => route.fulfill({ headers, json: [] }));
  await page.reload();
  await expect(page.getByText('还没有发布笔记')).toBeVisible();
  await expect(page.getByRole('link', { name: '浏览技术专题' })).toHaveAttribute('href', '/features');
  await page.goto('/blog/missing');
  await expect(page.getByRole('alert')).toContainText('文章不存在或尚未发布');
});
