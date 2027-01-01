import { json, checkAdmin } from "../../_lib.js";

// GET /api/admin/list — header: x-admin-passcode
// Pending first (oldest first = queue order), then the rest newest first.
export async function onRequestGet({ request, env }) {
  const denied = checkAdmin(request, env);
  if (denied) return denied;

  const { results } = await env.DB.prepare(
    `SELECT id, code, identity, title, body, threads,
            photo_data, photo_x, photo_y, photo_scale,
            status, post_number, created_at
       FROM submissions
      ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END,
               CASE WHEN status = 'pending' THEN created_at END ASC,
               CASE WHEN status = 'pending' THEN id END ASC,
               created_at DESC, id DESC
      LIMIT 200`,
  ).all();

  return json({ submissions: results });
}
