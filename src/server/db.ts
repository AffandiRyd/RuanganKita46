import { neon } from '@neondatabase/serverless';
import type {
  Room,
  RoomCategoryItem,
  User,
  Booking,
  NotificationItem,
  Role,
  UserStatus,
  RoomStatus,
  BookingStatus,
  NotificationCategory,
} from '../types/index.ts';

export class MissingDatabaseConfigError extends Error {
  constructor(message = 'DATABASE_URL belum dikonfigurasi pada Secrets server.') {
    super(message);
    this.name = 'MissingDatabaseConfigError';
  }
}

export class InvalidDatabaseConfigError extends Error {
  constructor(message = 'Format DATABASE_URL tidak valid. Salin connection string postgresql://... dari neondb.com.') {
    super(message);
    this.name = 'InvalidDatabaseConfigError';
  }
}

type NeonSqlClient = ReturnType<typeof neon>;

let cachedUrl: string | null = null;
let cachedClient: NeonSqlClient | null = null;
let initPromise: Promise<void> | null = null;
let initializedForUrl: string | null = null;

export function normalizeDatabaseUrl(rawInput: string | undefined): string {
  let cleaned = (rawInput || '').trim();
  if (!cleaned) return '';

  // Strip accidental "DATABASE_URL=" prefix
  if (/^DATABASE_URL\s*=/i.test(cleaned)) {
    cleaned = cleaned.replace(/^DATABASE_URL\s*=/i, '').trim();
  }

  // Strip accidental "psql " prefix from Neon dashboard snippet
  if (/^psql\s+/i.test(cleaned)) {
    cleaned = cleaned.replace(/^psql\s+/i, '').trim();
  }

  // Strip matching outer single or double quotes
  if (
    (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
    (cleaned.startsWith('"') && cleaned.endsWith('"'))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  return cleaned;
}

export function getSqlClient(): NeonSqlClient {
  const url = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!url) {
    throw new MissingDatabaseConfigError();
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
      throw new InvalidDatabaseConfigError(
        'Format DATABASE_URL harus diawali postgresql:// atau postgres:// dari neondb.com.'
      );
    }
  } catch (err) {
    if (err instanceof InvalidDatabaseConfigError) throw err;
    throw new InvalidDatabaseConfigError(
      'Format DATABASE_URL tidak valid. Pastikan hanya memasukkan URL postgresql://... dari neondb.com tanpa karakter tambahan.'
    );
  }
  if (!cachedClient || cachedUrl !== url) {
    cachedClient = neon(url);
    cachedUrl = url;
    initPromise = null;
    initializedForUrl = null;
  }
  return cachedClient;
}

export function getJakartaNow(): { dateStr: string; timeStr: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const lookup = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const dateStr = `${lookup('year')}-${lookup('month')}-${lookup('day')}`;
  const hour = lookup('hour') === '24' ? '00' : lookup('hour');
  const timeStr = `${hour}:${lookup('minute')}`;
  return { dateStr, timeStr };
}

