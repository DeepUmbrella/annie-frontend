import { expect, test, type Locator, type Page } from '@playwright/test';

const mobile = { viewport: { width: 375, height: 780 }, isMobile: true, hasTouch: true };
test.use(mobile);

async function center(button: Locator) {
  const rect = (await button.boundingBox())!;
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

async function swipe(page: Page, target: Locator) {
  const cdp = await page.context().newCDPSession(page);
  const start = await center(page.locator('.sc-me'));
  const end = await center(target);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  for (let i = 1; i <= 6; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{
      x: start.x + (end.x - start.x) * i / 6, y: start.y + (end.y - start.y) * i / 6,
    }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('窄屏可选择 2–8 人，拒绝无效房间号', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/score');
  await page.getByText('创建房间').tap();
  const minus = page.getByLabel('减少人数');
  const plus = page.getByLabel('增加人数');
  for (let i = 0; i < 2; i++) await minus.tap();
  await expect(minus).toBeDisabled();
  for (let i = 0; i < 6; i++) await plus.tap();
  await expect(plus).toBeDisabled();
  await expect(page.getByText('创建 8 人房')).toBeVisible();
  await page.getByLabel('关闭').tap();
  await page.getByText('加入房间').tap();
  await page.getByLabel('房间号').fill('123');
  await expect(page.getByRole('button', { name: '进入房间' })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('两台手机扫码入座、按座次滑动给分，刷新后仍能继续', async ({ page, browser }) => {
  test.skip(process.env.E2E_SCORE !== '1', '需要启用 Redis 的主站 API');
  await page.goto('/score');
  await page.getByText('创建房间').tap();
  await page.getByText('创建 4 人房').tap();
  await page.getByLabel('昵称').fill('橙子');
  await page.getByLabel('加入 1 号座位').tap();
  await expect(page.locator('.sc-me')).toHaveAttribute('data-seat', '1');
  await page.getByText('邀请', { exact: true }).tap();
  const qr = await page.locator('.sc-qr canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.getByLabel('关闭').tap();

  const peer = await browser.newPage({ ...mobile, viewport: { width: 320, height: 640 } });
  try {
    // Feed the actual invitation into a camera stream. Use the production QR decoder.
    await peer.addInitScript(data => {
      const video = async () => {
        const img = new Image();
        img.src = data;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const stream = c.captureStream(15);
        c.getContext('2d')!.drawImage(img, 0, 0);
        return stream;
      };
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: video } });
    }, qr);
    await peer.goto(new URL('/score', page.url()).href);
    await peer.getByText('加入房间').tap();
    await peer.getByText('扫码加入').tap();
    await expect(peer).toHaveURL(page.url());
    await peer.getByLabel('昵称').fill('小鱼');
    await peer.getByLabel('加入 2 号座位').tap();
    await expect(peer.locator('.sc-me')).toHaveAttribute('data-seat', '2');
    const target = page.locator('.sc-taken[data-seat="2"]');
    await expect(target).toContainText('小鱼');
    expect((await center(target)).x).toBeLessThan((await center(page.locator('.sc-me'))).x);
    expect((await center(peer.locator('[data-seat="1"]'))).x).toBeGreaterThan((await center(peer.locator('.sc-me'))).x);
    await swipe(page, page.locator('[data-seat="3"]'));
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await swipe(page, target);
    await expect(page.getByRole('dialog')).toHaveAccessibleName('给 小鱼 记分');
    await page.getByRole('button', { name: '20', exact: true }).tap();
    await page.getByLabel('关闭').tap();
    await expect(page.locator('.sc-me strong')).toHaveText('0');
    await swipe(page, target);
    await page.getByLabel('分数', { exact: true }).fill('0');
    await expect(page.getByText(/确认给分/)).toBeDisabled();
    await page.getByLabel('分数', { exact: true }).fill('37');
    await page.getByText(/确认给分/).tap();
    await expect(page.locator('.sc-me strong')).toHaveText('-37');
    await expect(peer.locator('.sc-me strong')).toHaveText('+37');
    await peer.reload();
    await expect(peer.locator('.sc-me strong')).toHaveText('+37');
    await swipe(peer, peer.locator('[data-seat="1"]'));
    await peer.getByRole('button', { name: '5', exact: true }).tap();
    await peer.getByText(/确认给分/).tap();
    await expect(page.locator('.sc-me strong')).toHaveText('-32');
    await expect(peer.locator('.sc-me strong')).toHaveText('+32');
    await expect(page.locator('.sc-records li')).toHaveCount(2);
    expect(await peer.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await peer.close();
  }
});

test('相机不可用时可从相册识别，也可输入房间号', async ({ page, browser }) => {
  test.skip(process.env.E2E_SCORE !== '1', '需要启用 Redis 的主站 API');
  await page.goto('/score');
  await page.getByText('创建房间').tap();
  await page.getByLabel('增加人数').tap();
  await page.getByText('创建 5 人房').tap();
  await page.getByText('出示房间二维码').tap();
  const file = await page.locator('.sc-qr').screenshot();
  const guest = await browser.newPage(mobile);
  try {
    await guest.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', { value: undefined });
    });
    await guest.goto(new URL('/score', page.url()).href);
    await guest.getByText('加入房间').tap();
    await guest.getByText('扫码加入').tap();
    await expect(guest.getByText(/无法使用相机/)).toBeVisible();
    await guest.locator('input[type="file"]').setInputFiles({ name: 'qr.png', mimeType: 'image/png', buffer: file });
    await expect(guest).toHaveURL(page.url());
    await expect(guest.locator('.sc-empty')).toHaveCount(5);
    await guest.getByLabel('加入 5 号座位').tap();
    await expect(guest.locator('.sc-me')).toHaveAttribute('data-seat', '5');
    await guest.getByLabel('返回计分首页').tap();
    await guest.getByText('加入房间').tap();
    await guest.getByLabel('房间号').fill(page.url().split('/').pop()!);
    await guest.getByRole('button', { name: '进入房间' }).tap();
    await expect(guest.locator('.sc-me')).toHaveAttribute('data-seat', '5');
  } finally {
    await guest.close();
  }
});

test('游客入座后可以改名，其他人的给分弹窗和记录同步更新', async ({ page, browser }) => {
  test.skip(process.env.E2E_SCORE !== '1', '需要启用 Redis 的主站 API');
  await page.goto('/score');
  await page.getByText('创建房间').tap();
  await page.getByText('创建 4 人房').tap();
  await page.getByLabel('昵称').fill('小鱼');
  await page.getByLabel('加入 1 号座位').tap();
  await expect(page.locator('.sc-me')).toBeVisible();
  const guest = await browser.newPage({ ...mobile, viewport: { width: 320, height: 640 } });
  try {
    await guest.goto(page.url());
    await guest.getByLabel('加入 3 号座位').tap();
    const change = guest.getByRole('button', { name: '改名', exact: true });
    const input = guest.getByLabel('新昵称');
    const save = guest.getByRole('button', { name: '保存昵称' });
    const target = page.locator('.sc-taken[data-seat="3"]');
    await expect(target).toContainText('3号玩家');
    await target.tap();
    await page.getByRole('button', { name: '10', exact: true }).tap();
    await page.getByText(/确认给分/).tap();
    await expect(guest.locator('.sc-me strong')).toHaveText('+10');

    await target.tap();
    await page.getByLabel('分数', { exact: true }).fill('8');
    await change.tap();
    await expect(input).toHaveValue('3号玩家');
    await expect(save).toBeDisabled();
    await input.fill('  ');
    await expect(save).toBeDisabled();
    await input.fill('小鱼');
    await save.tap();
    await expect(guest.getByRole('alert')).toContainText('昵称已有人使用');
    await input.fill('橙子');
    await save.tap();
    await expect(change).toContainText('橙子');
    await expect(guest.locator('.sc-me')).toHaveAttribute('data-seat', '3');
    await expect(guest.locator('.sc-me strong')).toHaveText('+10');
    await expect(page.getByRole('dialog')).toHaveAccessibleName('给 橙子 记分');
    await expect(page.locator('.sc-records li')).toContainText('橙子');
    await expect(page.getByLabel('分数', { exact: true })).toHaveValue('8');
    await page.getByText(/确认给分/).tap();
    await expect(guest.locator('.sc-me strong')).toHaveText('+18');
    await guest.reload();
    await expect(change).toContainText('橙子');
    await expect(guest.locator('.sc-me strong')).toHaveText('+18');
    await expect(guest.locator('.sc-records li')).toHaveCount(2);
    await change.tap();
    await input.fill('不保存');
    await guest.getByLabel('关闭').tap();
    await expect(change).toContainText('橙子');
    await expect(target).toContainText('橙子');
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await guest.close();
  }
});

test('游客可从圆桌直接换空位，也可回到原始座位图选座', async ({ page }) => {
  test.skip(process.env.E2E_SCORE !== '1', '需要启用 Redis 的主站 API');
  await page.goto('/score');
  await page.getByText('创建房间').tap();
  await page.getByText('创建 4 人房').tap();
  await page.getByLabel('加入 1 号座位').tap();
  await page.getByLabel('4 号空位，换座或邀请').tap();
  await page.getByText('换到 4 号位', { exact: true }).tap();
  await expect(page.locator('.sc-me')).toHaveAttribute('data-seat', '4');
  await expect(page.locator('.sc-mine')).toHaveText('4号玩家');
  await page.getByText('换座', { exact: true }).tap();
  await expect(page.getByLabel('我的座位，4 号')).toBeDisabled();
  await expect(page.locator('.sc-seat')).toHaveCount(4);
  await page.getByText('取消换座').tap();
  await expect(page.locator('.sc-me')).toHaveAttribute('data-seat', '4');
  await page.getByText('换座', { exact: true }).tap();
  await page.getByLabel('换到 3 号位').tap();
  await expect(page.locator('.sc-me')).toHaveAttribute('data-seat', '3');
  await page.reload();
  await expect(page.locator('.sc-me')).toHaveAttribute('data-seat', '3');
  await expect(page.locator('.sc-mine')).toHaveText('3号玩家');
  await expect(page.locator('.sc-empty')).toHaveCount(3);
});

test('满桌可撤回、拒绝和同意互换，积分记录随人保留，旧给分窗口失效', async ({ page, browser }) => {
  test.skip(process.env.E2E_SCORE !== '1', '需要启用 Redis 的主站 API');
  await page.goto('/score');
  await page.getByText('创建房间').tap();
  await page.getByLabel('减少人数').tap();
  await page.getByText('创建 3 人房').tap();
  await page.getByLabel('昵称').fill('南风');
  await page.getByLabel('加入 1 号座位').tap();
  await expect(page.locator('.sc-me')).toBeVisible();
  const peer = await browser.newPage({ ...mobile, viewport: { width: 320, height: 640 } });
  const third = await browser.newPage(mobile);
  try {
    for (const [i, client] of [peer, third].entries()) {
      await client.goto(page.url());
      await client.getByLabel('昵称').fill(i === 0 ? '小满' : '白露');
      await client.getByLabel('加入 ' + (i + 2) + ' 号座位').tap();
      await expect(client.locator('.sc-me')).toBeVisible();
    }
    await expect(page.locator('.sc-taken')).toHaveCount(2);
    await swipe(page, page.locator('[data-seat="2"]'));
    await page.getByLabel('分数', { exact: true }).fill('16');
    await page.getByText(/确认给分/).tap();
    await expect(peer.locator('.sc-me strong')).toHaveText('+16');
    const ask = async () => {
      await page.getByText('换座', { exact: true }).tap();
      await page.getByLabel('请求与 小满 换座').tap();
      await expect(peer.getByText('同意换座')).toBeVisible();
      await expect(page.locator('.sc-me')).toHaveAttribute('data-seat', '1');
    };
    await ask();
    await page.getByText('撤回请求').tap();
    await expect(peer.getByText('同意换座')).toHaveCount(0);
    await ask();
    await peer.getByText('拒绝').tap();
    await expect(page.getByText('撤回请求')).toHaveCount(0);
    await third.getByLabel('给 小满 记分').tap();
    await third.getByLabel('分数', { exact: true }).fill('27');
    await ask();
    await peer.getByText('同意换座').tap();
    await expect(peer.locator('.sc-me')).toHaveAttribute('data-seat', '1');
    await expect(page.locator('.sc-me')).toHaveAttribute('data-seat', '2');
    await expect(page.locator('.sc-me strong')).toHaveText('-16');
    await expect(peer.locator('.sc-me strong')).toHaveText('+16');
    await expect(third.getByText('请重新选择给分对象')).toBeVisible();
    await expect(third.getByText(/确认给分/)).toHaveCount(0);
    await third.getByRole('button', { name: '返回圆桌' }).tap();
    await expect(third.locator('.sc-records li')).toHaveText(/南风.*小满.*16 分/);
    await expect(third.locator('[data-seat="1"]')).toContainText('小满');
    await peer.reload();
    await expect(peer.locator('.sc-me')).toHaveAttribute('data-seat', '1');
    await swipe(peer, peer.locator('[data-seat="2"]'));
    await expect(peer.getByRole('dialog')).toHaveAccessibleName('给 南风 记分');
    await peer.getByRole('button', { name: '5', exact: true }).tap();
    await peer.getByText(/确认给分/).tap();
    await expect(page.locator('.sc-me strong')).toHaveText('-11');
    await expect(peer.locator('.sc-me strong')).toHaveText('+11');
    await expect(third.locator('.sc-records li')).toHaveCount(2);
    expect(await peer.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await peer.close();
    await third.close();
  }
});
