import { randomUUID } from "node:crypto";
import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import { hashPassword, passwordNeedsRehash, verifyPassword } from "@/lib/password";
import { normalizeEmail } from "@/lib/email";
import { isGoogleAuthEnabled } from "@/lib/auth-config";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

/** Durasi session (rencana auth A17) — "Remember me" Centang atau tidak. */
const SESSION_LONG = 60 * 60 * 24 * 30; // 30 hari
const SESSION_SHORT = 60 * 60 * 24; // 1 hari

// Google hanya didaftarkan kalau kredensialnya benar-benar ada.
// Kalau tidak, provider-nya akan gagal dengan "InvalidClient" saat dipakai.
const providers: NextAuthConfig["providers"] = [
  Credentials({
    credentials: { email: {}, password: {} },
    async authorize(credentials) {
      // `credentials` bertipe `unknown` per field — ambil string dengan type-guard.
      const rawEmail = credentials?.email;
      const rawPassword = credentials?.password;
      const email = normalizeEmail(
        typeof rawEmail === "string" ? rawEmail : null,
      );
      const password = typeof rawPassword === "string" ? rawPassword : "";
      if (!email || !password) return null;

      // "Remember me" (rencana auth A17) — dikirim dari form login.
      const remember =
        String((credentials as Record<string, unknown> | undefined)?.remember ?? "") ===
        "1";

      const user = await prisma.user.findUnique({ where: { email } });
      // passwordHash null → akun dibuat lewat Google, tidak bisa login via password
      if (!user?.passwordHash) return null;
      if (!user.isActive) return null;
      if (user.lockedUntil && user.lockedUntil > new Date()) return null;

      const ok = await verifyPassword(password, user.passwordHash);
      if (!ok) {
        const failed = user.failedAttempts + 1;
        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedAttempts: failed,
            lockedUntil:
              failed >= MAX_FAILED_ATTEMPTS
                ? new Date(Date.now() + LOCK_MINUTES * 60_000)
                : null,
          },
        });
        return null;
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
          // Upgrade diam-diam hash lama ke parameter scrypt yang lebih kuat
          // (password aslinya baru saja terverifikasi).
          ...(passwordNeedsRehash(user.passwordHash)
            ? { passwordHash: await hashPassword(password) }
            : {}),
        },
      });

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        // Ditangkap callback `jwt` untuk menentukan masa berlaku session.
        remember,
      };
    },
  }),
];

if (isGoogleAuthEnabled()) providers.push(Google);

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: SESSION_LONG },
  pages: { signIn: "/login", error: "/login" },
  providers,
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;

      const email = normalizeEmail(user.email);
      const googleId =
        typeof profile?.sub === "string" ? profile.sub : null;
      if (!email || !googleId || profile?.email_verified !== true) return false;

      const existing = await prisma.user.findUnique({ where: { email } });

      if (!existing) {
        await prisma.user.create({
          data: {
            email,
            name: user.name ?? email.split("@")[0],
            image: user.image,
            googleId,
            emailVerified: new Date(),
            passwordHash: null, // akun ini hanya lewat Google
            role: "CUSTOMER",
          },
        });
        return true;
      }

      if (!existing.isActive) return false;

      if (!existing.googleId) {
        // Email sama tapi belum pernah pakai Google → tautkan akun
        await prisma.user.update({
          where: { id: existing.id },
          data: {
            googleId,
            emailVerified: existing.emailVerified ?? new Date(),
            image: user.image ?? existing.image,
          },
        });
        return true;
      }

      // Email dipakai akun Google lain → tolak
      return existing.googleId === googleId;
    },

    async jwt({ token, user, account }) {
      const now = Math.floor(Date.now() / 1000);

      if (user && account) {
        // Tanpa adapter Auth.js, ID OAuth bukan ID pengguna di database.
        const email = normalizeEmail(user.email);
        const identity = account.provider === "google"
          ? email && { email, googleId: account.providerAccountId }
          : user.id && { id: user.id };
        if (!identity) return null;
        const sid = randomUUID();
        const [dbUser] = await prisma.user.updateManyAndReturn({
          where: { ...identity, isActive: true },
          data: { activeSessionId: sid },
          select: { id: true, role: true },
        });
        if (!dbUser) return null;
        token.id = dbUser.id;
        token.sid = sid;
        token.role = dbUser.role;
        // Auth.js menulis ulang `exp` saat menerbitkan cookie sesi.
        token.sessionExpiresAt = now + (user.remember ? SESSION_LONG : SESSION_SHORT);
        return token;
      }

      if (
        !token.id || !token.sid ||
        typeof token.sessionExpiresAt !== "number" || now >= token.sessionExpiresAt
      ) return null;

      // Setiap permintaan memverifikasi sesi aktif, tanpa jeda toleransi.
      const dbUser = await prisma.user.findUnique({
        where: { id: token.id, isActive: true, activeSessionId: token.sid },
        select: { role: true },
      });
      if (!dbUser) return null;
      token.role = dbUser.role;
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? "");
        session.user.role = token.role ?? "CUSTOMER";
      }
      // `sessionExpiresAt` selalu ada untuk token terbitan baru; cabang
      // fallback menjaga token lama (sebelum fitur ini) tidak melempar
      // RangeError karena `new Date(undefined)`.
      return {
        ...session,
        expires:
          typeof token.sessionExpiresAt === "number"
            ? new Date(token.sessionExpiresAt * 1000).toISOString()
            : session.expires,
      };
    },
  },
  events: {
    async signOut(message) {
      const token = "token" in message ? message.token : null;
      if (!token?.id || !token.sid) return;
      await prisma.user.updateMany({
        where: { id: token.id, activeSessionId: token.sid },
        data: { activeSessionId: null },
      });
    },
  },
});
