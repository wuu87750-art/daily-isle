const state = {
  posts: [],
  filter: "all",
  user: getUser()
};

const modal = document.querySelector("#composerModal");
const openButtons = [
  document.querySelector("#openComposer"),
  document.querySelector(".sidebar .publish-button"),
  ...document.querySelectorAll(".composer-actions button")
].filter(Boolean);
const closeButtons = document.querySelectorAll("[data-close]");
const segmentButtons = document.querySelectorAll(".segment-control button");
const feedGrid = document.querySelector("#feedGrid");
const topicList = document.querySelector("#topicList");
const activityList = document.querySelector("#activityList");
const postForm = document.querySelector("#postForm");
const formStatus = document.querySelector("#formStatus");
const refreshButton = document.querySelector("#refreshFeed");
const mediaFile = document.querySelector("#mediaFile");
const fileName = document.querySelector("#fileName");
const profileName = document.querySelector("#profileName");
const profileStatus = document.querySelector("#profileStatus");

function getUser() {
  const saved = localStorage.getItem("daily-isle-user");
  if (saved) return JSON.parse(saved);

  const user = {
    id: crypto.randomUUID(),
    name: `朋友${Math.floor(1000 + Math.random() * 9000)}`
  };
  localStorage.setItem("daily-isle-user", JSON.stringify(user));
  return user;
}

function saveUser() {
  localStorage.setItem("daily-isle-user", JSON.stringify(state.user));
  profileName.textContent = state.user.name;
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function timeAgo(dateString) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(dateString).getTime()) / 1000));
  if (seconds < 60) return "刚刚";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return new Date(dateString).toLocaleDateString("zh-CN");
}

function openComposer() {
  postForm.authorName.value = state.user.name;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  postForm.content.focus();
}

function closeComposer() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  formStatus.textContent = "";
}

async function api(path, options = {}) {
  const response = await fetch(path, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "请求失败，请稍后再试。");
  }
  return payload;
}

async function loadPosts() {
  profileStatus.textContent = "正在同步动态";
  const payload = await api(`/api/posts?viewerId=${encodeURIComponent(state.user.id)}`);
  state.posts = payload.posts;
  profileStatus.textContent = `${state.posts.length} 条公开日常`;
  render();
}

function visiblePosts() {
  if (state.filter === "media") {
    return state.posts.filter((post) => post.mediaUrl);
  }
  if (state.filter === "text") {
    return state.posts.filter((post) => !post.mediaUrl);
  }
  return state.posts;
}

function render() {
  renderPosts();
  renderTopics();
  renderActivities();
}

function renderPosts() {
  const posts = visiblePosts();
  if (!posts.length) {
    feedGrid.innerHTML = `
      <article class="post-card loading-card">
        <div class="post-body">
          <h2>这里还没有内容</h2>
          <p>发布第一条日常，别人刷新页面后就能看到并和你互动。</p>
        </div>
      </article>
    `;
    return;
  }

  feedGrid.innerHTML = posts.map((post, index) => renderPost(post, index)).join("");
}

function renderPost(post, index) {
  const hasMedia = Boolean(post.mediaUrl);
  const wide = index === 0 && hasMedia ? " wide" : "";
  const textOnly = hasMedia ? "" : " text-only";
  const media = hasMedia ? renderMedia(post) : "";
  const comments = (post.comments || []).slice(-3).map(renderComment).join("");

  return `
    <article class="post-card${wide}${textOnly}" data-post-id="${escapeHtml(post.id)}">
      ${media}
      <div class="post-body">
        <div class="post-author">
          <img src="${escapeHtml(post.authorAvatar || "assets/avatar-me.svg")}" alt="${escapeHtml(post.authorName)}头像" />
          <div>
            <strong>${escapeHtml(post.authorName)}</strong>
            <span>${timeAgo(post.createdAt)} · #${escapeHtml(post.topic || "随手记录")}</span>
          </div>
        </div>
        <h2>${escapeHtml(post.title || "一条新的日常")}</h2>
        <p>${escapeHtml(post.content || "分享了一段生活片刻。")}</p>
        <div class="post-actions">
          <button class="like-button ${post.likedByMe ? "liked" : ""}" type="button" data-action="like" data-post-id="${escapeHtml(post.id)}">
            ${post.likedByMe ? "♥" : "♡"} <span>${post.likeCount || 0}</span>
          </button>
          <button type="button" data-action="focus-comment" data-post-id="${escapeHtml(post.id)}">评论 ${post.commentCount || 0}</button>
        </div>
        <div class="comment-list">
          ${comments || "<span>还没有评论，来聊第一句。</span>"}
        </div>
        <form class="comment-form" data-post-id="${escapeHtml(post.id)}">
          <input name="content" maxlength="500" placeholder="写下你的回应" />
          <button type="submit">发送</button>
        </form>
      </div>
    </article>
  `;
}

