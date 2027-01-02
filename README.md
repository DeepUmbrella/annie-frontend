# Linany 零安妮主站

[`annie-frontend`](https://linany.com/) 是零安妮的门户，负责首页、全站导航、站内栏目和账号入口。博客是最早接入的内容栏目。Annie 是对话助手。仓库、镜像、部署标识和环境变量沿用原名。

| 入口 | 用途 |
| --- | --- |
| `/` | 浏览应用，进入站内栏目 |
| [海克斯麻将](https://rooms.linany.com/) | 四人线下川麻的横屏网页应用，独立部署 |
| `/score`、`/score/:code` | 手机圆桌计分，建房、扫码入座、滑动给分 |
| `/chat` | 使用 Annie 对话 |
| `/games`、`/games/:gameId` | 浏览游戏厅，观看实机录像，在浏览器中试玩 |
| `/blog`、`/blog/:slug` | 浏览博客和文章，保留原有分享链接 |
| `/docs`、`/features` | 开发者文档和技术专题 |
| `/contact` | 关于本站和反馈表单 |
| `/feedback`、`/feedback/mine` | 提交反馈和查看本人的历史记录、进度与回复 |
| `/feedback/manage` | 当前反馈负责人查看全部反馈、回复和交接 |
| `/login`、`/register`、`/profile` | 登录、注册和个人资料 |

## 接入应用

在 [src/portal.ts](src/portal.ts) 维护导航和首页入口。站内页面使用相对路径，在 [App.tsx](src/App.tsx) 注册路由。外部应用使用已启用的 HTTPS 地址，保持独立部署。应用图标放在 [public/portal](public/portal)。加入入口时同步检查手机导航、跳转地址和 [首页测试](tests/e2e/home.spec.ts)。新增或修改入口后需要发布主站，单独发布外部应用不会更新首页。

## 圆桌计分

访问 [圆桌计分](https://linany.com/score)，一人选好 2–8 人建房，其他人用相机、相册二维码、链接或 8 位房间号进入。每人选一个座位，浏览器保留本机身份。入座后点昵称旁的「改名」可修改自己的昵称，座位、积分和给分记录都会保留。计分从 0 开始，可以是负数。将自己的按钮滑向对方或点选对方，选择常用分数或输入 1–99999 的整数，确认后双方分数同步更新。

点「换座」可在原始座位图上选择新位置，也可以直接点圆桌上的空位。空位确认后立即换座。选择已有人的座位会发出互换请求，对方同意后才会交换。发起人可以撤回，接收人可以拒绝，请求 60 秒后失效。双方的积分、自定义昵称和给分记录都随本人保留。换座前打开的给分窗口需要重新选人。

该工具不要求主站登录。只向同桌的人分享房间号和二维码，持有者可以看到昵称、分数和最近 30 笔记录，并可加入空位。房间在最后一次变更的 24 小时后过期。

本地需要启用 Redis 的主站后端。使用 `E2E_SCORE=1 npm run test:e2e -- score.spec.ts` 验证扫码入座、改名同步、换座、触屏给分和刷新恢复。手机访问相机需要 HTTPS 或本机开发地址，图片和视频仅在浏览器中识别。

## 网页游戏

主站保留 `/games` 和 `/games/:gameId`，进入页面时从 [独立游戏库](https://games.linany.com/catalog.json) 加载清单。上架、更新、下架和设置推荐版本都在 [linany-arcade](https://github.com/DeepUmbrella/linany-arcade) 里完成，无需重新部署主站。游戏资源与视频按需加载，主站只接收来自游戏库指定目录的资源路径。

开发时可将 `VITE_ARCADE_ORIGIN` 设为本地游戏库的源地址。本地预览服务需允许当前开发源读取清单及嵌入游戏。运行 `npm run test:e2e -- home.spec.ts games.spec.ts` 测试入口、清单切换与故障恢复。指定环境变量 `ARCADE_DIST`（默认 `../../linany-arcade/dist`）后可离线验收游戏与视频。

## 接入反馈中心

其他应用可直接链接到 [海克斯麻将反馈入口](https://linany.com/feedback?app=rooms)，按需替换 `app` 参数。应用标识和类型由主站后端 `GET /api/v1/feedback/options` 统一提供，新应用在后端登记一次即可。主站沿用现有统一登录，登录后回到来源应用对应的表单。链接中只携带应用标识。

「个人资料」显示自己的主站用户 ID 和「我的反馈」。反馈负责人可在「反馈管理」发起交接，接任人在「我的反馈」确认。首次指定负责人及邮件配置见后端仓库的 `FEEDBACK.md`。

## 统一登录

[Linany 登录中心](https://auth.linany.com) 使用 Casdoor。主站（`annie`，显示名「Linany · 主站」）与海克斯麻将（`rooms`，显示名「Linany · 海克斯麻将」）共享 `linany` 组织中的账号，各自保留客户端、回调地址和会话。站内栏目复用主站会话。`returnTo` 只接受主站内部路径。

主站通过 `/api/v1/auth/config` 确认登录方式。后端启用旧账号过渡时，尚未关联的原博客用户可从 `/login?legacy=1` 登录。认证和迁移细节见[主站后端认证说明](https://github.com/DeepUmbrella/annie-backend/blob/main/docs/api/authentication.md)。

## 本地开发

使用 Node.js 22 和 npm。在目录中执行以下命令，按需要调整本地 API 地址。

```sh
npm ci
VITE_API_URL=http://127.0.0.1:3001 npm run dev
```

打开 [本地主站](http://127.0.0.1:3000/)。首页和导航可独立浏览，账号、对话、文章和反馈需要配套后端。

```sh
npm run build
npx playwright install chromium
npm run test:e2e -- home.spec.ts auth.spec.ts
```

发布和回滚见[主站前端发布说明](docs/frontend-release.md)。推送至 `main` 可触发线上发布。
