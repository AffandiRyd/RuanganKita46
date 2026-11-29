import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  ensureDbInitialized,
  MissingDatabaseConfigError,
  InvalidDatabaseConfigError,
  mapUserRow,
  mapCategoryRow,
  mapRoomRow,
  mapBookingRow,
  mapNotificationRow,
  syncRoomStatusesInDb,
  createDbNotification,
} from './src/server/db.ts';
import type { DbUserRow } from './src/server/db.ts';
import type { Role, User, BookingStatus } from './src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

interface AuthUserRecord {
  user: User;
  hasPasswordHash: boolean;
  passwordHash: string | null;
}

interface AuthedRequest extends Request {
  authUser?: AuthUserRecord;
}

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(plain, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signSessionToken(userId: string, role: Role): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, role, exp: Date.now() + TOKEN_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { sub: string; role: Role } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: Role;
      exp?: number;
    };
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return { sub: parsed.sub, role: parsed.role || 'USER' };
  } catch {
    return null;
  }
}

async function loadAuthUserFromToken(req: AuthedRequest): Promise<AuthUserRecord | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const decoded = verifySessionToken(token);
  if (!decoded) return null;

  const sql = await ensureDbInitialized();
  const rows = (await sql.query(`SELECT * FROM users WHERE id = $1 LIMIT 1;`, [decoded.sub])) as DbUserRow[];
  if (rows.length === 0) return null;

  const row = rows[0];
  return {
    user: mapUserRow(row),
    hasPasswordHash: Boolean(row.password_hash),
    passwordHash: row.password_hash,
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authUser = await loadAuthUserFromToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir. Silakan masuk kembali.' });
      return;
    }
    req.authUser = authUser;
    next();
  } catch (err) {
    next(err);
  }
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authUser = await loadAuthUserFromToken(req);
    if (!authUser) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    if (authUser.user.role !== 'ADMIN') {
      res.status(403).json({ error: 'Akses ditolak. Fitur ini khusus Admin Sarpras.' });
      return;
    }
    req.authUser = authUser;
    next();
  } catch (err) {
    next(err);
  }
}

