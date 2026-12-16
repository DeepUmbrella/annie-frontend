# 通过 GitHub Actions 发布 Linany 主站前端（annie-frontend）

推送或合并到 `main` 时，`Frontend CI and image` 先构建并检查页面，再向 GHCR 发布镜像。构建成功后，工作流自动调用 `Deploy frontend to ECS`，按本次构建的 SHA-256 摘要更新线上前端。PR 只运行检查。手动运行构建工作流可只构建镜像。

发布任务串行执行。自动发布前会再次读取 `main`，跳过已经落后的提交。如果需要暂停后续自动发布，把仓库 Actions 变量 `AUTO_DEPLOY_DISABLED` 设为 `true`。删除该变量可恢复后续推送的自动发布。已开始的发布不会中断。

## 一次性配置

1. 在部署主机的 `/root/annie-deploy` 准备由服务器运维方管理的 `docker-compose.yml` 和 `docker-compose.frontend-image.yml`。Docker Compose v2 需支持 `!reset` 合并语法和 `up --wait`。将本仓库的 [镜像发布脚本](../scripts/deploy-frontend-image.sh) 安装到 `/root/annie-deploy/scripts/deploy-frontend-image.sh`，将 [云助手入口脚本](../scripts/cloud-assistant-frontend-release.sh) 安装为 `/usr/local/sbin/annie-frontend-release`。脚本、Compose 配置和上级目录均由 root 管理。
2. 创建无 Docker 组权限、无 SSH 登录凭据的本地账号 `annie-release`。通过 `visudo` 给它授权运行一个固定入口。入口只接受单个 SHA-256 镜像摘要或 `rollback`，并由 root 身份执行下方限定的前端操作。

   ```sudoers
   annie-release ALL=(root) NOPASSWD: /usr/local/sbin/annie-frontend-release
   ```

3. 在 ECS 云助手创建并保存 Shell 命令，启用自定义参数 `release`，执行账号选 `annie-release`，执行目录选 `/`，超时设为 600 秒。命令读取参数行作为数据，发布脚本会再次检查它。

   ```bash
   #!/bin/bash
   set -euo pipefail
   release=$(/usr/bin/sed -e '1,/^# release value$/d' -- "$0")
   if [[ "$release" != rollback && ! "$release" =~ ^sha256:[a-f0-9]{64}$ ]]; then
     echo 'Invalid release value.' >&2
     exit 2
   fi
   exec /usr/bin/sudo -n -- /usr/local/sbin/annie-frontend-release "$release"
   exit 1
   # release value
   {{release}}
   ```

   [云助手保存命令](https://www.alibabacloud.com/help/en/ecs/user-guide/create-a-command) · [云助手参数](https://www.alibabacloud.com/help/en/ecs/user-guide/use-custom-parameters-in-cloud-assistant-commands)

4. 在 GitHub 仓库设置 `production` 环境，将部署分支限制为 `main`。再在阿里云 RAM 创建 OIDC 身份提供商，发行者为 `https://token.actions.githubusercontent.com`，Client ID 为 `sts.aliyuncs.com`。创建受信任的 RAM 角色，`oidc:iss`、`oidc:aud` 与前面的值一致，`oidc:sub` 精确匹配本仓库的生产环境。若仓库使用旧格式，值为 `repo:DeepUmbrella/annie-frontend:environment:production`。若启用了不可变主题，按 GitHub 文档加入所有者和仓库 ID。

   [GitHub 环境](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) · [GitHub OIDC 主题](https://docs.github.com/en/actions/reference/security/oidc) · [阿里云 OIDC 提供商](https://www.alibabacloud.com/help/en/ram/manage-an-oidc-idp) · [阿里云角色信任策略](https://www.alibabacloud.com/help/en/ram/user-guide/create-a-ram-role-for-a-trusted-idp)

5. 将角色的调用权限限制到这一条命令和这一台实例，并只允许以 `annie-release` 执行。权限策略中的占位符需换成实际值。

   ```json
   {
     "Version": "1",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": "ecs:InvokeCommand",
         "Resource": [
           "acs:ecs:REGION:ACCOUNT:command/COMMAND_ID",
           "acs:ecs:REGION:ACCOUNT:instance/INSTANCE_ID"
         ],
         "Condition": {"StringEquals": {"ecs:CommandRunAs": ["annie-release"]}}
       },
       {
         "Effect": "Allow",
         "Action": "ecs:DescribeInvocationResults",
         "Resource": [
           "acs:ecs:REGION:ACCOUNT:command/COMMAND_ID",
           "acs:ecs:REGION:ACCOUNT:instance/INSTANCE_ID"
         ]
       }
     ]
   }
   ```

   [执行命令权限](https://www.alibabacloud.com/help/en/ecs/developer-reference/api-ecs-2014-05-26-invokecommand) · [查询执行结果权限](https://www.alibabacloud.com/help/en/ecs/developer-reference/api-ecs-2014-05-26-describeinvocationresults)

6. 在 GitHub `production` 环境添加以下变量。

   | 变量 | 值 |
   | --- | --- |
   | `ALIYUN_ECS_REGION_ID` | ECS 所在地域 ID |
   | `ALIYUN_ECS_INSTANCE_ID` | 现有生产 ECS 实例 ID |
   | `ALIYUN_FRONTEND_COMMAND_ID` | 第 3 步保存的云助手命令 ID |
   | `ALIYUN_OIDC_PROVIDER_ARN` | 第 4 步的 OIDC 身份提供商 ARN |
   | `ALIYUN_FRONTEND_ROLE_ARN` | 第 4 步的 RAM 角色 ARN |

7. 首个构建完成后，从 ECS 核实指定 GHCR 摘要可拉取。若包为私有，由 ECS 上实际执行 Docker 的账号使用有包读取权限的 classic PAT 登入 `ghcr.io`，把令牌交给 `docker login --password-stdin`。

   [GHCR 认证与包权限](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)

## 发布和回滚

- 首次发布前，在 **Actions → Deploy frontend to ECS → Run workflow** 选择 `main`，保留默认值 `preflight`。GitHub 会获取阿里云临时凭证，并使用云助手 `DryRun` 检查请求参数、实例环境和命令权限。通过时，运行摘要会显示预检请求 ID。[云助手预检说明](https://help.aliyun.com/zh/ecs/developer-reference/api-ecs-2014-05-26-invokecommand)
- 手动指定版本时打开 **Actions → Deploy frontend to ECS → Run workflow**，选择 `main`，填入构建摘要中 `@` 后的 `sha256:…`。运行摘要保留摘要和云助手执行 ID，运行日志只显示执行状态和退出码，详细输出可在云助手查看。
- 回滚时在同一入口输入 `rollback`，恢复 ECS 保存的上一个前端镜像。需要指定更早版本时，直接填入该版本的已知摘要。
- 若 GitHub 等待超时，使用运行摘要中的执行 ID 在云助手确认实际状态，再决定是否重试。取消 GitHub 运行后，也应检查已提交的云助手任务状态。

ECS 只替换 Compose 项目 `annie-website` 中的 `frontend` 服务。发布脚本验证容器镜像 ID、本机健康接口，以及本机与公网 HTTPS 返回的构建入口和资源内容。验证失败时会尝试恢复发布前的镜像。保留部署主机上的 `.frontend-deploy` 记录和本地回滚镜像标签，整机操作与前端发布应错开。
