# 日常屿

一个可以真实互动的日常分享小站，支持文字、照片、视频、点赞和评论。数据会保存在服务器本地的 `data.json`，上传文件会保存到 `uploads/`。

## 本地运行

```bash
npm start
```

如果你的环境没有 `npm`，也可以直接运行：

```bash
node server.js
```

打开：

```text
http://localhost:3000
```

## 发给别人互动

如果对方和你在同一个局域网，例如同一个 Wi-Fi，把服务器运行起来后，让对方访问：

```text
http://你的电脑IP:3000
```

如果要让不在同一个网络的人访问，需要把这个项目部署到公网服务器，或者使用内网穿透工具把 `3000` 端口暴露出去。部署到服务器时入口命令仍然是：

```bash
npm start
```

详细步骤看 [PUBLIC_DEPLOY.md](PUBLIC_DEPLOY.md)。
每个文件的用途和原理看 [FILES_AND_PRINCIPLES.md](FILES_AND_PRINCIPLES.md)。

临时公网演示可以先下载 Cloudflare Tunnel：

```bat
scripts\download-cloudflared.cmd
scripts\public-tunnel.cmd
```

也可以用 Docker 部署：

```powershell
docker build -t daily-isle .
docker run -p 3000:3000 `
  -e DATA_FILE=/app/data/data.json `
  -e UPLOAD_DIR=/app/uploads `
  -v daily-isle-data:/app/data `
  -v daily-isle-uploads:/app/uploads `
  daily-isle
```

## 已有功能

- 发布文字日常
- 上传图片或视频
- 所有人共享同一份动态数据
- 点赞和取消点赞
- 评论互动
- 话题统计
- 最新互动侧栏
- 页面通过实时事件自动刷新

## 验证

```bash
npm test
npm run check:deploy
```

或者：

```bash
node scripts/smoke-test.js
node scripts/readiness-check.js
```

测试会临时启动一份独立数据的服务，验证读取动态、发布带图片的动态、点赞和评论，不会污染正式的 `data.json`。
