// Shared helpers for SJACS Secrets Pages Functions.

export const IDENTITIES = ["Form 1 ~ 3", "Form 4 ~ 6", "Staff"];

// No 0/O, 1/I/L — easy to read and type from a screenshot.
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function makeCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const b of bytes) code += CODE_CHARS[b % CODE_CHARS.length];
  return code;
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function badRequest(message) {
  return json({ error: message }, 400);
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// Admin passcode comes from the ADMIN_PASSCODE environment variable.
// Local dev only: when running on localhost and the variable is unset,
// "local-dev-change-me" works so you can test. In production with no
// variable set, admin is locked (503) — never a guessable default.
export function checkAdmin(request, env) {
  const given = request.headers.get("x-admin-passcode") || "";
  const expected = env.ADMIN_PASSCODE || "";
  if (expected) {
    return given.length > 0 && timingSafeEqual(given, expected)
      ? null
      : json({ error: "密碼錯誤" }, 401);
  }
  const host = new URL(request.url).hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return given === "local-dev-change-me"
      ? null
      : json({ error: "密碼錯誤（本機測試密碼：local-dev-change-me）" }, 401);
  }
  return json(
    { error: "版主密碼未設定：請在 Cloudflare 設定 ADMIN_PASSCODE 環境變數" },
    503,
  );
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function cleanText(value, maxLen) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (text.length > maxLen) return null;
  return text;
}

// Photo arrives as a data URL, already compressed in the browser.
// Cap the base64 length (~675 KB binary) so D1 rows stay small.
export const MAX_PHOTO_CHARS = 900_000;
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function validatePhoto(photo) {
  if (photo === null || photo === undefined) return { ok: true, value: null };
  if (typeof photo !== "object") return { ok: false };
  const { dataUrl, x, y, scale } = photo;
  if (typeof dataUrl !== "string" || dataUrl.length > MAX_PHOTO_CHARS) {
    return { ok: false };
  }
  if (!PHOTO_RE.test(dataUrl)) return { ok: false };
  const num = (v, lo, hi, fallback) =>
    typeof v === "number" && Number.isFinite(v)
      ? Math.min(hi, Math.max(lo, v))
      : fallback;
  return {
    ok: true,
    value: {
      dataUrl,
      x: num(x, -60, 60, 0),
      y: num(y, -60, 60, 0),
      scale: num(scale, 1, 3, 1),
    },
  };
}