function handleApiError(err: unknown, res: Response): void {
  if (err instanceof MissingDatabaseConfigError || err instanceof InvalidDatabaseConfigError) {
    res.status(503).json({
      error: err.message,
      needsDatabaseConfig: true,
    });
    return;
  }
  const errObj = err as { code?: string; message?: string } | null;
  const code = errObj?.code ? String(errObj.code) : '';
  const msg = errObj?.message ? String(errObj.message) : '';
  console.error('API/Database error:', code || 'UNKNOWN', msg.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, '[REDACTED_URL]'));
  res.status(500).json({
    error: 'Terjadi kesalahan pada server database. Silakan coba lagi.',
    ...(code ? { errorCode: code } : {}),
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // ==========================================
  // 1. BOOTSTRAP / SYNC STATE
  // ==========================================
  app.get('/api/bootstrap', async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      await syncRoomStatusesInDb(sql);

      const authUser = await loadAuthUserFromToken(req);
      const currentUser = authUser?.user || null;

      const [catRows, roomRows, bookingRows, notifRows, adminCountRows] = await Promise.all([
        sql.query(`SELECT * FROM categories ORDER BY sort_order ASC, created_at ASC;`),
        sql.query(`SELECT * FROM rooms ORDER BY created_at DESC;`),
        sql.query(`SELECT * FROM bookings ORDER BY date DESC, start_time ASC, created_at DESC;`),
        sql.query(`SELECT * FROM notifications ORDER BY created_at DESC;`),
        sql.query(`SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'ADMIN';`),
      ]);

      const categories = (catRows as Array<Record<string, any>>).map(mapCategoryRow);
      const rooms = (roomRows as Array<Record<string, any>>).map(mapRoomRow);
      const needsAdminSetup = ((adminCountRows as Array<{ cnt: number }>)[0]?.cnt ?? 0) === 0;

      // Protect sensitive phone numbers from unauthenticated guests
      const bookings = (bookingRows as Array<Record<string, any>>).map((row) => {
        const canSeePhone =
          currentUser?.role === 'ADMIN' || (currentUser && String(row.user_id) === currentUser.id);
        return mapBookingRow(row, Boolean(canSeePhone));
      });

      const allNotifs = (notifRows as Array<Record<string, any>>).map(mapNotificationRow);
      const notifications = allNotifs.filter((n) => {
        if (!currentUser) {
          return (
            !n.targetRole &&
            !n.targetUserId &&
            (n.category === 'ROOM_BOOKED' || n.category === 'ROOM_STARTED')
          );
        }
        if (currentUser.role === 'ADMIN') {
          return n.targetRole === 'ADMIN' || !n.targetRole;
        }
        return (
          (n.targetRole === 'USER' && (!n.targetUserId || n.targetUserId === currentUser.id)) ||
          (!n.targetRole && !n.targetUserId)
        );
      });

      let users: User[] = [];
      if (currentUser?.role === 'ADMIN') {
        const userRows = (await sql.query(`SELECT * FROM users ORDER BY created_at DESC;`)) as DbUserRow[];
        users = userRows.map(mapUserRow);
      }

      res.json({
        currentUser,
        needsAdminSetup,
        categories,
        rooms,
        bookings,
        users,
        notifications,
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // ==========================================
  // 2. AUTHENTICATION & ACCOUNT ENDPOINTS
  // ==========================================
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const emailOrId = typeof req.body?.emailOrId === 'string' ? req.body.emailOrId.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!emailOrId) {
        res.status(400).json({ error: 'Email atau NISN/NIP wajib diisi.' });
        return;
      }

      const rows = (await sql.query(
        `SELECT * FROM users WHERE LOWER(email) = LOWER($1) OR identity_number = $2 LIMIT 1;`,
        [emailOrId, emailOrId]
      )) as DbUserRow[];

      if (rows.length === 0) {
        res.status(401).json({ error: 'Akun tidak ditemukan. Pastikan Email atau NISN/NIP sudah terdaftar.' });
        return;
      }

      const row = rows[0];
      if (!row.password_hash) {
        res.status(403).json({
          needsPasswordSetup: true,
          email: row.email,
          name: row.name,
          organization: row.organization,
          error: 'Akun ini belum memiliki kata sandi. Silakan buat kata sandi terlebih dahulu dengan verifikasi NISN/NIP.',
        });
        return;
      }

      if (!password || !verifyPassword(password, row.password_hash)) {
        res.status(401).json({ error: 'Kata sandi yang Anda masukkan salah. Gunakan "Lupa Kata Sandi?" jika Anda lupa.' });
        return;
      }

      if (row.role === 'USER' && row.status === 'MENUNGGU_ACC') {
        res.status(403).json({
          error: 'Akun Anda masih berstatus MENUNGGU PERSETUJUAN (ACC) dari Admin Sarpras. Silakan hubungi Wakasek Sarpras atau tunggu verifikasi.',
        });
        return;
      }

      if (row.role === 'USER' && row.status === 'DITOLAK') {
        res.status(403).json({
          error: `Pendaftaran akun Anda DITOLAK oleh Sarpras. Alasan: ${row.rejection_reason || 'Identitas tidak valid'}.`,
        });
        return;
      }

      const user = mapUserRow(row);
      const token = signSessionToken(user.id, user.role);
      res.json({ user, token });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/auth/setup-password', async (req: Request, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const identityNumber = typeof req.body?.identityNumber === 'string' ? req.body.identityNumber.trim() : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

      if (!email || !identityNumber) {
        res.status(400).json({ error: 'Email dan NISN/NIP wajib diisi untuk aktivasi kata sandi.' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'Kata sandi baru minimal harus 6 karakter.' });
        return;
      }

      const rows = (await sql.query(
        `SELECT * FROM users WHERE LOWER(email) = $1 AND identity_number = $2 LIMIT 1;`,
        [email, identityNumber]
      )) as DbUserRow[];

      if (rows.length === 0) {
        res.status(400).json({ error: 'Kombinasi Email dan NISN/NIP tidak cocok dengan data akun.' });
        return;
      }

      const row = rows[0];
      if (row.password_hash) {
        res.status(400).json({ error: 'Akun ini sudah memiliki kata sandi. Gunakan menu Login atau Lupa Kata Sandi.' });
        return;
      }

      const hashed = hashPassword(newPassword);
      const updatedRows = (await sql.query(
        `UPDATE users SET password_hash = $1 WHERE id = $2 AND password_hash IS NULL RETURNING *;`,
        [hashed, row.id]
      )) as DbUserRow[];

      if (updatedRows.length === 0) {
        res.status(409).json({ error: 'Kata sandi akun sudah diatur sebelumnya.' });
        return;
      }

      const updated = updatedRows[0];
      if (updated.role === 'USER' && updated.status !== 'DISETUJUI') {
        res.json({
          pendingApproval: true,
          message: 'Kata sandi berhasil dibuat. Akun Anda masih menunggu persetujuan (ACC) dari Admin Sarpras.',
        });
        return;
      }

      const user = mapUserRow(updated);
      const token = signSessionToken(user.id, user.role);
      res.json({
        user,
        token,
        message: 'Kata sandi berhasil diaktifkan! Anda telah masuk ke sistem.',
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // One-time atomic initialization for the very first Admin Sarpras when no ADMIN exists yet
  app.post('/api/auth/setup-first-admin', async (req: Request, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const adminCountRows = (await sql.query(
        `SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'ADMIN';`
      )) as Array<{ cnt: number }>;
      if ((adminCountRows[0]?.cnt ?? 0) > 0) {
        res.status(403).json({
          error: 'Akun Admin Sarpras sudah terdaftar di sistem. Silakan masuk menggunakan akun Admin yang ada.',
        });
        return;
      }

      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const identityNumber = typeof req.body?.identityNumber === 'string' ? req.body.identityNumber.trim() : '';
      const organization =
        typeof req.body?.organization === 'string' && req.body.organization.trim()
          ? req.body.organization.trim()
          : 'Wakasek Bidang Sarana & Prasarana';
      const phone =
        typeof req.body?.phone === 'string' && req.body.phone.trim() ? req.body.phone.trim() : '-';
      const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

      if (!name || !email || !identityNumber) {
        res.status(400).json({ error: 'Nama Admin, Email, dan NIP/ID wajib diisi.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Kata sandi Admin minimal harus 6 karakter.' });
        return;
      }

      const dup = (await sql.query(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR identity_number = $2 LIMIT 1;`,
        [email, identityNumber]
      )) as Array<{ id: string }>;
      if (dup.length > 0) {
        res.status(409).json({ error: 'Email atau NIP/ID tersebut sudah terdaftar di sistem.' });
        return;
      }

      const id = `usr-admin-${Date.now()}`;
      const passwordHash = hashPassword(password);
      const inserted = (await sql.query(
        `INSERT INTO users (id, name, email, identity_number, password_hash, role, organization, phone, status)
         SELECT $1, $2, $3, $4, $5, 'ADMIN', $6, $7, 'DISETUJUI'
         WHERE NOT EXISTS (SELECT 1 FROM users WHERE role = 'ADMIN')
         RETURNING *;`,
        [id, name, email, identityNumber, passwordHash, organization, phone]
      )) as DbUserRow[];

      if (inserted.length === 0) {
        res.status(403).json({ error: 'Akun Admin Sarpras sudah dibuat sebelumnya.' });
        return;
      }

      const adminUser = mapUserRow(inserted[0]);
      const token = signSessionToken(adminUser.id, adminUser.role);
      res.status(201).json({
        user: adminUser,
        token,
        message: `Akun Admin Sarpras (${adminUser.email}) berhasil disimpan ke NeonDB dan aktif!`,
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const identityNumber = typeof req.body?.identityNumber === 'string' ? req.body.identityNumber.trim() : '';
      const organization = typeof req.body?.organization === 'string' ? req.body.organization.trim() : '';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

      if (!name || !email || !identityNumber || !organization || !phone) {
        res.status(400).json({ error: 'Harap lengkapi semua kolom yang wajib diisi.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Kata sandi akun minimal harus 6 karakter.' });
        return;
      }

      const dupEmail = (await sql.query(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1;`,
        [email]
      )) as Array<{ id: string }>;
      if (dupEmail.length > 0) {
        res.status(409).json({ error: 'Email sudah terdaftar dalam sistem!' });
        return;
      }

      const dupIdentity = (await sql.query(
        `SELECT id FROM users WHERE identity_number = $1 LIMIT 1;`,
        [identityNumber]
      )) as Array<{ id: string }>;
      if (dupIdentity.length > 0) {
        res.status(409).json({ error: 'NISN / NIP sudah terdaftar!' });
        return;
      }

      const id = `usr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const passwordHash = hashPassword(password);

      const inserted = (await sql.query(
        `INSERT INTO users (id, name, email, identity_number, password_hash, role, organization, phone, status)
         VALUES ($1, $2, $3, $4, $5, 'USER', $6, $7, 'MENUNGGU_ACC')
         RETURNING *;`,
        [id, name, email, identityNumber, passwordHash, organization, phone]
      )) as DbUserRow[];

      const newUser = mapUserRow(inserted[0]);

      await createDbNotification(sql, {
        title: 'Pendaftaran Akun Baru Menunggu ACC',
        message: `${newUser.name} (${newUser.organization}) telah mendaftar dan membutuhkan verifikasi Sarpras.`,
        type: 'WARNING',
        category: 'ACCOUNT_REQUEST',
        targetRole: 'ADMIN',
      });

      res.status(201).json({
        user: newUser,
        message: 'Pendaftaran berhasil! Akun Anda sedang menunggu persetujuan (ACC) dari Admin / Wakasek Sarpras.',
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const identityNumber = typeof req.body?.identityNumber === 'string' ? req.body.identityNumber.trim() : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

      if (!email || !identityNumber) {
        res.status(400).json({ error: 'Email dan NISN/NIP terdaftar wajib diisi untuk verifikasi!' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'Kata sandi baru minimal harus 6 karakter.' });
        return;
      }

      const rows = (await sql.query(
        `SELECT * FROM users WHERE LOWER(email) = $1 AND identity_number = $2 LIMIT 1;`,
        [email, identityNumber]
      )) as DbUserRow[];

      if (rows.length === 0) {
        res.status(400).json({ error: 'Kombinasi Email dan NISN/NIP tidak cocok dengan akun mana pun.' });
        return;
      }

      const target = rows[0];
      const hashed = hashPassword(newPassword);
      const updatedRows = (await sql.query(
        `UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING *;`,
        [hashed, target.id]
      )) as DbUserRow[];

      const updatedUser = mapUserRow(updatedRows[0]);

      await createDbNotification(sql, {
        title: 'Reset Kata Sandi Akun',
        message: `Kata sandi untuk akun ${updatedUser.name} (${updatedUser.organization}) telah diperbarui melalui fitur Lupa Kata Sandi.`,
        type: 'INFO',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
      });

      res.json({
        user: updatedUser,
        message: 'Kata sandi berhasil diperbarui! Silakan masuk menggunakan kata sandi baru Anda.',
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.put('/api/account/credentials', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const auth = req.authUser!;
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

      if (!email) {
        res.status(400).json({ error: 'Email akun tidak boleh kosong.' });
        return;
      }

      const dupEmail = (await sql.query(
        `SELECT id FROM users WHERE id <> $1 AND LOWER(email) = LOWER($2) LIMIT 1;`,
        [auth.user.id, email]
      )) as Array<{ id: string }>;
      if (dupEmail.length > 0) {
        res.status(409).json({ error: `Email '${email}' sudah digunakan oleh akun lain.` });
        return;
      }

      let nextPasswordHash = auth.passwordHash;
      if (newPassword) {
        if (newPassword.length < 6) {
          res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
          return;
        }
        if (auth.passwordHash && !verifyPassword(currentPassword, auth.passwordHash)) {
          res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai!' });
          return;
        }
        nextPasswordHash = hashPassword(newPassword);
      }

      const updatedRows = (await sql.query(
        `UPDATE users SET email = $1, password_hash = $2 WHERE id = $3 RETURNING *;`,
        [email, nextPasswordHash, auth.user.id]
      )) as DbUserRow[];

      const updatedUser = mapUserRow(updatedRows[0]);
      res.json({
        user: updatedUser,
        message: newPassword
          ? 'Email dan kata sandi akun berhasil diperbarui!'
          : 'Email akun berhasil diperbarui!',
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // ==========================================
  // 3. ADMIN USERS MANAGEMENT
  // ==========================================
  app.post('/api/users', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const identityNumber = typeof req.body?.identityNumber === 'string' ? req.body.identityNumber.trim() : '';
      const organization = typeof req.body?.organization === 'string' ? req.body.organization.trim() : 'Pengurus Sekolah';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '0812-0000-0000';
      const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
      const role: Role = req.body?.role === 'ADMIN' ? 'ADMIN' : 'USER';
      const status =
        req.body?.status === 'MENUNGGU_ACC' || req.body?.status === 'DITOLAK'
          ? req.body.status
          : 'DISETUJUI';

      if (!name || !identityNumber) {
        res.status(400).json({ error: 'Nama dan NISN/NIP wajib diisi!' });
        return;
      }
      if (password && password.length < 6) {
        res.status(400).json({ error: 'Kata sandi minimal harus 6 karakter!' });
        return;
      }

      const dupId = (await sql.query(
        `SELECT id FROM users WHERE LOWER(identity_number) = LOWER($1) LIMIT 1;`,
        [identityNumber]
      )) as Array<{ id: string }>;
      if (dupId.length > 0) {
        res.status(409).json({ error: `NISN / NIP '${identityNumber}' sudah terdaftar dalam sistem!` });
        return;
      }

      const email = rawEmail || `${identityNumber.toLowerCase().replace(/[^a-z0-9]/g, '')}@smkn46jkt.sch.id`;
      const dupEmail = (await sql.query(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1;`,
        [email]
      )) as Array<{ id: string }>;
      if (dupEmail.length > 0) {
        res.status(409).json({ error: `Email '${email}' sudah digunakan oleh pengguna lain!` });
        return;
      }

      const id = `usr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const passwordHash = password ? hashPassword(password) : null;

      const inserted = (await sql.query(
        `INSERT INTO users (id, name, email, identity_number, password_hash, role, organization, phone, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *;`,
        [id, name, email, identityNumber, passwordHash, role, organization, phone, status]
      )) as DbUserRow[];

      const newUser = mapUserRow(inserted[0]);

      await createDbNotification(sql, {
        title: 'Akun Pengurus Baru Ditambahkan',
        message: `Akun ${newUser.name} (${newUser.organization}) berhasil didaftarkan oleh Administrator.`,
        type: 'SUCCESS',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
      });

      res.status(201).json({ user: newUser, message: 'Akun pengurus berhasil ditambahkan ke sistem!' });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.put('/api/users/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const userId = String(req.params.id);

      const existingRows = (await sql.query(`SELECT * FROM users WHERE id = $1 LIMIT 1;`, [userId])) as DbUserRow[];
      if (existingRows.length === 0) {
        res.status(404).json({ error: 'Akun pengguna tidak ditemukan!' });
        return;
      }
      const existing = existingRows[0];

      const name = typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : existing.name;
      const identityNumber =
        typeof req.body?.identityNumber === 'string' && req.body.identityNumber.trim()
          ? req.body.identityNumber.trim()
          : existing.identity_number;
      const email =
        typeof req.body?.email === 'string' && req.body.email.trim() ? req.body.email.trim() : existing.email;
      const organization =
        typeof req.body?.organization === 'string' && req.body.organization.trim()
          ? req.body.organization.trim()
          : existing.organization;
      const phone = typeof req.body?.phone === 'string' && req.body.phone.trim() ? req.body.phone.trim() : existing.phone;
      const role: Role = req.body?.role === 'ADMIN' || req.body?.role === 'USER' ? req.body.role : (existing.role as Role);
      const status =
        req.body?.status === 'MENUNGGU_ACC' || req.body?.status === 'DISETUJUI' || req.body?.status === 'DITOLAK'
          ? req.body.status
          : existing.status;
      const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';

      if (password && password.length < 6) {
        res.status(400).json({ error: 'Kata sandi minimal harus 6 karakter!' });
        return;
      }

      if (identityNumber !== existing.identity_number) {
        const dupId = (await sql.query(
          `SELECT id FROM users WHERE id <> $1 AND identity_number = $2 LIMIT 1;`,
          [userId, identityNumber]
        )) as Array<{ id: string }>;
        if (dupId.length > 0) {
          res.status(409).json({ error: `NISN / NIP '${identityNumber}' sudah digunakan oleh pengguna lain!` });
          return;
        }
      }

      if (email.toLowerCase() !== existing.email.toLowerCase()) {
        const dupEmail = (await sql.query(
          `SELECT id FROM users WHERE id <> $1 AND LOWER(email) = LOWER($2) LIMIT 1;`,
          [userId, email]
        )) as Array<{ id: string }>;
        if (dupEmail.length > 0) {
          res.status(409).json({ error: `Email '${email}' sudah digunakan oleh pengguna lain!` });
          return;
        }
      }

      const nextPasswordHash = password ? hashPassword(password) : existing.password_hash;

      const updatedRows = (await sql.query(
        `UPDATE users
         SET name = $1, email = $2, identity_number = $3, password_hash = $4, role = $5, organization = $6, phone = $7, status = $8
         WHERE id = $9
         RETURNING *;`,
        [name, email, identityNumber, nextPasswordHash, role, organization, phone, status, userId]
      )) as DbUserRow[];

      const updatedUser = mapUserRow(updatedRows[0]);

      await createDbNotification(sql, {
        title: 'Data Akun Diperbarui',
        message: `Data akun ${updatedUser.name} telah berhasil diperbarui oleh Administrator.`,
        type: 'INFO',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
      });

      res.json({ user: updatedUser, message: 'Data akun berhasil diperbarui!' });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/users/:id/approve', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const userId = String(req.params.id);

      const updatedRows = (await sql.query(
        `UPDATE users SET status = 'DISETUJUI', rejection_reason = NULL WHERE id = $1 RETURNING *;`,
        [userId]
      )) as DbUserRow[];

      if (updatedRows.length === 0) {
        res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
        return;
      }

      const user = mapUserRow(updatedRows[0]);
      await createDbNotification(sql, {
        title: 'Akun Anda Telah Di-ACC',
        message: `Akun Anda atas nama ${user.name} (${user.organization}) telah diverifikasi & di-ACC oleh Wakasek Sarpras. Anda sekarang dapat meminjam ruangan.`,
        type: 'SUCCESS',
        category: 'USER_PERSONAL',
        targetRole: 'USER',
        targetUserId: user.id,
      });

      res.json({ user });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/users/:id/reject', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const userId = String(req.params.id);
      const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Identitas tidak valid';

      const updatedRows = (await sql.query(
        `UPDATE users SET status = 'DITOLAK', rejection_reason = $1 WHERE id = $2 RETURNING *;`,
        [reason, userId]
      )) as DbUserRow[];

      if (updatedRows.length === 0) {
        res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
        return;
      }

      const user = mapUserRow(updatedRows[0]);
      await createDbNotification(sql, {
        title: 'Pendaftaran Akun Ditolak',
        message: `Akun ${user.name} (${user.organization}) ditolak oleh Wakasek Sarpras. Alasan: ${reason}`,
        type: 'ALERT',
        category: 'USER_PERSONAL',
        targetRole: 'USER',
        targetUserId: user.id,
      });

      res.json({ user });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.delete('/api/users/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const userId = String(req.params.id);

      if (req.authUser!.user.id === userId) {
        res.status(400).json({ error: 'Tidak dapat menghapus akun Anda sendiri yang sedang aktif!' });
        return;
      }

      const deletedRows = (await sql.query(
        `DELETE FROM users WHERE id = $1 RETURNING *;`,
        [userId]
      )) as DbUserRow[];

      if (deletedRows.length === 0) {
        res.status(404).json({ error: 'Akun pengguna tidak ditemukan!' });
        return;
      }

      const target = deletedRows[0];
      await createDbNotification(sql, {
        title: 'Akun Pengurus Dihapus',
        message: `Akun ${target.name} (${target.organization}) telah dihapus dari sistem Sarpras oleh Administrator.`,
        type: 'WARNING',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
      });

      res.json({ success: true, message: `Akun ${target.name} telah berhasil dihapus dari sistem!` });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // ==========================================
  // 4. CATEGORIES CRUD (ADMIN)
  // ==========================================
  app.post('/api/categories', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const icon = typeof req.body?.icon === 'string' && req.body.icon.trim() ? req.body.icon.trim() : '🏷️';
      const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';

      if (!name) {
        res.status(400).json({ error: 'Nama kategori tidak boleh kosong!' });
        return;
      }

      const dup = (await sql.query(
        `SELECT id FROM categories WHERE LOWER(name) = LOWER($1) LIMIT 1;`,
        [name]
      )) as Array<{ id: string }>;
      if (dup.length > 0) {
        res.status(409).json({ error: `Kategori "${name}" sudah ada!` });
        return;
      }

      const baseSlug =
        name
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 20) || 'KAT';

      const idCheck = (await sql.query(`SELECT id FROM categories WHERE id = $1 LIMIT 1;`, [baseSlug])) as Array<{
        id: string;
      }>;
      const id = idCheck.length > 0 ? `${baseSlug}_${Date.now().toString().slice(-4)}` : baseSlug;

      const maxOrderRows = (await sql.query(
        `SELECT COALESCE(MAX(sort_order), -1)::int AS max_order FROM categories;`
      )) as Array<{ max_order: number }>;
      const nextOrder = (maxOrderRows[0]?.max_order ?? -1) + 1;

      const inserted = (await sql.query(
        `INSERT INTO categories (id, name, icon, description, sort_order)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *;`,
        [id, name, icon, description, nextOrder]
      )) as Array<Record<string, any>>;

      const newCategory = mapCategoryRow(inserted[0]);

      await createDbNotification(sql, {
        title: 'Kategori Ruangan Ditambahkan',
        message: `Kategori "${newCategory.name}" telah ditambahkan oleh Admin Sarpras.`,
        type: 'SUCCESS',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
      });

      res.status(201).json({
        category: newCategory,
        message: `Kategori "${newCategory.name}" berhasil ditambahkan!`,
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.put('/api/categories/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const catId = String(req.params.id);
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const icon = typeof req.body?.icon === 'string' && req.body.icon.trim() ? req.body.icon.trim() : '🏷️';
      const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';

      if (!name) {
        res.status(400).json({ error: 'Nama kategori tidak boleh kosong!' });
        return;
      }

      const dup = (await sql.query(
        `SELECT id FROM categories WHERE id <> $1 AND LOWER(name) = LOWER($2) LIMIT 1;`,
        [catId, name]
      )) as Array<{ id: string }>;
      if (dup.length > 0) {
        res.status(409).json({ error: `Nama kategori "${name}" sudah digunakan!` });
        return;
      }

      const updated = (await sql.query(
        `UPDATE categories SET name = $1, icon = $2, description = $3 WHERE id = $4 RETURNING *;`,
        [name, icon, description, catId]
      )) as Array<Record<string, any>>;

      if (updated.length === 0) {
        res.status(404).json({ error: 'Kategori tidak ditemukan!' });
        return;
      }

      const category = mapCategoryRow(updated[0]);

      await createDbNotification(sql, {
        title: 'Kategori Ruangan Diperbarui',
        message: `Kategori "${category.name}" telah diperbarui oleh Admin Sarpras.`,
        type: 'INFO',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
      });

      res.json({ category, message: 'Kategori berhasil diperbarui!' });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.delete('/api/categories/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const catId = String(req.params.id);

      const catRows = (await sql.query(`SELECT * FROM categories WHERE id = $1 LIMIT 1;`, [catId])) as Array<
        Record<string, any>
      >;
      if (catRows.length === 0) {
        res.status(404).json({ error: 'Kategori tidak ditemukan!' });
        return;
      }
      const target = mapCategoryRow(catRows[0]);

      const countCats = (await sql.query(`SELECT COUNT(*)::int AS cnt FROM categories;`)) as Array<{ cnt: number }>;
      if ((countCats[0]?.cnt || 0) <= 1) {
        res.status(400).json({ error: 'Minimal harus ada 1 kategori ruangan di dalam sistem.' });
        return;
      }

      const roomsUsing = (await sql.query(
        `SELECT COUNT(*)::int AS cnt FROM rooms WHERE category = $1;`,
        [catId]
      )) as Array<{ cnt: number }>;
      const usedCount = roomsUsing[0]?.cnt || 0;
      if (usedCount > 0) {
        res.status(409).json({
          error: `Kategori "${target.name}" masih digunakan oleh ${usedCount} ruangan. Pindahkan kategori ruangan tersebut terlebih dahulu sebelum menghapus.`,
        });
        return;
      }

      await sql.query(`DELETE FROM categories WHERE id = $1;`, [catId]);

      await createDbNotification(sql, {
        title: 'Kategori Ruangan Dihapus',
        message: `Kategori "${target.name}" telah dihapus oleh Admin Sarpras.`,
        type: 'WARNING',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
      });

      res.json({ success: true, message: `Kategori "${target.name}" berhasil dihapus.` });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // ==========================================
  // 5. ROOMS CRUD (ADMIN)
  // ==========================================
  app.post('/api/rooms', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
      const category = typeof req.body?.category === 'string' ? req.body.category.trim() : 'LAB_KOMPUTER';
      const floor = Number(req.body?.floor ?? 1);
      const building = typeof req.body?.building === 'string' ? req.body.building.trim() : 'Gedung Utama';
      const capacity = Number(req.body?.capacity ?? 30);
      if (!Number.isFinite(floor) || floor < 1 || !Number.isFinite(capacity) || capacity < 1) {
        res.status(400).json({ error: 'Lantai dan kapasitas ruangan harus berupa angka positif yang valid.' });
        return;
      }
      const facilities = Array.isArray(req.body?.facilities) ? req.body.facilities.map(String) : [];
      const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
      const status = typeof req.body?.status === 'string' ? req.body.status : 'TERSEDIA';
      const picName = typeof req.body?.picName === 'string' ? req.body.picName.trim() : '';
      const picPhone = typeof req.body?.picPhone === 'string' ? req.body.picPhone.trim() : '';
      const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';

      if (!name || !code) {
        res.status(400).json({ error: 'Nama ruangan dan kode ruangan wajib diisi!' });
        return;
      }

      const dupCode = (await sql.query(`SELECT id FROM rooms WHERE LOWER(code) = LOWER($1) LIMIT 1;`, [code])) as Array<{
        id: string;
      }>;
      if (dupCode.length > 0) {
        res.status(409).json({ error: `Kode ruangan "${code}" sudah digunakan!` });
        return;
      }

      const id = `room-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const inserted = (await sql.query(
        `INSERT INTO rooms (id, code, name, category, floor, building, capacity, facilities, image_url, status, pic_name, pic_phone, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13)
         RETURNING *;`,
        [
          id,
          code,
          name,
          category,
          floor,
          building,
          capacity,
          JSON.stringify(facilities),
          imageUrl,
          status,
          picName,
          picPhone,
          description,
        ]
      )) as Array<Record<string, any>>;

      const newRoom = mapRoomRow(inserted[0]);
      await createDbNotification(sql, {
        title: 'Ruangan Baru Ditambahkan',
        message: `Ruangan ${newRoom.name} (${newRoom.code}) telah ditambahkan ke sistem.`,
        type: 'INFO',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
      });

      res.status(201).json({ room: newRoom });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.put('/api/rooms/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const roomId = String(req.params.id);

      const existingRows = (await sql.query(`SELECT * FROM rooms WHERE id = $1 LIMIT 1;`, [roomId])) as Array<
        Record<string, any>
      >;
      if (existingRows.length === 0) {
        res.status(404).json({ error: 'Ruangan tidak ditemukan!' });
        return;
      }

      const existing = mapRoomRow(existingRows[0]);
      const code = typeof req.body?.code === 'string' && req.body.code.trim() ? req.body.code.trim() : existing.code;

      if (code.toLowerCase() !== existing.code.toLowerCase()) {
        const dup = (await sql.query(
          `SELECT id FROM rooms WHERE id <> $1 AND LOWER(code) = LOWER($2) LIMIT 1;`,
          [roomId, code]
        )) as Array<{ id: string }>;
        if (dup.length > 0) {
          res.status(409).json({ error: `Kode ruangan "${code}" sudah digunakan!` });
          return;
        }
      }

      const name = typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim() : existing.name;
      const category = typeof req.body?.category === 'string' ? req.body.category.trim() : existing.category;
      const floor = req.body?.floor !== undefined ? Number(req.body.floor) : existing.floor;
      const building = typeof req.body?.building === 'string' ? req.body.building.trim() : existing.building;
      const capacity = req.body?.capacity !== undefined ? Number(req.body.capacity) : existing.capacity;
      if (!Number.isFinite(floor) || floor < 1 || !Number.isFinite(capacity) || capacity < 1) {
        res.status(400).json({ error: 'Lantai dan kapasitas ruangan harus berupa angka positif yang valid.' });
        return;
      }
      const facilities = Array.isArray(req.body?.facilities) ? req.body.facilities.map(String) : existing.facilities;
      const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : existing.imageUrl;
      const status = typeof req.body?.status === 'string' ? req.body.status : existing.status;
      const picName = typeof req.body?.picName === 'string' ? req.body.picName.trim() : existing.picName;
      const picPhone = typeof req.body?.picPhone === 'string' ? req.body.picPhone.trim() : existing.picPhone;
      const description = typeof req.body?.description === 'string' ? req.body.description.trim() : existing.description;

      const updated = (await sql.query(
        `UPDATE rooms
         SET code = $1, name = $2, category = $3, floor = $4, building = $5, capacity = $6,
             facilities = $7::jsonb, image_url = $8, status = $9, pic_name = $10, pic_phone = $11, description = $12
         WHERE id = $13
         RETURNING *;`,
        [
          code,
          name,
          category,
          floor,
          building,
          capacity,
          JSON.stringify(facilities),
          imageUrl,
          status,
          picName,
          picPhone,
          description,
          roomId,
        ]
      )) as Array<Record<string, any>>;

      res.json({ room: mapRoomRow(updated[0]) });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.delete('/api/rooms/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const roomId = String(req.params.id);

      const deleted = (await sql.query(`DELETE FROM rooms WHERE id = $1 RETURNING *;`, [roomId])) as Array<
        Record<string, any>
      >;
      if (deleted.length === 0) {
        res.status(404).json({ error: 'Ruangan tidak ditemukan!' });
        return;
      }

      const target = mapRoomRow(deleted[0]);
      await createDbNotification(sql, {
        title: 'Ruangan Berhasil Dihapus',
        message: `Ruangan "${target.name}" (${target.code}) telah dihapus dari sistem Sarpras.`,
        type: 'INFO',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
      });

      res.json({ success: true });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // ==========================================
  // 6. BOOKINGS & WORKFLOW
  // ==========================================
  app.post('/api/bookings', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const auth = req.authUser!.user;

      if (auth.status !== 'DISETUJUI') {
        res.status(403).json({ error: 'Akun Anda belum disetujui (ACC) oleh Wakasek Sarpras.' });
        return;
      }

      const roomId = typeof req.body?.roomId === 'string' ? req.body.roomId.trim() : '';
      const date = typeof req.body?.date === 'string' ? req.body.date.trim() : '';
      const startTime = typeof req.body?.startTime === 'string' ? req.body.startTime.trim() : '';
      const endTime = typeof req.body?.endTime === 'string' ? req.body.endTime.trim() : '';
      const purpose = typeof req.body?.purpose === 'string' ? req.body.purpose.trim() : '';
      const supervisorName = typeof req.body?.supervisorName === 'string' ? req.body.supervisorName.trim() : '';
      const attendeeCount = Number(req.body?.attendeeCount ?? 1);
      if (!Number.isFinite(attendeeCount) || attendeeCount < 1) {
        res.status(400).json({ error: 'Jumlah peserta harus minimal 1 orang.' });
        return;
      }
      const additionalItems = Array.isArray(req.body?.additionalItems) ? req.body.additionalItems.map(String) : [];
      const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

      if (!roomId || !date || !startTime || !endTime || !purpose || !supervisorName) {
        res.status(400).json({ error: 'Harap lengkapi semua kolom peminjaman yang wajib diisi.' });
        return;
      }

      if (startTime >= endTime) {
        res.status(400).json({ error: 'Jam selesai harus setelah jam mulai.' });
        return;
      }

      const roomRows = (await sql.query(`SELECT id, name FROM rooms WHERE id = $1 LIMIT 1;`, [roomId])) as Array<{
        id: string;
        name: string;
      }>;
      if (roomRows.length === 0) {
        res.status(404).json({ error: 'Ruangan yang dipilih tidak ditemukan.' });
        return;
      }
      const roomName = roomRows[0].name;

      // Conflict detection
      const conflicts = (await sql.query(
        `SELECT user_name, user_organization, start_time, end_time
         FROM bookings
         WHERE room_id = $1 AND date = $2
           AND status IN ('MENUNGGU', 'DISETUJUI', 'SEDANG_BERJALAN')
           AND ($3 < end_time AND start_time < $4)
         LIMIT 1;`,
        [roomId, date, startTime, endTime]
      )) as Array<{ user_name: string; user_organization: string; start_time: string; end_time: string }>;

      if (conflicts.length > 0) {
        const conf = conflicts[0];
        res.status(409).json({
          error: `Jadwal bentrok! Ruangan sudah dibooking oleh ${conf.user_name} (${conf.user_organization}) pada jam ${conf.start_time} - ${conf.end_time} WIB.`,
        });
        return;
      }

      const countRows = (await sql.query(`SELECT COUNT(*)::int AS cnt FROM bookings;`)) as Array<{ cnt: number }>;
      const seqNum = (countRows[0]?.cnt || 0) + 1;
      const year = new Date().getFullYear();
      const bookingCode = `RUK-${year}-${String(seqNum).padStart(3, '0')}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
      const id = `bk-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;

      const inserted = (await sql.query(
        `INSERT INTO bookings (
           id, booking_code, room_id, room_name, user_id, user_name, user_organization, user_phone,
           date, start_time, end_time, purpose, supervisor_name, attendee_count, additional_items, notes, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, $16, 'MENUNGGU')
         RETURNING *;`,
        [
          id,
          bookingCode,
          roomId,
          roomName,
          auth.id,
          auth.name,
          auth.organization,
          auth.phone,
          date,
          startTime,
          endTime,
          purpose,
          supervisorName,
          attendeeCount,
          JSON.stringify(additionalItems),
          notes || null,
        ]
      )) as Array<Record<string, any>>;

      const newBooking = mapBookingRow(inserted[0], true);
      await syncRoomStatusesInDb(sql);

      await createDbNotification(sql, {
        title: 'Permohonan Peminjaman Ruang Baru',
        message: `${newBooking.userName} (${newBooking.userOrganization}) mengajukan peminjaman ${newBooking.roomName} untuk tanggal ${newBooking.date} pukul ${newBooking.startTime} - ${newBooking.endTime} WIB.`,
        type: 'INFO',
        category: 'BOOKING_REQUEST',
        targetRole: 'ADMIN',
        bookingId: newBooking.id,
        roomId: newBooking.roomId,
      });

      res.status(201).json({
        booking: newBooking,
        message: `Permohonan peminjaman berhasil dikirim! Kode Tiket: ${newBooking.bookingCode}. Menunggu ACC dari Wakasek Sarpras.`,
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.put('/api/bookings/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const bookingId = String(req.params.id);
      const auth = req.authUser!.user;

      const existingRows = (await sql.query(`SELECT * FROM bookings WHERE id = $1 LIMIT 1;`, [bookingId])) as Array<
        Record<string, any>
      >;
      if (existingRows.length === 0) {
        res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
        return;
      }

      const existing = mapBookingRow(existingRows[0], true);
      if (auth.role !== 'ADMIN' && existing.userId !== auth.id) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengubah peminjaman ini.' });
        return;
      }
      if (auth.role !== 'ADMIN' && existing.status !== 'MENUNGGU') {
        res.status(400).json({ error: 'Hanya permohonan berstatus Menunggu ACC yang dapat diubah.' });
        return;
      }

      const roomId = typeof req.body?.roomId === 'string' && req.body.roomId.trim() ? req.body.roomId.trim() : existing.roomId;
      const date = typeof req.body?.date === 'string' && req.body.date.trim() ? req.body.date.trim() : existing.date;
      const startTime =
        typeof req.body?.startTime === 'string' && req.body.startTime.trim() ? req.body.startTime.trim() : existing.startTime;
      const endTime =
        typeof req.body?.endTime === 'string' && req.body.endTime.trim() ? req.body.endTime.trim() : existing.endTime;
      const purpose =
        typeof req.body?.purpose === 'string' && req.body.purpose.trim() ? req.body.purpose.trim() : existing.purpose;
      const supervisorName =
        typeof req.body?.supervisorName === 'string' && req.body.supervisorName.trim()
          ? req.body.supervisorName.trim()
          : existing.supervisorName;
      const attendeeCount = req.body?.attendeeCount !== undefined ? Number(req.body.attendeeCount) : existing.attendeeCount;
      const additionalItems = Array.isArray(req.body?.additionalItems)
        ? req.body.additionalItems.map(String)
        : existing.additionalItems;
      const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : existing.notes || '';

      if (startTime >= endTime) {
        res.status(400).json({ error: 'Jam selesai harus setelah jam mulai.' });
        return;
      }

      const roomRows = (await sql.query(`SELECT id, name FROM rooms WHERE id = $1 LIMIT 1;`, [roomId])) as Array<{
        id: string;
        name: string;
      }>;
      const roomName = roomRows[0]?.name || existing.roomName;

      const conflicts = (await sql.query(
        `SELECT user_name, start_time, end_time
         FROM bookings
         WHERE id <> $1 AND room_id = $2 AND date = $3
           AND status IN ('MENUNGGU', 'DISETUJUI', 'SEDANG_BERJALAN')
           AND ($4 < end_time AND start_time < $5)
         LIMIT 1;`,
        [bookingId, roomId, date, startTime, endTime]
      )) as Array<{ user_name: string; start_time: string; end_time: string }>;

      if (conflicts.length > 0) {
        const conf = conflicts[0];
        res.status(409).json({
          error: `Jadwal bentrok! Ruangan sudah memiliki jadwal oleh ${conf.user_name} (${conf.start_time} - ${conf.end_time} WIB).`,
        });
        return;
      }

      const updated = (await sql.query(
        `UPDATE bookings
         SET room_id = $1, room_name = $2, date = $3, start_time = $4, end_time = $5,
             purpose = $6, supervisor_name = $7, attendee_count = $8, additional_items = $9::jsonb, notes = $10
         WHERE id = $11
         RETURNING *;`,
        [
          roomId,
          roomName,
          date,
          startTime,
          endTime,
          purpose,
          supervisorName,
          attendeeCount,
          JSON.stringify(additionalItems),
          notes || null,
          bookingId,
        ]
      )) as Array<Record<string, any>>;

      await syncRoomStatusesInDb(sql);
      res.json({
        booking: mapBookingRow(updated[0], true),
        message: 'Data peminjaman berhasil diperbarui.',
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/bookings/:id/approve', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const bookingId = String(req.params.id);
      const adminName = req.authUser!.user.name;
      const approvedAt = new Date().toISOString();

      const updated = (await sql.query(
        `UPDATE bookings SET status = 'DISETUJUI', approved_by = $1, approved_at = $2, rejection_reason = NULL WHERE id = $3 RETURNING *;`,
        [adminName, approvedAt, bookingId]
      )) as Array<Record<string, any>>;

      if (updated.length === 0) {
        res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
        return;
      }

      const booking = mapBookingRow(updated[0], true);
      await syncRoomStatusesInDb(sql);

      await createDbNotification(sql, {
        title: 'Peminjaman Ruang Disetujui!',
        message: `Peminjaman ${booking.roomName} (${booking.bookingCode}) pada ${booking.date} (${booking.startTime}-${booking.endTime}) telah DISETUJUI oleh Wakasek Sarpras. Silakan ambil kunci pada hari-H.`,
        type: 'SUCCESS',
        category: 'USER_PERSONAL',
        targetRole: 'USER',
        targetUserId: booking.userId,
        bookingId: booking.id,
        roomId: booking.roomId,
      });

      await createDbNotification(sql, {
        title: `Ruangan Terbooking: ${booking.roomName}`,
        message: `${booking.roomName} telah resmi disetujui & terbooking untuk ${booking.userName} (${booking.userOrganization}) dengan agenda "${booking.purpose}" pada ${booking.date} (${booking.startTime} - ${booking.endTime} WIB).`,
        type: 'INFO',
        category: 'ROOM_BOOKED',
        bookingId: booking.id,
        roomId: booking.roomId,
      });

      res.json({ booking });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/bookings/:id/reject', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const bookingId = String(req.params.id);
      const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Ruangan tidak tersedia untuk jadwal tersebut.';

      const updated = (await sql.query(
        `UPDATE bookings SET status = 'DITOLAK', rejection_reason = $1 WHERE id = $2 RETURNING *;`,
        [reason, bookingId]
      )) as Array<Record<string, any>>;

      if (updated.length === 0) {
        res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
        return;
      }

      const booking = mapBookingRow(updated[0], true);
      await syncRoomStatusesInDb(sql);

      await createDbNotification(sql, {
        title: 'Peminjaman Ruang Ditolak',
        message: `Peminjaman ${booking.roomName} (${booking.bookingCode}) ditolak oleh Wakasek Sarpras. Alasan: ${reason}`,
        type: 'ALERT',
        category: 'USER_PERSONAL',
        targetRole: 'USER',
        targetUserId: booking.userId,
        bookingId: booking.id,
        roomId: booking.roomId,
      });

      res.json({ booking });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/bookings/:id/start', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const bookingId = String(req.params.id);

      const updated = (await sql.query(
        `UPDATE bookings SET status = 'SEDANG_BERJALAN' WHERE id = $1 RETURNING *;`,
        [bookingId]
      )) as Array<Record<string, any>>;

      if (updated.length === 0) {
        res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
        return;
      }

      const booking = mapBookingRow(updated[0], true);
      await syncRoomStatusesInDb(sql);

      await createDbNotification(sql, {
        title: `Kegiatan Dimulai: ${booking.roomName}`,
        message: `Ruangan ${booking.roomName} saat ini mulai aktif digunakan oleh ${booking.userName} (${booking.userOrganization}) untuk agenda "${booking.purpose}".`,
        type: 'WARNING',
        category: 'ROOM_STARTED',
        bookingId: booking.id,
        roomId: booking.roomId,
      });

      res.json({ booking });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/bookings/:id/complete', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const bookingId = String(req.params.id);
      const returnedAt = new Date().toISOString();

      const updated = (await sql.query(
        `UPDATE bookings SET status = 'SELESAI', returned_at = $1 WHERE id = $2 RETURNING *;`,
        [returnedAt, bookingId]
      )) as Array<Record<string, any>>;

      if (updated.length === 0) {
        res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
        return;
      }

      const booking = mapBookingRow(updated[0], true);
      await syncRoomStatusesInDb(sql);

      await createDbNotification(sql, {
        title: 'Ruangan Selesai Digunakan',
        message: `Peminjaman ${booking.roomName} (${booking.bookingCode}) telah selesai. Ruangan telah dikembalikan dalam keadaan bersih & rapi.`,
        type: 'SUCCESS',
        category: 'ADMIN_AUDIT',
        targetRole: 'ADMIN',
        bookingId: booking.id,
        roomId: booking.roomId,
      });

      res.json({ booking });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.delete('/api/bookings/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const bookingId = String(req.params.id);
      const auth = req.authUser!.user;

      if (auth.role === 'ADMIN') {
        await sql.query(`DELETE FROM bookings WHERE id = $1;`, [bookingId]);
      } else {
        const result = (await sql.query(
          `DELETE FROM bookings WHERE id = $1 AND user_id = $2 RETURNING id;`,
          [bookingId, auth.id]
        )) as Array<{ id: string }>;
        if (result.length === 0) {
          res.status(403).json({ error: 'Peminjaman tidak ditemukan atau bukan milik akun Anda.' });
          return;
        }
      }

      await syncRoomStatusesInDb(sql);
      res.json({ success: true });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/bookings/bulk-delete', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
      if (ids.length === 0) {
        res.json({ success: true });
        return;
      }

      const auth = req.authUser!.user;
      if (auth.role === 'ADMIN') {
        await sql.query(`DELETE FROM bookings WHERE id = ANY($1::text[]);`, [ids]);
      } else {
        await sql.query(`DELETE FROM bookings WHERE id = ANY($1::text[]) AND user_id = $2;`, [ids, auth.id]);
      }

      await syncRoomStatusesInDb(sql);
      res.json({ success: true });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // ==========================================
  // 7. NOTIFICATIONS
  // ==========================================
  app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const notifId = String(req.params.id);
      const auth = req.authUser!.user;

      if (auth.role === 'ADMIN') {
        await sql.query(
          `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND (target_role = 'ADMIN' OR target_role IS NULL);`,
          [notifId]
        );
      } else {
        await sql.query(
          `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND ((target_role = 'USER' AND (target_user_id IS NULL OR target_user_id = $2)) OR (target_role IS NULL AND target_user_id IS NULL));`,
          [notifId, auth.id]
        );
      }
      res.json({ success: true });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.patch('/api/notifications/read-all', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const auth = req.authUser!.user;

      if (auth.role === 'ADMIN') {
        await sql.query(
          `UPDATE notifications SET is_read = TRUE WHERE target_role = 'ADMIN' OR target_role IS NULL;`
        );
      } else {
        await sql.query(
          `UPDATE notifications SET is_read = TRUE WHERE (target_role = 'USER' AND (target_user_id IS NULL OR target_user_id = $1)) OR (target_role IS NULL AND target_user_id IS NULL);`,
          [auth.id]
        );
      }
      res.json({ success: true });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.delete('/api/notifications/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const notifId = String(req.params.id);
      const auth = req.authUser!.user;

      if (auth.role === 'ADMIN') {
        await sql.query(
          `DELETE FROM notifications WHERE id = $1 AND (target_role = 'ADMIN' OR target_role IS NULL);`,
          [notifId]
        );
      } else {
        await sql.query(
          `DELETE FROM notifications WHERE id = $1 AND ((target_role = 'USER' AND (target_user_id IS NULL OR target_user_id = $2)) OR (target_role IS NULL AND target_user_id IS NULL));`,
          [notifId, auth.id]
        );
      }
      res.json({ success: true });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/notifications/bulk-delete', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
      if (ids.length === 0) {
        res.json({ success: true });
        return;
      }

      const auth = req.authUser!.user;
      if (auth.role === 'ADMIN') {
        await sql.query(
          `DELETE FROM notifications WHERE id = ANY($1::text[]) AND (target_role = 'ADMIN' OR target_role IS NULL);`,
          [ids]
        );
      } else {
        await sql.query(
          `DELETE FROM notifications WHERE id = ANY($1::text[]) AND ((target_role = 'USER' AND (target_user_id IS NULL OR target_user_id = $2)) OR (target_role IS NULL AND target_user_id IS NULL));`,
          [ids, auth.id]
        );
      }
      res.json({ success: true });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // ==========================================
  // 8. ADMIN ONE-TIME LOCAL DATA IMPORT
  // ==========================================
  app.post('/api/admin/import-local', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const sql = await ensureDbInitialized();
      const categories = Array.isArray(req.body?.categories) ? req.body.categories : [];
      const rooms = Array.isArray(req.body?.rooms) ? req.body.rooms : [];
      const users = Array.isArray(req.body?.users) ? req.body.users : [];
      const bookings = Array.isArray(req.body?.bookings) ? req.body.bookings : [];
      const notifications = Array.isArray(req.body?.notifications) ? req.body.notifications : [];

      for (let i = 0; i < categories.length; i++) {
        const c = categories[i];
        if (!c?.id || !c?.name) continue;
        await sql.query(
          `INSERT INTO categories (id, name, icon, description, sort_order)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon, description = EXCLUDED.description;`,
          [String(c.id), String(c.name), String(c.icon || '🏷️'), String(c.description || ''), i]
        );
      }

      for (const r of rooms) {
        if (!r?.id || !r?.code || !r?.name) continue;
        await sql.query(
          `INSERT INTO rooms (id, code, name, category, floor, building, capacity, facilities, image_url, status, pic_name, pic_phone, description)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13)
           ON CONFLICT (id) DO UPDATE SET
             code = EXCLUDED.code, name = EXCLUDED.name, category = EXCLUDED.category,
             floor = EXCLUDED.floor, building = EXCLUDED.building, capacity = EXCLUDED.capacity,
             facilities = EXCLUDED.facilities, image_url = EXCLUDED.image_url, status = EXCLUDED.status,
             pic_name = EXCLUDED.pic_name, pic_phone = EXCLUDED.pic_phone, description = EXCLUDED.description;`,
          [
            String(r.id),
            String(r.code),
            String(r.name),
            String(r.category || 'LAB_KOMPUTER'),
            Number(r.floor || 1),
            String(r.building || ''),
            Number(r.capacity || 30),
            JSON.stringify(Array.isArray(r.facilities) ? r.facilities.map(String) : []),
            String(r.imageUrl || ''),
            String(r.status || 'TERSEDIA'),
            String(r.picName || ''),
            String(r.picPhone || ''),
            String(r.description || ''),
          ]
        );
      }

      for (const u of users) {
        if (!u?.id || !u?.email || !u?.identityNumber || !u?.name) continue;
        const passwordHash = typeof u.password === 'string' && u.password.trim().length >= 6
          ? hashPassword(u.password.trim())
          : null;
        await sql.query(
          `INSERT INTO users (id, name, email, identity_number, password_hash, role, organization, phone, status, rejection_reason)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT (id) DO NOTHING;`,
          [
            String(u.id),
            String(u.name),
            String(u.email),
            String(u.identityNumber),
            passwordHash,
            u.role === 'ADMIN' ? 'ADMIN' : 'USER',
            String(u.organization || ''),
            String(u.phone || ''),
            u.status === 'MENUNGGU_ACC' || u.status === 'DITOLAK' ? u.status : 'DISETUJUI',
            u.rejectionReason ? String(u.rejectionReason) : null,
          ]
        );
      }

      for (const b of bookings) {
        if (!b?.id || !b?.bookingCode || !b?.roomId || !b?.userId) continue;
        await sql.query(
          `INSERT INTO bookings (
             id, booking_code, room_id, room_name, user_id, user_name, user_organization, user_phone,
             date, start_time, end_time, purpose, supervisor_name, attendee_count, additional_items,
             notes, status, rejection_reason, approved_by, approved_at, returned_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, $16, $17, $18, $19, $20, $21)
           ON CONFLICT (id) DO NOTHING;`,
          [
            String(b.id),
            String(b.bookingCode),
            String(b.roomId),
            String(b.roomName || ''),
            String(b.userId),
            String(b.userName || ''),
            String(b.userOrganization || ''),
            String(b.userPhone || ''),
            String(b.date || ''),
            String(b.startTime || '08:00'),
            String(b.endTime || '10:00'),
            String(b.purpose || ''),
            String(b.supervisorName || ''),
            Number(b.attendeeCount || 1),
            JSON.stringify(Array.isArray(b.additionalItems) ? b.additionalItems.map(String) : []),
            b.notes ? String(b.notes) : null,
            (b.status as BookingStatus) || 'MENUNGGU',
            b.rejectionReason ? String(b.rejectionReason) : null,
            b.approvedBy ? String(b.approvedBy) : null,
            b.approvedAt ? String(b.approvedAt) : null,
            b.returnedAt ? String(b.returnedAt) : null,
          ]
        );
      }

      for (const n of notifications) {
        if (!n?.id || !n?.title || !n?.message) continue;
        await sql.query(
          `INSERT INTO notifications (id, title, message, type, category, target_role, target_user_id, timestamp, is_read, link_action, room_id, booking_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           ON CONFLICT (id) DO NOTHING;`,
          [
            String(n.id),
            String(n.title),
            String(n.message),
            String(n.type || 'INFO'),
            n.category ? String(n.category) : null,
            n.targetRole ? String(n.targetRole) : null,
            n.targetUserId ? String(n.targetUserId) : null,
            String(n.timestamp || 'Baru saja'),
            Boolean(n.isRead),
            n.linkAction ? String(n.linkAction) : null,
            n.roomId ? String(n.roomId) : null,
            n.bookingId ? String(n.bookingId) : null,
          ]
        );
      }

      await syncRoomStatusesInDb(sql);
      res.json({ success: true, message: 'Data lokal berhasil diimpor ke database NeonDB!' });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // Ensure unknown /api/* routes return JSON 404 rather than HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // ==========================================
  // 9. VITE MIDDLEWARE (DEV) / STATIC DIST (PROD)
  // ==========================================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output tidak ditemukan.');
      }
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RUKI Sarpras server berjalan pada http://0.0.0.0:${PORT}`);
  });
}

startServer();
