# 文件用途和网站原理

## 整体结构

这个项目是一个小型全栈网站：

- 浏览器打开 `index.html`，加载 `styles.css` 和 `script.js`。
- `script.js` 调用后端接口，例如 `/api/posts`。
- `server.js` 接收请求，读取或修改 `data.json`。
- 用户上传的图片或视频保存到 `uploads/`。
- 多个访问者访问同一个公网地址时，会看到同一份数据。

## 文件说明

### `index.html`

网页骨架。它负责放置页面上的主要区域：

- 左侧导航
- 发布入口
- 内容信息流容器
- 话题区域
- 互动区域
- 发布弹窗

它本身不保存动态内容。真正的动态列表由 `script.js` 从后端读取后填进去。

### `styles.css`

页面样式。它负责网站看起来是什么样：

- 清新日记风配色
- 三栏布局
- 动态卡片
- 发布弹窗
- 评论输入框
- 手机屏幕自适应

它只控制视觉，不负责数据。

### `script.js`

前端交互逻辑。它运行在用户浏览器里，负责：

- 给每个访问者生成一个本地用户 ID
- 拉取动态列表
- 渲染文字、图片、视频动态
- 发布新动态
- 点赞和取消点赞
- 发送评论
- 根据服务器事件自动刷新页面

关键原理是浏览器用 `fetch()` 请求后端接口。比如点赞时，它会请求：

```text
POST /api/posts/某条动态ID/like
```

后端修改数据后，前端重新拉取最新动态。

### `server.js`

后端服务器，是这个网站“真正能互动”的核心。

它使用 Node.js 内置模块，不依赖第三方包，主要做四件事：

1. 提供静态页面资源，例如 `index.html`、`styles.css`、`script.js`、`assets/`、`uploads/`。
2. 提供 API 接口，例如读取动态、发布动态、点赞、评论。
3. 保存数据到 `data.json`。
4. 保存上传文件到 `uploads/`。

主要接口：

```text
GET  /api/health
GET  /api/posts
POST /api/posts
POST /api/posts/:id/like
POST /api/posts/:id/comments
GET  /api/events
```

`/api/events` 使用 Server-Sent Events。简单理解就是：有人发布、点赞、评论后，服务器通知打开着网页的浏览器刷新数据。

### `data.json`

网站的数据文件。现在保存的是：

- 动态 ID
- 作者昵称
- 标题
- 正文
- 话题
- 媒体地址
- 点赞用户
- 评论列表
- 发布时间

这个文件就是当前轻量版的“数据库”。小范围使用可以，正式大规模使用建议换成 SQLite 或 PostgreSQL。

### `uploads/`

用户上传的照片和视频目录。

前端发布时选择文件，后端会把文件保存进这里，然后在动态里记录文件路径，例如：

```text
uploads/1710000000000-a1b2c3d4e5f6.jpg
```

浏览器看到这条动态时，再从这个路径加载图片或视频。

### `assets/`

项目自带的默认素材：

- 示例头像
- 示例动态图片

这些文件不是用户上传的内容，是网站初始界面和种子数据用的。

### `package.json`

Node 项目的说明文件。里面定义了两个命令：

```bash
npm start
npm test
```

`npm start` 启动网站。

`npm test` 运行接口测试。

### `scripts/smoke-test.js`

自动验证脚本。它会临时启动一个独立测试服务器，检查：

- 能不能读取动态
- 能不能发布动态
- 能不能上传图片
- 能不能点赞
- 能不能评论

测试数据放在临时目录，不会污染正式的 `data.json`。

### `scripts/readiness-check.js`

部署前自检脚本。它不会启动真实公网服务，而是检查项目是否已经具备跨网络部署所需的关键条件：

- Dockerfile 是否存在
- Render 配置是否存在
- 持久化数据路径是否配置
- 健康检查接口是否存在
- 是否保护了 `data.json`
- 部署说明和原理说明是否存在

### `scripts/public-tunnel.cmd`

Windows 临时公网分享脚本。它依赖本机已经安装 `node` 和 `cloudflared`。

运行后它会：

1. 启动本地网站。
2. 检查 `/api/health` 是否正常。
3. 启动 Cloudflare Tunnel。
4. 在终端输出一个可以发给外网朋友的临时 HTTPS 地址。

这种方式适合演示和短期试用，不适合长期正式运营。

### `scripts/download-cloudflared.cmd`

Windows 下载辅助脚本。它会把 Cloudflare Tunnel 下载到 `.tools/cloudflared.exe`。如果下载失败，脚本会显示官方下载地址，你可以手动下载后放到同一位置。

`.tools/` 被 `.gitignore` 忽略，因为它是本机工具目录，不应该提交到代码仓库。

### `Dockerfile`

Docker 部署配置。它告诉服务器平台怎么把这个项目打包成容器：

1. 使用 Node 镜像。
2. 复制项目文件。
3. 暴露 `3000` 端口。
4. 执行 `node server.js`。

Render、VPS、Docker Compose 都可以使用它。

### `docker-compose.yml`

给 VPS 或本机 Docker 使用的一键运行配置。

它做了三件重要的事：

- 把容器的 `3000` 端口映射到服务器的 `3000` 端口。
- 设置 `DATA_FILE` 和 `UPLOAD_DIR`。
- 使用 Docker volume 保存数据，避免容器重建后内容丢失。

### `render.yaml`

Render 平台部署配置。它让 Render 知道：

- 这是一个 Docker Web Service。
- 健康检查地址是 `/api/health`。
- 数据文件放在 `/app/data/data.json`。
- 上传文件放在 `/app/data/uploads`。
- `/app/data` 是持久磁盘。

### `PUBLIC_DEPLOY.md`

公网访问说明。它解释不同网络访问时该怎么部署，包括：

- Render
- VPS / Docker Compose
- Cloudflare Tunnel 临时链接
- 部署前自检

### `.gitignore`

告诉 Git 哪些文件不要提交。

例如：

- `node_modules/`
- 临时测试目录
- 日志文件
- 用户上传文件

这样可以避免把大量上传内容或临时文件误传到代码仓库。

### `README.md`

项目说明。里面放了最常用的运行、验证、部署入口。

## 一条动态从发布到别人看见的过程

1. 用户打开网页。
2. 浏览器加载 `index.html`、`styles.css`、`script.js`。
3. `script.js` 请求 `GET /api/posts`。
4. `server.js` 从 `data.json` 读取动态并返回。
5. 用户点击发布，浏览器把文字和文件发送到 `POST /api/posts`。
6. `server.js` 保存上传文件，把动态写入 `data.json`。
7. `server.js` 通过 `/api/events` 通知其他在线浏览器。
8. 其他人的页面自动刷新，看到新动态。

## 点赞和评论的原理

每个浏览器第一次打开网站时，会生成一个本地用户 ID，保存在浏览器的 `localStorage` 中。

点赞时，后端把这个用户 ID 放进动态的 `likes` 数组里。再次点赞时，如果发现数组里已经有这个 ID，就移除它，这就是取消点赞。

评论时，后端把评论内容追加进动态的 `comments` 数组。

## 为什么本地不能直接给外网访问

`localhost` 只代表你自己的电脑。别人电脑上的 `localhost` 是别人自己的电脑，不是你的电脑。

所以跨网络访问必须要有一个公网入口：

- 云平台给你的公网域名
- 服务器公网 IP
- 内网穿透生成的临时公网地址

这就是为什么项目里新增了 `Dockerfile`、`docker-compose.yml` 和 `render.yaml`。
