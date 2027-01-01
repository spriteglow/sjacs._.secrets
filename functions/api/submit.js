import {
  IDENTITIES,
  makeCode,
  json,
  badRequest,
  readJson,
  cleanText,
  validatePhoto,
} from "../_lib.js";

export async function onRequestPost({ request, env }) {
  const data = await readJson(request);
  if (!data) return badRequest("資料格式錯誤");

  if (!IDENTITIES.includes(data.identity)) return badRequest("請選擇身份");

  const title = cleanText(data.title, 100);
  if (!title) return badRequest("請填寫標題（最多 100 字）");

  const body = cleanText(data.body ?? "", 2000);
  if (body === null) return badRequest("內文太長（最多 2000 字）");

  const threads = data.threads === true ? 1 : 0;

  const photo = validatePhoto(data.photo);
  if (!photo.ok) return badRequest("相片太大或格式不支援，請換一張再試");

  const now = new Date().toISOString();

  // Insert with a fresh code; retry a few times on the (rare) collision.
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeCode();
    try {
      await env.DB.prepare(
        `INSERT INTO submissions
           (code, identity, title, body, threads, photo_data, photo_x, photo_y, photo_scale, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      )
        .bind(
          code,
          data.identity,
          title,
          body,
          threads,
          photo.value ? photo.value.dataUrl : null,
          photo.value ? photo.value.x : 0,
          photo.value ? photo.value.y : 0,
          photo.value ? photo.value.scale : 1,
          now,
          now,
        )
        .run();
      return json({ code });
    } catch (err) {
      if (!String(err && err.message).includes("UNIQUE")) throw err;
    }
  }
  return json({ error: "系統忙碌，請再試一次" }, 500);
}
