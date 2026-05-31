const http = require("node:http");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const rootDir = __dirname;
const dataPath = process.env.DATA_FILE ? path.resolve(process.env.DATA_FILE) : path.join(rootDir, "data.json");
const uploadDir = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.join(rootDir, "uploads");
const port = Number(process.env.PORT || 3000);
const maxBodyBytes = 80 * 1024 * 1024;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime"
};

const clients = new Set();

async function ensureStorage() {
  await fsp.mkdir(path.dirname(dataPath), { recursive: true });
  await fsp.mkdir(uploadDir, { recursive: true });
  try {
    await fsp.access(dataPath);
  } catch {
    let seed = { posts: [] };
    try {
      const bundledData = await fsp.readFile(path.join(rootDir, "data.json"), "utf8");
      seed = JSON.parse(bundledData);
    } catch {
      seed = { posts: [] };
    }
    await writeData(seed);
  }
}

async function readData() {
  await ensureStorage();
  const raw = await fsp.readFile(dataPath, "utf8");
  return JSON.parse(raw);
}

async function writeData(data) {
  await fsp.writeFile(dataPath, JSON.stringify(data, null, 2), "utf8");
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function id(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function cleanText(value, fallback = "") {
  return String(value || fallback).trim().slice(0, 2000);
}

function publicPost(post, viewerId) {
  return {
    ...post,
    likedByMe: Array.isArray(post.likes) && post.likes.includes(viewerId),
    likeCount: Array.isArray(post.likes) ? post.likes.length : 0,
    commentCount: Array.isArray(post.comments) ? post.comments.length : 0
  };
}

function broadcast(type, payload) {
  const data = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    res.write(data);
  }
}

async function collectBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBodyBytes) {
      throw new Error("内容太大，请上传 80MB 以内的图片或视频。");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function parseJson(req) {
  const body = await collectBody(req);
  if (!body.length) return {};
  return JSON.parse(body.toString("utf8"));
}

function parseMultipart(req, body) {
  const contentType = req.headers["content-type"] || "";
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundaryMatch) throw new Error("缺少上传边界。");

  const boundary = Buffer.from(`--${boundaryMatch[1] || boundaryMatch[2]}`);
  const fields = {};
  let file = null;
  let cursor = body.indexOf(boundary);

  while (cursor !== -1) {
    let partStart = cursor + boundary.length;
    if (body.slice(partStart, partStart + 2).toString() === "--") break;
    if (body.slice(partStart, partStart + 2).toString() === "\r\n") partStart += 2;

    const headerEnd = body.indexOf(Buffer.from("\r\n\r\n"), partStart);
    if (headerEnd === -1) break;

    const headers = body.slice(partStart, headerEnd).toString("utf8");
    const nextBoundary = body.indexOf(boundary, headerEnd + 4);
    if (nextBoundary === -1) break;
    let partEnd = nextBoundary;
    if (body.slice(partEnd - 2, partEnd).toString() === "\r\n") partEnd -= 2;

    const content = body.slice(headerEnd + 4, partEnd);
    const name = headers.match(/name="([^"]+)"/)?.[1];
    const filename = headers.match(/filename="([^"]*)"/)?.[1];
    const mimeType = headers.match(/Content-Type:\s*([^\r\n]+)/i)?.[1] || "application/octet-stream";

    if (name && filename) {
      file = { field: name, filename, mimeType, content };
    } else if (name) {
      fields[name] = content.toString("utf8");
    }

    cursor = nextBoundary;
  }

  return { fields, file };
}

