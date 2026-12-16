import { expect, test } from '@playwright/test';

test('登录页可以打开并显示表单字段', async ({ page, baseURL }) => {
  await page.route('**/api/v1/auth/config', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': new URL(baseURL!).origin },
    json: { provider: 'legacy' },
  }));
  await page.goto('/login');

  await expect(page.getByRole('heading', { name: '欢迎回来' })).toBeVisible();
  await expect(page.getByLabel('邮箱')).toBeVisible();
  await expect(page.getByLabel('密码')).toBeVisible();
  await expect(page.getByRole('button', { name: /^登\s*录$/ })).toBeVisible();
});

test('统一登录和注册打开对应的服务端入口并保留返回页', async ({ page, baseURL }) => {
  const cors = {
    'access-control-allow-origin': new URL(baseURL!).origin,
    'access-control-allow-credentials': 'true',
  };
  await page.route('**/api/v1/auth/config', (route) => route.fulfill({
    headers: cors,
    json: { provider: 'casdoor' },
  }));
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ status: 401, headers: cors }));
  await page.route(/\/api\/v1\/auth\/(login|register)\?/, (route) => route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body: '<p>统一身份服务</p>',
  }));

  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  const header = page.getByRole('banner');
  await expect(header.getByRole('link', { name: '登录', exact: true })).toBeInViewport();
  await expect(header.getByRole('link', { name: '注册', exact: true })).toBeInViewport();

  for (const mode of ['login', 'register']) {
    const navigation = page.waitForRequest((request) =>
      request.isNavigationRequest() && new URL(request.url()).pathname === `/api/v1/auth/${mode}`,
    );
    await page.goto(`/${mode}?returnTo=%2Fprofile`, { waitUntil: 'commit' });
    const request = await navigation;
    expect(request.method()).toBe('GET');
    expect(new URL(request.url()).searchParams.get('returnTo')).toBe('/profile');
    await expect(page.getByText('统一身份服务')).toBeVisible();
  }

  await page.goto('/login?error=account_link_required');
  await expect(page.getByRole('alert')).toHaveText('该邮箱已有主站账号，请联系管理员关联 Linany 账号。');
});

test('统一登录会话支持资料、流式对话和退出', async ({ context, page, baseURL }) => {
  const frontend = new URL(baseURL!).origin;
  const api = new URL(process.env.E2E_API_URL || 'http://127.0.0.1:3001').origin;
  const cors = {
    'access-control-allow-origin': frontend,
    'access-control-allow-credentials': 'true',
  };
  const user = { id: 'annie-user', username: '统一账号', email: 'reader@example.org', role: 'USER' };
  await context.addCookies([{ url: api, name: 'annie_session', value: 'test-session', httpOnly: true }]);
  await page.addInitScript(() => localStorage.setItem('token', 'stale-legacy-token'));
  await page.route('**/api/v1/auth/config', (route) => route.fulfill({
    headers: cors,
    json: { provider: 'casdoor' },
  }));

  let signedIn = true;
  await page.route('**/api/v1/auth/me', async (route) => {
    expect(await route.request().headerValue('authorization')).toBeNull();
    expect(await route.request().headerValue('cookie')).toContain('annie_session=test-session');
    await route.fulfill({ status: signedIn ? 200 : 401, headers: cors, json: { user } });
  });
  await page.route('**/api/v1/chat/sessions', (route) => route.fulfill({
    headers: cors,
    json: [{ id: 'chat-1', title: '测试会话', messages: [] }],
  }));
  await page.route('**/api/v1/chat/chat-1/stream', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: { ...cors, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' },
      });
      return;
    }
    expect(await route.request().headerValue('authorization')).toBeNull();
    expect(await route.request().headerValue('cookie')).toContain('annie_session=test-session');
    await route.fulfill({
      headers: cors,
      contentType: 'text/event-stream',
      body: 'data: {"type":"start","requestId":"one"}\n\ndata: {"type":"done","fullText":"已收到"}\n\n',
    });
  });
  await page.route('**/api/v1/auth/logout', async (route) => {
    expect(route.request().method()).toBe('POST');
    expect(await route.request().headerValue('cookie')).toContain('annie_session=test-session');
    signedIn = false;
    await route.fulfill({ headers: cors, json: { redirectUrl: '/' } });
  });

  await page.goto('/profile');
  await expect(page.getByText(user.email)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  await page.goto('/chat');
  await page.getByPlaceholder('输入消息...').fill('你好');
  await page.getByRole('button', { name: /^发\s*送$/ }).click();
  await expect(page.getByText('已收到')).toBeVisible();
  await page.getByRole('button', { name: '退出' }).click();
  await expect(page.getByRole('link', { name: '登录', exact: true })).toBeVisible();
});

test('联系页可以打开并显示反馈表单', async ({ page, baseURL }) => {
  const headers = { 'access-control-allow-origin': new URL(baseURL!).origin };
  await page.route('**/api/v1/auth/config', route => route.fulfill({ headers, json: { provider: 'legacy' } }));
  await page.route('**/api/v1/feedback/options', route => route.fulfill({
    headers, json: { applications: { portal: '门户', rooms: '海克斯麻将' }, categories: { issue: '问题反馈' } },
  }));
  await page.goto('/contact?app=rooms');
  await expect(page.getByLabel('所属应用')).toHaveValue('rooms');
  await expect(page.getByRole('link', {name: '前往登录'})).toHaveAttribute('href', '/login?returnTo=%2Fcontact%3Fapp%3Drooms');
  await expect(page.getByText('linany@linany.com')).toHaveCount(0);

  await expect(page.getByRole('heading', { name: '关于本站' })).toBeVisible();
  await expect(page.getByLabel('主题')).toBeVisible();
  await expect(page.getByLabel('消息')).toBeVisible();
  await expect(page.getByRole('button', { name: '提交反馈' })).toBeVisible();
});
