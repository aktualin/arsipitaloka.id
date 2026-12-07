import { randomBytes, scryptSync } from "node:crypto";
import { hashPassword, passwordNeedsRehash, verifyPassword } from "@/lib/password";

/**
 * Uji hashing password: parameter baru, kompatibilitas hash lama, dan
 * penandaan rehash. Jalankan: npm run test:password:unit
 */
let fail = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) fail++;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  const started = Date.now();
  const hash = await hashPassword("Rahasia123!");
  const ms = Date.now() - started;
  check("hash baru memakai N=32768, r=8, p=3", hash.startsWith("scrypt$32768$8$3$"), `${ms}ms`);
  check("password benar lolos", await verifyPassword("Rahasia123!", hash));
  check("password salah ditolak", !(await verifyPassword("rahasia123!", hash)));
  check("hash baru tidak perlu rehash", !passwordNeedsRehash(hash));

  // Hash format lama (N=16384, p=1) harus tetap bisa dipakai login.
  const salt = randomBytes(16);
  const key = scryptSync("lama123", salt, 64, { N: 16384, r: 8, p: 1 });
  const old = `scrypt$16384$8$1$${salt.toString("base64")}$${key.toString("base64")}`;
  check("hash lama masih terverifikasi", await verifyPassword("lama123", old));
  check("hash lama ditandai perlu rehash", passwordNeedsRehash(old));
  check("format rusak ditolak", !(await verifyPassword("x", "bukan-hash")));
  check("format rusak tidak memicu rehash", !passwordNeedsRehash("bukan-hash"));

  console.log(fail ? `\n${fail} GAGAL` : "\nSemua lolos");
  process.exit(fail ? 1 : 0);
}
main();
