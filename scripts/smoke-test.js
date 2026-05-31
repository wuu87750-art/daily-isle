const fsp = require("node:fs/promises");
const path = require("node:path");

const tmpDir = path.join(process.cwd(), ".tmp-smoke");
const port = 3123;
const base = `http://127.0.0.1:${port}`;
let server;

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `HTTP ${response.status}`);
  }
  return payload;
}

async function main() {
  await fsp.rm(tmpDir, { recursive: true, force: true });
  await fsp.mkdir(tmpDir, { recursive: true });
  await fsp.copyFile("data.json", path.join(tmpDir, "data.json"));

  process.env.PORT = String(port);
  process.env.DATA_FILE = path.join(tmpDir, "data.json");
  process.env.UPLOAD_DIR = path.join(tmpDir, "uploads");

  const app = require("../server.js");
  server = await app.startServer("127.0.0.1");

  const before = await requestJson(`${base}/api/posts?viewerId=smoke-user`);
  const form = new FormData();
  form.set("authorId", "smoke-user");
  form.set("authorName", "测试用户");
  form.set("title", "接口测试动态");
  form.set("content", "这是一条自动验证后会清理的测试动态。");
  form.set("topic", "接口测试");
  form.set(
    "media",
    new Blob(
      [
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><rect width='10' height='10' fill='#6a9f7b'/></svg>"
      ],
      { type: "image/svg+xml" }
    ),
    "smoke.svg"
  );

  const created = await requestJson(`${base}/api/posts`, {
    method: "POST",
    body: form
  });

  await requestJson(`${base}/api/posts/${created.post.id}/like`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ viewerId: "smoke-user" })
  });

  await requestJson(`${base}/api/posts/${created.post.id}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      authorId: "smoke-user",
      authorName: "测试用户",
      content: "评论接口正常。"
    })
  });

  const after = await requestJson(`${base}/api/posts?viewerId=smoke-user`);
  const post = after.posts.find((item) => item.id === created.post.id);

  if (!post || post.likeCount !== 1 || post.commentCount !== 1 || post.mediaType !== "image") {
    throw new Error("接口验证失败。");
  }

  console.log(
    JSON.stringify({
      before: before.posts.length,
      after: after.posts.length,
      created: post.title,
      likes: post.likeCount,
      comments: post.commentCount,
      mediaType: post.mediaType
    })
  );
}

main()
  .then(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await fsp.rm(tmpDir, { recursive: true, force: true });
  })
  .catch(async (error) => {
    console.error(error);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await fsp.rm(tmpDir, { recursive: true, force: true });
    process.exit(1);
  });
