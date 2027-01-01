"use strict";

// ---------- view switching ----------
const views = document.querySelectorAll(".view");
function go(name) {
  views.forEach((v) => v.classList.toggle("hidden", v.id !== "view-" + name));
  window.scrollTo(0, 0);
}
document.querySelectorAll("[data-go]").forEach((el) =>
  el.addEventListener("click", () => go(el.dataset.go)),
);

const $ = (id) => document.getElementById(id);
const NEXT_NUMBER = 81; // preview only; real number is set when published

// ---------- state ----------
const state = {
  page: 0,
  photo: null, // { dataUrl, x, y, scale } x/y in % of preview size
};

// ---------- live preview ----------
function formValues() {
  const identity =
    document.querySelector('input[name="identity"]:checked')?.value || "";
  return {
    identity,
    title: $("f-title").value.trim(),
    body: $("f-body").value.trim(),
    threads: document.querySelector('input[name="threads"]:checked')?.value === "yes",
  };
}

function previewPages() {
  const { body } = formValues();
  const pages = ["cover"];
  if (body) pages.push("body");
  pages.push("identity");
  return pages;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // textContent = XSS-safe
  return node;
}

function foot() {
  const wrap = el("div", "foot");
  wrap.append(el("div", "foot-logo", "SJACS SECRETS"));
  wrap.append(el("div", "foot-handle", "@sjacs._.secrets"));
  return wrap;
}

function renderPreview() {
  const pages = previewPages();
  state.page = Math.min(state.page, pages.length - 1);
  const kind = pages[state.page];
  const { identity, title, body } = formValues();
  const box = $("preview");
  box.replaceChildren();
  box.classList.toggle("identity-page", kind === "identity");

  if (kind === "cover" && state.photo) {
    const img = el("img", "photo");
    img.src = state.photo.dataUrl;
    img.alt = "相片封面";
    img.draggable = false;
    img.style.transform =
      `translate(${state.photo.x}%, ${state.photo.y}%) scale(${state.photo.scale})`;
    box.append(img);
  } else if (kind === "cover" || kind === "body") {
    const pill = el("div", "pill");
    if (kind === "cover") {
      const num = el("span", "num", "#" + String(NEXT_NUMBER).padStart(3, "0"));
      pill.append(num, document.createTextNode(" " + (title || "標題")));
    } else {
      pill.textContent = body;
    }
    box.append(pill, foot());
  } else {
    // identity page: white form cards on lavender
    const cards = el("div", "id-cards");
    const card1 = el("div", "id-card");
    const h1 = el("h4", "", "身份係咩？ ");
    h1.append(el("span", "req", "*"));
    card1.append(h1);
    for (const opt of ["Form 1 ~ 3", "Form 4 ~ 6", "Staff"]) {
      const row = el("div", "id-option" + (opt === identity ? " chosen" : ""));
      row.append(el("span", "radio", opt === identity ? "✓" : ""));
      row.append(el("span", "", opt));
      card1.append(row);
    }
    const card2 = el("div", "id-card");
    const h2 = el("h4", "", "標題 ");
    h2.append(el("span", "req", "*"));
    card2.append(h2, el("div", "id-title", title || "標題"));
    cards.append(card1, card2);
    box.append(cards);
  }

  const labels = { cover: "封面", body: "內文", identity: "身份" };
  $("page-label").textContent =
    `${labels[kind]} ${state.page + 1} / ${pages.length}`;
  const showPhotoTools = kind === "cover" && !!state.photo;
  $("photo-hint").hidden = !showPhotoTools;
  $("zoom-row").hidden = !showPhotoTools;
}

$("prev-page").addEventListener("click", () => {
  state.page = Math.max(0, state.page - 1);
  renderPreview();
});
$("next-page").addEventListener("click", () => {
  state.page = Math.min(previewPages().length - 1, state.page + 1);
  renderPreview();
});

// swipe on preview
let touchX = null;
$("preview").addEventListener("touchstart", (e) => {
  touchX = e.touches[0].clientX;
}, { passive: true });
$("preview").addEventListener("touchend", (e) => {
  if (touchX === null || state.photoDragged) return;
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 45) {
    state.page += dx < 0 ? 1 : -1;
    state.page = Math.max(0, Math.min(previewPages().length - 1, state.page));
    renderPreview();
  }
  touchX = null;
}, { passive: true });

document.querySelectorAll("#submit-form input, #submit-form textarea")
  .forEach((input) => input.addEventListener("input", renderPreview));
renderPreview();

