import "dotenv/config";

/**
 * Uji keamanan lewat HTTP (butuh dev server di APP_URL, default :3000).
 * Jalankan: npm run test:security
 *
 * Rate limit diuji dengan IP palsu per-run (X-Forwarded-For) supaya tidak
 * mengganggu pemakaian normal.
 */
const APP = process.env.APP_URL ?? "http://localhost:3000";
let fail = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) fail++;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

const run = Date.now().toString(36);
let ipSeq = 0;
const freshIp = () => `10.${(Date.now() >> 8) & 255}.${++ipSeq}.${Math.floor(Math.random() * 250) + 1}`;

async function post(path: string, body: unknown, ip: string, init: RequestInit = {}) {
  return fetch(`${APP}${path}`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
    ...init,
  });
}

async function main() {
  // --- Header keamanan
  const res = await fetch(`${APP}/books`);
  const h = res.headers;
  check("CSP terpasang", /default-src 'self'/.test(h.get("content-security-policy") ?? ""));
  check("CSP: object-src none", /object-src 'none'/.test(h.get("content-security-policy") ?? ""));
  check("CSP: frame-ancestors none", /frame-ancestors 'none'/.test(h.get("content-security-policy") ?? ""));
  check("CSP: form-action self", /form-action 'self'/.test(h.get("content-security-policy") ?? ""));
  check("X-Frame-Options DENY", h.get("x-frame-options") === "DENY");
  check("nosniff", h.get("x-content-type-options") === "nosniff");
  check("Referrer-Policy", h.get("referrer-policy") === "strict-origin-when-cross-origin");
  check("Permissions-Policy", /camera=\(\)/.test(h.get("permissions-policy") ?? ""));

  // --- Rate limit: forgot-password per IP (5 / 15 menit)
  {
    const ip = freshIp();
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = await post("/api/auth/forgot-password", { email: `tidak-ada-${run}-${i}@example.test` }, ip);
      codes.push(r.status);
    }
    check("forgot-password: 5 pertama lolos", codes.slice(0, 5).every((c) => c === 200), codes.join(","));
    check("forgot-password: ke-6 → 429", codes[5] === 429, codes.join(","));
    const r = await post("/api/auth/forgot-password", { email: "x@example.test" }, ip);
    check("429 membawa Retry-After", Number(r.headers.get("retry-after")) > 0);
  }

  // --- Rate limit: login-diagnostic per IP (20 / 15 menit), email berbeda-beda
  {
    const ip = freshIp();
    let first429 = -1;
    for (let i = 0; i < 24; i++) {
      const r = await post("/api/auth/login-diagnostic", { email: `u${i}-${run}@example.test`, password: "salah" }, ip);
      if (r.status === 429 && first429 < 0) first429 = i + 1;
    }
    check("login-diagnostic: 429 mulai permintaan ke-21", first429 === 21, `pertama 429 di #${first429}`);
  }

  // --- login-diagnostic: batas per-email lintas IP, jawaban tetap generik
  {
    const email = `oracle-${run}@example.test`;
    const bodies = new Set<string>();
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) {
      const r = await post("/api/auth/login-diagnostic", { email, password: `tebakan${i}` }, freshIp());
      statuses.push(r.status);
      bodies.add(JSON.stringify(await r.json()));
    }
    check("login-diagnostic: tidak pernah 429/berbeda per email (anti-enumerasi)", statuses.every((s) => s === 401) && bodies.size === 1, statuses.join(","));
  }

  // --- API petisi tanpa sesi
  {
    const r = await post("/api/petitions", { title: "x" }, freshIp());
    check("POST /api/petitions tanpa sesi → 401", r.status === 401, String(r.status));
    const s = await post("/api/petitions/abc/sign", {}, freshIp());
    check("POST sign tanpa sesi → 401", s.status === 401, String(s.status));
    const u = await fetch(`${APP}/api/uploads`, { method: "POST", headers: { "x-forwarded-for": freshIp() } });
    check("POST /api/uploads tanpa sesi → 401", u.status === 401, String(u.status));
  }

  // --- Area privat tanpa sesi
  for (const path of ["/account", "/petitions/new", "/admin", "/admin/petitions"]) {
    const r = await fetch(`${APP}${path}`, { redirect: "manual" });
    const loc = r.headers.get("location") ?? "";
    check(`${path} tanpa sesi → /login`, r.status === 307 && loc.includes("/login"), `${r.status} ${loc}`);
  }

  // --- Open redirect via callbackUrl pada halaman login (server tidak boleh memantulkan)
  {
    const r = await fetch(`${APP}/login?callbackUrl=${encodeURIComponent("//evil.example")}`);
    const html = await r.text();
    check("halaman login tidak memantulkan //evil.example ke href/action", !/(href|action)=["']\/\/evil\.example/.test(html));
  }

  // --- XSS pantulan: parameter pencarian di-escape
  {
    const payload = `"><img src=x onerror=alert(1)>`;
    const r = await fetch(`${APP}/search?q=${encodeURIComponent(payload)}`);
    const html = await r.text();
    check("/search?q=<payload> tidak muncul mentah di HTML", !html.includes(payload) && !/<img src=x onerror/i.test(html));
  }

  // --- Redirect lama tetap 308 (regresi)
  {
    const r = await fetch(`${APP}/petisi`, { redirect: "manual" });
    check("/petisi → 308 /petitions", r.status === 308 && (r.headers.get("location") ?? "").endsWith("/petitions"));
  }

  console.log(fail ? `\n${fail} GAGAL` : "\nSemua lolos");
  process.exit(fail ? 1 : 0);
}
main();
