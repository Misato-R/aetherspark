# 部署（云服务器）

把 `server/index.mjs` 跑在一台 Linux 服务器上：Node 服务不对外开端口，由 Caddy 反代并自动申请 HTTPS 证书。

## 服务器目录（/opt/aether）

```
server/index.mjs        由 deploy.ps1 上传
deploy/compose.yml      由 deploy.ps1 上传
deploy/Caddyfile
deploy/backup.sh
.env                    SITE_HOST=<域名；多个用逗号隔开并加引号，如 "app.example.com, 1-2-3-4.sslip.io">，可选 CLAUDE_MODEL=...
secrets.env             ANTHROPIC_API_KEY=...（chmod 600，只在服务器上，不进仓库）
data/aetherspark.db     数据库（容器内 /data）
backups/                每日备份，保留 7 天
```

## 线上开关（compose.yml 里设置，本机开发不受影响）

- `AI_REQUIRE_AUTH=1`：`/v1/messages` 必须带登录 token（`Authorization: Bearer <token>`），否则 401。
  限流：`/api/register` 和 `/api/login` 每 IP 20 次/小时，全站每天最多 300 个新账号。超出返回 429。
- AI 额度（index.mjs 里有默认值，可在 compose.yml 的 environment 里覆盖）：每用户 15 次/10 分钟（`AI_USER_10MIN`）、80 次/天（`AI_USER_DAY`），全站 2000 次/天（`AI_GLOBAL_DAY`），单次回复最多 2000 tokens（`AI_MAX_TOKENS`），单次请求最多 60000 字符（`AI_MAX_BODY`）。按天的计数存在数据库 `ai_usage` 表（UTC 日期），重启不清零。超出返回 429，app 自动改用预设台词。
- 建议同时在 Anthropic Console 给这把 key 设每月花费上限，作为最后一道保险。
- `DATA_DIR=/data`：数据库位置。

## 首次准备

1. 装 Docker（含 compose 插件）和 sqlite3，把登录用户加入 docker 组。
2. 云厂商防火墙放行 TCP 80、443（证书签发需要 80）。
3. 在服务器写好 `/opt/aether/.env` 和 `/opt/aether/secrets.env`。
4. crontab：`0 4 * * * /opt/aether/deploy/backup.sh >> /opt/aether/backups/backup.log 2>&1`

## 更新代码

```powershell
.\deploy\deploy.ps1 -Server ubuntu@<服务器IP> -Key <私钥路径>
```

查看日志：`cd /opt/aether/deploy && docker compose --env-file /opt/aether/.env logs -f`