// ---------- photo upload: compress client-side, drag + zoom ----------
$("f-photo").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const dataUrl = await compressImage(file);
    state.photo = { dataUrl, x: 0, y: 0, scale: 1 };
    $("photo-zoom").value = "1";
    $("remove-photo").classList.remove("hidden");
    state.page = 0;
    renderPreview();
  } catch {
    $("submit-error").textContent = "讀不到這張相片，請換一張再試";
  }
});

$("remove-photo").addEventListener("click", () => {
  state.photo = null;
  $("f-photo").value = "";
  $("remove-photo").classList.add("hidden");
  renderPreview();
});

$("photo-zoom").addEventListener("input", (e) => {
  if (!state.photo) return;
  state.photo.scale = Number(e.target.value);
  renderPreview();
});

// Max ~1200px JPEG so the D1 row stays small; shrink further if needed.
async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  let maxSide = 1200;
  let quality = 0.82;
  for (let attempt = 0; attempt < 4; attempt++) {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    if (dataUrl.length <= 850_000) return dataUrl;
    maxSide = Math.round(maxSide * 0.75);
    quality -= 0.12;
  }
  throw new Error("image too large");
}

// drag the photo inside the preview (pointer events cover mouse + touch)
let drag = null;
$("preview").addEventListener("pointerdown", (e) => {
  if (!state.photo || previewPages()[state.page] !== "cover") return;
  drag = { x: e.clientX, y: e.clientY, px: state.photo.x, py: state.photo.y };
  state.photoDragged = false;
});
$("preview").addEventListener("pointermove", (e) => {
  if (!drag || !state.photo) return;
  const size = $("preview").clientWidth;
  const dx = ((e.clientX - drag.x) / size) * 100;
  const dy = ((e.clientY - drag.y) / size) * 100;
  if (Math.abs(dx) + Math.abs(dy) > 1) state.photoDragged = true;
  state.photo.x = Math.max(-60, Math.min(60, drag.px + dx));
  state.photo.y = Math.max(-60, Math.min(60, drag.py + dy));
  renderPreview();
});
window.addEventListener("pointerup", () => {
  drag = null;
  setTimeout(() => { state.photoDragged = false; }, 50);
});

// pinch zoom on the photo
let pinchDist = null;
$("preview").addEventListener("touchmove", (e) => {
  if (!state.photo || e.touches.length !== 2) return;
  const [a, b] = e.touches;
  const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  if (pinchDist) {
    state.photo.scale = Math.max(1, Math.min(3, state.photo.scale * (dist / pinchDist)));
    $("photo-zoom").value = String(state.photo.scale);
    renderPreview();
  }
  pinchDist = dist;
}, { passive: true });
$("preview").addEventListener("touchend", () => { pinchDist = null; }, { passive: true });

// ---------- submit ----------
$("submit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { identity, title, body, threads } = formValues();
  const err = $("submit-error");
  err.textContent = "";
  if (!identity) { err.textContent = "請選擇身份"; return; }
  if (!title) { err.textContent = "請填寫標題"; return; }

  const btn = $("submit-btn");
  btn.disabled = true;
  btn.textContent = "提交中…";
  try {
    const res = await fetch("/api/submit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identity, title, body, threads, photo: state.photo }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "提交失敗，請再試一次");
    $("success-code").textContent = data.code;
    $("submit-form").classList.add("hidden");
    document.querySelector(".preview-wrap").classList.add("hidden");
    $("submit-success").classList.remove("hidden");
  } catch (ex) {
    err.textContent = ex.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "提交投稿";
  }
});

$("copy-code").addEventListener("click", async () => {
  const code = $("success-code").textContent;
  try {
    await navigator.clipboard.writeText(code);
    $("copy-code").textContent = "已複製 ✓";
  } catch {
    $("copy-code").textContent = "複製唔到，請截圖記低";
  }
});

// ---------- check progress / withdraw ----------
const STATUS_TEXT = {
  pending: "待審批 ⏳",
  approved: "已通過 ✅",
  published: "已發佈 🎉",
  rejected: "已拒絕",
  withdrawn: "已撤回",
};
let checkedCode = "";

