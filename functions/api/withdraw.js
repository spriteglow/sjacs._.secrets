import { json, badRequest, readJson } from "../_lib.js";

// POST /api/withdraw { code } — only while still pending.
export async function onRequestPost({ request, env }) {
  const data = await readJson(request);
  const code = String((data && data.code) || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return badRequest("請輸入 6 位投稿編號");

  const result = await env.DB.prepare(
    `UPDATE submissions
        SET status = 'withdrawn', updated_at = ?
      WHERE code = ? AND status = 'pending'`,
  )
    .bind(new Date().toISOString(), code)
    .run();

  if (!result.meta || result.meta.changes === 0) {
    return json({ error: "無法撤回：編號不存在，或投稿已審批" }, 409);
  }
  return json({ ok: true, status: "withdrawn" });
}
