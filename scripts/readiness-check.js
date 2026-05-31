const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

const requiredFiles = [
  "index.html",
  "styles.css",
  "script.js",
  "server.js",
  "data.json",
  "Dockerfile",
  "docker-compose.yml",
  "render.yaml",
  "README.md",
  "PUBLIC_DEPLOY.md",
  "FILES_AND_PRINCIPLES.md",
  "scripts/smoke-test.js",
  "scripts/download-cloudflared.cmd",
  "scripts/public-tunnel.cmd"
];

const checks = [];

function file(filePath) {
  return fs.readFileSync(path.join(root, filePath), "utf8");
}

function check(name, passed, detail) {
  checks.push({ name, passed, detail });
}

for (const item of requiredFiles) {
  check(`存在文件 ${item}`, fs.existsSync(path.join(root, item)), "部署或说明所需文件");
}

const server = file("server.js");
const render = file("render.yaml");
const compose = file("docker-compose.yml");
const readme = file("README.md");
const publicDeploy = file("PUBLIC_DEPLOY.md");
const principles = file("FILES_AND_PRINCIPLES.md");

check("后端提供健康检查", server.includes("/api/health"), "Render 等平台可检测服务是否存活");
check("后端支持持久化数据路径", server.includes("process.env.DATA_FILE"), "部署平台可把数据写入持久磁盘");
check("后端支持持久化上传路径", server.includes("process.env.UPLOAD_DIR"), "上传媒体不会随容器重建丢失");
check("后端限制静态公开范围", server.includes("publicFiles") && server.includes("startsWith(\"/uploads/\")"), "避免直接暴露 data.json 和服务端代码");
check("Render 配置包含 Docker 运行时", render.includes("runtime: docker"), "Render 可按 Dockerfile 构建");
check("Render 配置包含持久磁盘", render.includes("disk:") && render.includes("mountPath: /app/data"), "跨重启保留动态和上传");
check("Docker Compose 配置包含 volume", compose.includes("volumes:") && compose.includes("daily-isle-data"), "VPS 部署可保留数据");
check("README 指向公网部署说明", readme.includes("PUBLIC_DEPLOY.md"), "用户能找到跨网络部署步骤");
check("README 指向文件原理说明", readme.includes("FILES_AND_PRINCIPLES.md"), "用户能找到文件用途和原理");
check("公网部署文档包含长期方案", publicDeploy.includes("Render") && publicDeploy.includes("VPS"), "不同网络长期访问路径");
check("公网部署文档包含临时方案", publicDeploy.includes("Cloudflare Tunnel"), "不用服务器也能临时分享");
check("临时公网脚本支持本地工具目录", file("scripts/public-tunnel.cmd").includes(".tools\\cloudflared.exe"), "下载后不用配置 PATH 也能运行");
check("原理文档解释发布流程", principles.includes("一条动态从发布到别人看见的过程"), "用户能理解核心数据流");

let failed = 0;
for (const item of checks) {
  const mark = item.passed ? "PASS" : "FAIL";
  console.log(`${mark} ${item.name} - ${item.detail}`);
  if (!item.passed) failed += 1;
}

if (failed) {
  console.error(`\n${failed} 项部署准备检查未通过。`);
  process.exit(1);
}

console.log("\n部署准备检查通过。");