$("check-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = $("check-code").value.trim().toUpperCase();
  const err = $("check-error");
  err.textContent = "";
  $("status-card").classList.add("hidden");
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    err.textContent = "請輸入 6 位投稿編號";
    return;
  }
  try {
    const res = await fetch("/api/status?code=" + encodeURIComponent(code));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "查詢失敗，請再試一次");
    checkedCode = code;
    $("status-big").textContent = STATUS_TEXT[data.status] || data.status;
    let detail = "";
    if (data.status === "pending") {
      detail = `前面仲有 ${data.queuePosition - 1} 篇等緊審批（你排第 ${data.queuePosition}）。`;
    } else if (data.status === "published" && data.postNumber) {
      detail = `已經出咗 post #${String(data.postNumber).padStart(3, "0")}，去 IG 睇啦！`;
    } else if (data.status === "approved") {
      detail = "審批通過，等緊出 post。";
    } else if (data.status === "rejected") {
      detail = "呢篇投稿未獲刊登，歡迎再投其他內容。";
    } else if (data.status === "withdrawn") {
      detail = "呢篇投稿已經撤回。";
    }
    $("status-detail").textContent = detail;
    $("withdraw-btn").classList.toggle("hidden", data.status !== "pending");
    $("status-card").classList.remove("hidden");
  } catch (ex) {
    err.textContent = ex.message;
  }
});

$("withdraw-btn").addEventListener("click", async () => {
  if (!confirm("確定要撤回呢篇投稿？撤回之後唔可以還原。")) return;
  try {
    const res = await fetch("/api/withdraw", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: checkedCode }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "撤回失敗");
    $("status-big").textContent = STATUS_TEXT.withdrawn;
    $("status-detail").textContent = "呢篇投稿已經撤回。";
    $("withdraw-btn").classList.add("hidden");
  } catch (ex) {
    $("check-error").textContent = ex.message;
  }
});

// ---------- admin ----------
let adminPasscode = sessionStorage.getItem("sjacs-admin") || "";

async function adminFetch(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      "content-type": "application/json",
      "x-admin-passcode": adminPasscode,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "操作失敗");
  return data;
}

$("admin-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  adminPasscode = $("admin-passcode").value;
  $("admin-error").textContent = "";
  try {
    await loadAdmin();
    sessionStorage.setItem("sjacs-admin", adminPasscode);
    $("admin-login").classList.add("hidden");
    $("admin-panel").classList.remove("hidden");
  } catch (ex) {
    $("admin-error").textContent = ex.message;
  }
});

$("admin-refresh").addEventListener("click", () =>
  loadAdmin().catch((ex) => { $("admin-error").textContent = ex.message; }),
);

async function adminUpdate(id, action, postNumber) {
  await adminFetch("/api/admin/update", {
    method: "POST",
    body: JSON.stringify({ id, action, postNumber }),
  });
  await loadAdmin();
}

async function loadAdmin() {
  const { submissions } = await adminFetch("/api/admin/list");
  const list = $("admin-list");
  list.replaceChildren();
  if (!submissions.length) {
    list.append(el("p", "hint", "暫時冇投稿"));
    return;
  }
  for (const s of submissions) {
    const card = el("article", "admin-card");
    const meta = el("div", "meta");
    meta.append(
      el("span", "badge", STATUS_TEXT[s.status] || s.status),
      document.createTextNode(
        `  ${s.identity} · 編號 ${s.code} · Threads: ${s.threads ? "是" : "否"} · ` +
        new Date(s.created_at).toLocaleString("zh-HK") +
        (s.post_number ? ` · post #${String(s.post_number).padStart(3, "0")}` : ""),
      ),
    );
    card.append(meta, el("div", "a-title", s.title));
    if (s.body) card.append(el("div", "a-body", s.body));
    if (s.photo_data) {
      const img = el("img");
      img.src = s.photo_data;
      img.alt = "投稿相片封面";
      card.append(img);
      card.append(el("p", "hint",
        `相片位置 x=${Math.round(s.photo_x)}% y=${Math.round(s.photo_y)}% 縮放=${Number(s.photo_scale).toFixed(2)}`));
    }

    const actions = el("div", "admin-actions");
    const addBtn = (label, fn) => {
      const b = el("button", "", label);
      b.addEventListener("click", () =>
        fn().catch((ex) => alert(ex.message)));
      actions.append(b);
    };
    if (s.status === "pending") {
      addBtn("通過", () => adminUpdate(s.id, "approve"));
      addBtn("拒絕", () => adminUpdate(s.id, "reject"));
    }
    if (s.status === "pending" || s.status === "approved") {
      addBtn("標記已發佈", async () => {
        const input = prompt("Post 編號（例如 81）：", String(NEXT_NUMBER));
        if (input === null) return;
        const n = Number(input);
        if (!Number.isInteger(n) || n < 1) { alert("編號唔正確"); return; }
        await adminUpdate(s.id, "publish", n);
      });
    }
    addBtn("刪除", async () => {
      if (confirm("確定刪除呢篇投稿？")) await adminUpdate(s.id, "delete");
    });
    card.append(actions);
    list.append(card);
  }
}