export async function ensureDbInitialized(): Promise<NeonSqlClient> {
  const sql = getSqlClient();
  const currentUrl = normalizeDatabaseUrl(process.env.DATABASE_URL);

  if (initializedForUrl === currentUrl) {
    return sql;
  }

  if (!initPromise) {
    initPromise = (async () => {
      await sql.query(`
        CREATE TABLE IF NOT EXISTS categories (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          icon TEXT NOT NULL DEFAULT '🏷️',
          description TEXT NOT NULL DEFAULT '',
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await sql.query(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          identity_number TEXT NOT NULL UNIQUE,
          password_hash TEXT,
          role TEXT NOT NULL DEFAULT 'USER',
          organization TEXT NOT NULL,
          phone TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'MENUNGGU_ACC',
          rejection_reason TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await sql.query(`
        CREATE TABLE IF NOT EXISTS rooms (
          id TEXT PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          floor INTEGER NOT NULL DEFAULT 1,
          building TEXT NOT NULL,
          capacity INTEGER NOT NULL DEFAULT 30,
          facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
          image_url TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'TERSEDIA',
          pic_name TEXT NOT NULL,
          pic_phone TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await sql.query(`
        CREATE TABLE IF NOT EXISTS bookings (
          id TEXT PRIMARY KEY,
          booking_code TEXT NOT NULL UNIQUE,
          room_id TEXT NOT NULL,
          room_name TEXT NOT NULL,
          user_id TEXT NOT NULL,
          user_name TEXT NOT NULL,
          user_organization TEXT NOT NULL,
          user_phone TEXT NOT NULL,
          date TEXT NOT NULL,
          start_time TEXT NOT NULL,
          end_time TEXT NOT NULL,
          purpose TEXT NOT NULL,
          supervisor_name TEXT NOT NULL,
          attendee_count INTEGER NOT NULL DEFAULT 1,
          additional_items JSONB NOT NULL DEFAULT '[]'::jsonb,
          notes TEXT,
          status TEXT NOT NULL DEFAULT 'MENUNGGU',
          rejection_reason TEXT,
          approved_by TEXT,
          approved_at TEXT,
          returned_at TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await sql.query(`
        CREATE TABLE IF NOT EXISTS notifications (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          type TEXT NOT NULL DEFAULT 'INFO',
          category TEXT,
          target_role TEXT,
          target_user_id TEXT,
          timestamp TEXT NOT NULL,
          is_read BOOLEAN NOT NULL DEFAULT FALSE,
          link_action TEXT,
          room_id TEXT,
          booking_id TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await sql.query(`
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL DEFAULT '{}'::jsonb
        );
      `);

      await sql.query(`CREATE INDEX IF NOT EXISTS idx_bookings_lookup ON bookings (room_id, date, status);`);
      await sql.query(`CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));`);

      initializedForUrl = currentUrl;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }

  await initPromise;
  return sql;
}

export interface DbUserRow {
  id: string;
  name: string;
  email: string;
  identity_number: string;
  password_hash: string | null;
  role: string;
  organization: string;
  phone: string;
  status: string;
  rejection_reason: string | null;
  created_at: string | Date;
}

export function mapUserRow(row: DbUserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    identityNumber: row.identity_number,
    role: (row.role as Role) || 'USER',
    organization: row.organization,
    phone: row.phone,
    status: (row.status as UserStatus) || 'MENUNGGU_ACC',
    rejectionReason: row.rejection_reason || undefined,
    hasPassword: Boolean(row.password_hash),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export function mapCategoryRow(row: Record<string, any>): RoomCategoryItem {
  return {
    id: String(row.id),
    name: String(row.name),
    icon: row.icon ? String(row.icon) : '🏷️',
    description: row.description ? String(row.description) : '',
  };
}

export function mapRoomRow(row: Record<string, any>): Room {
  const facilities = Array.isArray(row.facilities)
    ? row.facilities.map(String)
    : typeof row.facilities === 'string'
    ? JSON.parse(row.facilities)
    : [];

  return {
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    category: String(row.category),
    floor: Number(row.floor),
    building: String(row.building),
    capacity: Number(row.capacity),
    facilities,
    imageUrl: String(row.image_url || ''),
    status: (row.status as RoomStatus) || 'TERSEDIA',
    picName: String(row.pic_name),
    picPhone: String(row.pic_phone),
    description: String(row.description || ''),
  };
}

export function mapBookingRow(row: Record<string, any>, includePrivatePhone = true): Booking {
  const additionalItems = Array.isArray(row.additional_items)
    ? row.additional_items.map(String)
    : typeof row.additional_items === 'string'
    ? JSON.parse(row.additional_items)
    : [];

  return {
    id: String(row.id),
    bookingCode: String(row.booking_code),
    roomId: String(row.room_id),
    roomName: String(row.room_name),
    userId: String(row.user_id),
    userName: String(row.user_name),
    userOrganization: String(row.user_organization),
    userPhone: includePrivatePhone ? String(row.user_phone || '') : '',
    date: String(row.date),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    purpose: String(row.purpose),
    supervisorName: String(row.supervisor_name),
    attendeeCount: Number(row.attendee_count || 1),
    additionalItems,
    notes: row.notes ? String(row.notes) : undefined,
    status: (row.status as BookingStatus) || 'MENUNGGU',
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : undefined,
    approvedBy: row.approved_by ? String(row.approved_by) : undefined,
    approvedAt: row.approved_at ? String(row.approved_at) : undefined,
    returnedAt: row.returned_at ? String(row.returned_at) : undefined,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export function mapNotificationRow(row: Record<string, any>): NotificationItem {
  return {
    id: String(row.id),
    title: String(row.title),
    message: String(row.message),
    type: (row.type as NotificationItem['type']) || 'INFO',
    category: (row.category as NotificationCategory) || undefined,
    targetRole: (row.target_role as Role) || undefined,
    targetUserId: row.target_user_id ? String(row.target_user_id) : undefined,
    timestamp: String(row.timestamp || 'Baru saja'),
    isRead: Boolean(row.is_read),
    linkAction: row.link_action ? String(row.link_action) : undefined,
    roomId: row.room_id ? String(row.room_id) : undefined,
    bookingId: row.booking_id ? String(row.booking_id) : undefined,
  };
}

export async function syncRoomStatusesInDb(sql: NeonSqlClient): Promise<void> {
  const { dateStr, timeStr } = getJakartaNow();
  const roomRows = (await sql.query(`SELECT id, status FROM rooms;`)) as Array<{ id: string; status: string }>;
  const todayBookings = (await sql.query(
    `SELECT room_id, start_time, end_time, status
     FROM bookings
     WHERE date = $1 AND status IN ('SEDANG_BERJALAN', 'DISETUJUI');`,
    [dateStr]
  )) as Array<{ room_id: string; start_time: string; end_time: string; status: string }>;

  for (const room of roomRows) {
    if (room.status === 'MAINTENANCE') continue;

    const roomBookings = todayBookings.filter((b) => b.room_id === room.id);
    const inUse = roomBookings.some(
      (b) =>
        b.status === 'SEDANG_BERJALAN' ||
        (b.status === 'DISETUJUI' && b.start_time <= timeStr && b.end_time >= timeStr)
    );

    let nextStatus: RoomStatus = 'TERSEDIA';
    if (inUse) {
      nextStatus = 'DIGUNAKAN';
    } else {
      const bookedLater = roomBookings.some(
        (b) => b.status === 'DISETUJUI' && b.start_time > timeStr
      );
      if (bookedLater) {
        nextStatus = 'DIBOOKING';
      }
    }

    if (room.status !== nextStatus) {
      await sql.query(`UPDATE rooms SET status = $1 WHERE id = $2;`, [nextStatus, room.id]);
    }
  }
}

export async function createDbNotification(
  sql: NeonSqlClient,
  item: Omit<NotificationItem, 'id' | 'timestamp' | 'isRead'>
): Promise<NotificationItem> {
  const id = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const timestamp = 'Baru saja';
  const rows = (await sql.query(
    `INSERT INTO notifications (id, title, message, type, category, target_role, target_user_id, timestamp, is_read, link_action, room_id, booking_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, $9, $10, $11)
     RETURNING *;`,
    [
      id,
      item.title,
      item.message,
      item.type,
      item.category || null,
      item.targetRole || null,
      item.targetUserId || null,
      timestamp,
      item.linkAction || null,
      item.roomId || null,
      item.bookingId || null,
    ]
  )) as Array<Record<string, any>>;

  return mapNotificationRow(rows[0]);
}
