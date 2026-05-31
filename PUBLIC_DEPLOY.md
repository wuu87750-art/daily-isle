# 不同网络访问部署指南

这个网站已经是“前端 + 后端 + 本地数据持久化”的完整小应用。别人和你不在同一个网络时，不能直接访问你电脑上的 `localhost`，必须满足下面任意一种条件：

- 把项目部署到公网服务器或云平台，得到一个 `https://...` 网址。
- 在你的电脑上运行内网穿透工具，临时生成一个公网网址转发到本机 `3000` 端口。

## 推荐方案一：Render 公网部署

适合：想长期发给别人访问，不想自己买服务器。

### 1. 准备代码仓库

把当前文件夹作为一个 Git 仓库上传到 GitHub。项目里已经准备好 Render 会读取的 `render.yaml` 和 Docker 会读取的 `Dockerfile`。

```bash
git init
git add .
git commit -m "Build daily sharing community"
```

然后在 GitHub 新建一个仓库，把代码推上去。

### 2. 在 Render 创建服务

1. 登录 Render。
2. 新建 Blueprint 或 Web Service。
3. 选择刚才的 GitHub 仓库。
4. 如果用 Blueprint，Render 会读取 `render.yaml`。
5. 部署完成后，Render 会给你一个类似 `https://daily-isle.onrender.com` 的公网地址。

### 3. 数据为什么不会丢

`render.yaml` 里配置了磁盘：

```yaml
disk:
  name: daily-isle-data
  mountPath: /app/data
  sizeGB: 1
```

同时设置：

```yaml
DATA_FILE=/app/data/data.json
UPLOAD_DIR=/app/data/uploads
```

意思是：动态数据和上传文件都放到 `/app/data` 这个持久磁盘里。服务重启后，用户发过的内容还在。

## 推荐方案二：VPS 或云服务器部署

适合：你有自己的服务器，想更自由。

服务器需要安装 Docker 和 Docker Compose。上传项目后，在项目目录运行：

```bash
docker compose up -d --build
```

然后开放服务器的 `3000` 端口，别人访问：

```text
http://服务器公网IP:3000
```

如果你有域名，可以把域名解析到服务器，再用 Nginx 或 Caddy 做 HTTPS 反向代理。

## 临时方案：Cloudflare Tunnel

适合：只是临时发给朋友试用，不想现在部署服务器。

本机运行网站：

```bash
npm start
```

然后安装并运行 Cloudflare Tunnel：

```bash
cloudflared tunnel --url http://localhost:3000
```

它会生成一个临时的 `https://...trycloudflare.com` 地址。你把这个地址发给别人，不同网络的人也可以访问你的本机网站。

注意：这种方式依赖你的电脑一直开着，命令窗口不能关，网络断开后地址可能失效。

如果你在 Windows 上已经安装了 `node` 和 `cloudflared`，也可以直接运行项目里的脚本：

```bat
scripts\public-tunnel.cmd
```

这个脚本会先启动本地网站，再启动 Cloudflare Tunnel。终端里出现的 `https://...trycloudflare.com` 就是可以发给外网朋友的临时地址。

如果没有安装 `cloudflared`，可以先运行：

```bat
scripts\download-cloudflared.cmd
```

或者手动下载官方 Windows 版本，并保存到：

```text
.tools\cloudflared.exe
```

下载地址：

```text
https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
```

## 三种方式怎么选

- 长期使用：Render 或 VPS。
- 临时演示：Cloudflare Tunnel。
- 只给同 Wi-Fi 的人用：本机 `npm start` 后发局域网 IP。

## 重要提醒

现在这个版本是轻量社区原型，适合朋友之间、小范围试用。它还没有账号密码、内容审核、管理员后台和数据库并发锁。如果要公开给很多陌生人使用，下一步应该升级：

- 登录注册
- 管理员删除内容
- 图片和视频大小限制更细
- 数据库改为 SQLite/PostgreSQL
- HTTPS 和域名
- 基础防刷和频率限制

## 部署前自检

运行：

```bash
npm run check:deploy
```

如果没有 `npm`，也可以运行：

```bash
node scripts/readiness-check.js
```

它会检查公网部署相关文件、持久化配置、健康检查、静态文件保护和说明文档是否齐全。

## 参考文档

- Render Blueprint 配置： https://render.com/docs/blueprint-spec
- Render Persistent Disks： https://render.com/docs/disks
- Docker Compose： https://docs.docker.com/compose/
- Cloudflare Quick Tunnel： https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/
