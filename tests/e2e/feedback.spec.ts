import { expect, test } from '@playwright/test';

test('用户从应用入口提交反馈，只查看自己的记录', async ({page, baseURL}) => {
  let saved = false;
  const draft = { subject: '对局记录', message: '希望能查看每一轮积分。', app: 'rooms', category: 'feature' };
  const headers = {
    'access-control-allow-origin': new URL(baseURL!).origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET,POST',
  };
  await page.route('**/api/v1/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname.slice('/api/v1'.length);
    if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
    if (path === '/feedback' && req.method() === 'POST') {
      expect(req.postDataJSON()).toEqual(draft);
      saved = true;
      return route.fulfill({ headers, status: 201, json: { ...draft, id: 'first' } });
    }
    const json = {
      '/auth/config': { provider: 'casdoor' },
      '/auth/me': { user: { id: 'reader', username: '读者', email: 'reader@example.test', role: 'USER' } },
      '/feedback/access': { owner: false, invited: false },
      '/feedback/options': { applications: { portal: '门户', rooms: '海克斯麻将' }, categories: { issue: '问题反馈', feature: '功能建议' } },
      '/feedback': {
        items: saved ? [{ ...draft, id: 'first', createdAt: new Date(), status: 'REVIEWED', replies: [
          {id: 'reply', createdAt: new Date(), message: '谢谢建议！'},
        ] }] : [], total: saved ? 1 : 0, pageSize: 10,
      },
    }[path];
    expect(json, path).toBeDefined();
    return route.fulfill({ headers, json });
  });

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/feedback?app=rooms');
  await expect(page.getByLabel('所属应用')).toHaveValue('rooms');
  await page.getByText('功能建议').click();
  await page.getByLabel('主题').fill(draft.subject);
  await page.getByLabel('消息').fill(draft.message);
  await page.getByRole('button', { name: '提交反馈' }).click();
  await page.getByRole('link', { name: '查看进度' }).click();
  await expect(page.getByText('谢谢建议！')).toBeVisible();
  await expect(page.getByText('已查看', {exact:true}).filter({visible:true})).toBeVisible();
  await expect(page.getByRole('link', { name: /反馈管理/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.goto('/feedback/manage');
  await expect(page.getByText('仅当前反馈负责人可以访问反馈管理。')).toBeVisible();
});