function renderMedia(post) {
  if (post.mediaType === "video") {
    return `
      <div class="video-preview">
        <video class="post-media" src="${escapeHtml(post.mediaUrl)}" controls playsinline></video>
      </div>
    `;
  }
  return `<img class="post-media" src="${escapeHtml(post.mediaUrl)}" alt="${escapeHtml(post.title || "日常图片")}" />`;
}

function renderComment(comment) {
  return `
    <p>
      <strong>${escapeHtml(comment.authorName)}</strong>
      ${escapeHtml(comment.content)}
    </p>
  `;
}

function renderTopics() {
  const counts = new Map();
  state.posts.forEach((post) => {
    const topic = post.topic || "随手记录";
    counts.set(topic, (counts.get(topic) || 0) + 1);
  });

  topicList.innerHTML = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([topic, count]) => `<a href="#"><span>#${escapeHtml(topic)}</span><strong>${count}</strong></a>`)
    .join("");
}

function renderActivities() {
  const activities = [];
  state.posts.slice(0, 5).forEach((post) => {
    if (post.commentCount) {
      const latest = post.comments[post.comments.length - 1];
      activities.push(`<p><strong>${escapeHtml(latest.authorName)}</strong> 评论了「${escapeHtml(post.title)}」：${escapeHtml(latest.content)}</p>`);
    } else if (post.likeCount) {
      activities.push(`<p><strong>${escapeHtml(post.authorName)}</strong> 的日常收到了 ${post.likeCount} 个喜欢。</p>`);
    } else {
      activities.push(`<p><strong>${escapeHtml(post.authorName)}</strong> 发布了「${escapeHtml(post.title)}」。</p>`);
    }
  });

  activityList.innerHTML = activities.join("") || "<p>发布或评论后，最新互动会出现在这里。</p>";
}

async function submitPost(event) {
  event.preventDefault();
  formStatus.textContent = "正在发布...";
  const formData = new FormData(postForm);
  const authorName = formData.get("authorName") || state.user.name;
  state.user.name = String(authorName).trim() || state.user.name;
  saveUser();
  formData.set("authorId", state.user.id);
  formData.set("authorName", state.user.name);

  try {
    await api("/api/posts", {
      method: "POST",
      body: formData
    });
    postForm.reset();
    fileName.textContent = "未选择文件";
    closeComposer();
    await loadPosts();
  } catch (error) {
    formStatus.textContent = error.message;
  }
}

async function toggleLike(postId) {
  await api(`/api/posts/${encodeURIComponent(postId)}/like`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ viewerId: state.user.id })
  });
  await loadPosts();
}

async function submitComment(event) {
  event.preventDefault();
  const form = event.target;
  const content = form.content.value.trim();
  const postId = form.dataset.postId;
  if (!content) return;

  form.querySelector("button").disabled = true;
  try {
    await api(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        authorId: state.user.id,
        authorName: state.user.name,
        content
      })
    });
    form.reset();
    await loadPosts();
  } finally {
    form.querySelector("button").disabled = false;
  }
}

openButtons.forEach((button) => {
  button.addEventListener("click", openComposer);
});

closeButtons.forEach((button) => {
  button.addEventListener("click", closeComposer);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && modal.classList.contains("open")) {
    closeComposer();
  }
});

segmentButtons.forEach((button) => {
  button.addEventListener("click", () => {
    segmentButtons.forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    state.filter = button.dataset.filter;
    renderPosts();
  });
});

feedGrid.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.action === "like") {
    toggleLike(button.dataset.postId).catch((error) => alert(error.message));
  }

  if (button.dataset.action === "focus-comment") {
    const card = button.closest(".post-card");
    card.querySelector(".comment-form input").focus();
  }
});

feedGrid.addEventListener("submit", (event) => {
  if (event.target.matches(".comment-form")) {
    submitComment(event).catch((error) => alert(error.message));
  }
});

postForm.addEventListener("submit", submitPost);

refreshButton.addEventListener("click", () => {
  loadPosts().catch((error) => {
    profileStatus.textContent = error.message;
  });
});

mediaFile.addEventListener("change", () => {
  fileName.textContent = mediaFile.files[0]?.name || "未选择文件";
});

if ("EventSource" in window) {
  const events = new EventSource("/api/events");
  events.addEventListener("posts", () => {
    loadPosts().catch(() => {});
  });
}

saveUser();
loadPosts().catch((error) => {
  feedGrid.innerHTML = `
    <article class="post-card loading-card">
      <div class="post-body">
        <h2>暂时连不上服务器</h2>
        <p>${escapeHtml(error.message)}</p>
      </div>
    </article>
  `;
  profileStatus.textContent = "连接失败";
});
