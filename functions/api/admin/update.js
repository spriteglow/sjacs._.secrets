import { json, badRequest, readJson, checkAdmin } from "../../_lib.js";

// POST /api/admin/update — header: x-admin-passcode
// { id, action: "approve" | "reject" | "publish" | "delete", postNumber? }
export async function onRequestPost({ request, env }) {
  const denied = checkAdmin(request, env);
  if (denied) return denied;

  const data = await readJson(request);
  if (!data || !Number.isInteger(data.id)) return badRequest("資料格式錯誤");

  const now = new Date().toISOString();
  let result;

  switch (data.action) {
    case "approve":
      result = await env.DB.prepare(
        "UPDATE submissions SET status = 'approved', updated_at = ? WHERE id = ?",
      )
        .bind(now, data.id)
        .run();
      break;
    case "reject":
      result = await env.DB.prepare(
        "UPDATE submissions SET status = 'rejected', updated_at = ? WHERE id = ?",
      )
        .bind(now, data.id)
        .run();
      break;
    case "publish": {
      const postNumber = data.postNumber;
      if (!Number.isInteger(postNumber) || postNumber < 1 || postNumber > 99999) {
        return badRequest("請填寫正確的 post 編號");
      }
      result = await env.DB.prepare(
        `UPDATE submissions
            SET status = 'published', post_number = ?, updated_at = ?
          WHERE id = ?`,
      )
        .bind(postNumber, now, data.id)
        .run();
      break;
    }
    case "delete":
      result = await env.DB.prepare("DELETE FROM submissions WHERE id = ?")
        .bind(data.id)
        .run();
      break;
    default:
      return badRequest("未知操作");
  }

  if (!result.meta || result.meta.changes === 0) {
    return json({ error: "找不到這篇投稿" }, 404);
  }
  return json({ ok: true });
}
