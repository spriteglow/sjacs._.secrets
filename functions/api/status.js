import { json, badRequest } from "../_lib.js";

// GET /api/status?code=ABC234
// Returns only the status (plus queue position / post number) — never the
// submission content, so guessing codes reveals nothing useful.
export async function onRequestGet({ request, env }) {
  const code = (new URL(request.url).searchParams.get("code") || "")
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return badRequest("請輸入 6 位投稿編號");

  const row = await env.DB.prepare(
    "SELECT id, status, post_number, created_at FROM submissions WHERE code = ?",
  )
    .bind(code)
    .first();

  if (!row) return json({ error: "找不到這個編號，請檢查有沒有打錯" }, 404);

  let queuePosition = null;
  if (row.status === "pending") {
    const ahead = await env.DB.prepare(
      `SELECT COUNT(*) AS c FROM submissions
        WHERE status = 'pending'
          AND (created_at < ? OR (created_at = ? AND id < ?))`,
    )
      .bind(row.created_at, row.created_at, row.id)
      .first();
    queuePosition = (ahead ? ahead.c : 0) + 1;
  }

  return json({
    status: row.status,
    queuePosition,
    postNumber: row.post_number,
    createdAt: row.created_at,
  });
}