async function saveUpload(file) {
  if (!file || !file.filename || file.content.length === 0) return { mediaUrl: "", mediaType: "" };

  const isImage = file.mimeType.startsWith("image/");
  const isVideo = file.mimeType.startsWith("video/");
  if (!isImage && !isVideo) {
    throw new Error("只支持图片或视频文件。");
  }

  const extension = path.extname(file.filename).toLowerCase() || (isImage ? ".jpg" : ".mp4");
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${extension}`;
  await fsp.writeFile(path.join(uploadDir, safeName), file.content);
  return {
    mediaUrl: `uploads/${safeName}`,
    mediaType: isVideo ? "video" : "image"
  };
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/health") {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/posts") {
    const viewerId = url.searchParams.get("viewerId") || "";
    const data = await readData();
    const posts = data.posts
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((post) => publicPost(post, viewerId));
    sendJson(res, 200, { posts });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/posts") {
    const body = await collectBody(req);
    const { fields, file } = parseMultipart(req, body);
    const authorId = cleanText(fields.authorId, id("guest"));
    const authorName = cleanText(fields.authorName, "朋友").slice(0, 24);
    const title = cleanText(fields.title, "一条新的日常").slice(0, 80);
    const content = cleanText(fields.content);
    const topic = cleanText(fields.topic, "随手记录").replace(/^#/, "").slice(0, 24);

    if (!content && !file) {
      sendError(res, 400, "请写点文字，或上传一张图片/一段视频。");
      return;
    }

    const upload = await saveUpload(file);
    const data = await readData();
    const post = {
      id: id("post"),
      authorId,
      authorName,
      authorAvatar: "assets/avatar-me.svg",
      title,
      content,
      topic,
      mediaUrl: upload.mediaUrl,
      mediaType: upload.mediaType,
      createdAt: new Date().toISOString(),
      likes: [],
      comments: []
    };
    data.posts.unshift(post);
    await writeData(data);
    broadcast("posts", { changed: true });
    sendJson(res, 201, { post: publicPost(post, authorId) });
    return;
  }

  const likeMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/like$/);
  if (req.method === "POST" && likeMatch) {
    const payload = await parseJson(req);
    const viewerId = cleanText(payload.viewerId);
    if (!viewerId) {
      sendError(res, 400, "缺少用户标识。");
      return;
    }

    const data = await readData();
    const post = data.posts.find((item) => item.id === likeMatch[1]);
    if (!post) {
      sendError(res, 404, "动态不存在。");
      return;
    }

    post.likes = Array.isArray(post.likes) ? post.likes : [];
    const index = post.likes.indexOf(viewerId);
    if (index >= 0) post.likes.splice(index, 1);
    else post.likes.push(viewerId);

    await writeData(data);
    broadcast("posts", { changed: true });
    sendJson(res, 200, { post: publicPost(post, viewerId) });
    return;
  }

  const commentMatch = url.pathname.match(/^\/api\/posts\/([^/]+)\/comments$/);
  if (req.method === "POST" && commentMatch) {
    const payload = await parseJson(req);
    const authorId = cleanText(payload.authorId);
    const authorName = cleanText(payload.authorName, "朋友").slice(0, 24);
    const content = cleanText(payload.content).slice(0, 500);
    if (!authorId || !content) {
      sendError(res, 400, "评论内容不能为空。");
      return;
    }

    const data = await readData();
    const post = data.posts.find((item) => item.id === commentMatch[1]);
    if (!post) {
      sendError(res, 404, "动态不存在。");
      return;
    }

    const comment = {
      id: id("comment"),
      authorId,
      authorName,
      content,
      createdAt: new Date().toISOString()
    };
    post.comments = Array.isArray(post.comments) ? post.comments : [];
    post.comments.push(comment);
    await writeData(data);
    broadcast("posts", { changed: true });
    sendJson(res, 201, { comment, post: publicPost(post, authorId) });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    });
    res.write("event: hello\ndata: {}\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }

  sendError(res, 404, "接口不存在。");
}

async function serveStatic(req, res, url) {
  const requested = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const publicFiles = new Set(["/index.html", "/styles.css", "/script.js"]);
  const isPublicAsset = requested.startsWith("/assets/") || requested.startsWith("/uploads/");

  if (!publicFiles.has(requested) && !isPublicAsset) {
    sendError(res, 404, "文件不存在。");
    return;
  }

  const filePath = path.normalize(path.join(rootDir, requested));

  if (!filePath.startsWith(rootDir)) {
    sendError(res, 403, "无权访问。");
    return;
  }

  try {
    const stat = await fsp.stat(filePath);
    if (!stat.isFile()) {
      sendError(res, 404, "文件不存在。");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": mimeTypes[ext] || "application/octet-stream",
      "Content-Length": stat.size
    });
    fs.createReadStream(filePath).pipe(res);
  } catch {
    sendError(res, 404, "文件不存在。");
  }
}

async function route(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    await serveStatic(req, res, url);
  } catch (error) {
    sendError(res, 500, error.message || "服务器出错了。");
  }
}

async function startServer(host = "0.0.0.0") {
  await ensureStorage();
  const server = http.createServer(route);
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      console.log(`日常屿已启动: http://localhost:${port}`);
      console.log(`同一局域网设备可访问: http://你的电脑IP:${port}`);
      resolve(server);
    });
  });
}

if (require.main === module) {
  let runningServer;
  startServer()
    .then((server) => {
      runningServer = server;
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { startServer };
