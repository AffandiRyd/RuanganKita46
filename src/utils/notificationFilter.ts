import { NotificationItem, User } from '../types';

/**
 * Filter notifikasi berdasarkan hak akses & konteks tampilan:
 * 1. Landing (Tanpa Login / currentUser === null):
 *    HANYA menampilkan info terkini tentang:
 *    - Ruangan yang sudah terbooking (ROOM_BOOKED)
 *    - Ruangan yang baru dimulai / sedang berjalan (ROOM_STARTED)
 * 2. Pengurus (currentUser.role === 'USER'):
 *    - Notifikasi khusus dirinya sendiri (targetUserId === currentUser.id)
 *    - Info publik ruangan yang terbooking & baru dimulai (ROOM_BOOKED, ROOM_STARTED)
 *    - TIDAK menampilkan notifikasi operasional admin (ACC akun, ACC permohonan lain, audit)
 * 3. Admin (currentUser.role === 'ADMIN'):
 *    - Permohonan pinjam baru masuk (BOOKING_REQUEST)
 *    - Pendaftaran akun baru masuk (ACCOUNT_REQUEST)
 *    - Info ruangan terbooking & baru dimulai (ROOM_BOOKED, ROOM_STARTED)
 *    - Log audit & pengembalian ruangan (ADMIN_AUDIT)
 *    - TIDAK menampilkan pesan personal khusus siswa lain
 */
export function isNotificationVisibleForUser(
  notif: NotificationItem,
  currentUser: User | null
): boolean {
  // 1. Landing Page (Tamu / Tanpa Login)
  if (!currentUser) {
    if (notif.category === 'ROOM_BOOKED' || notif.category === 'ROOM_STARTED') {
      return true;
    }
    // Fallback deteksi teks untuk data lama
    if (!notif.targetRole && !notif.targetUserId) {
      const titleLower = notif.title.toLowerCase();
      const msgLower = notif.message.toLowerCase();
      if (
        titleLower.includes('terbooking') ||
        titleLower.includes('dimulai') ||
        titleLower.includes('sedang digunakan') ||
        titleLower.includes('aktif digunakan') ||
        msgLower.includes('terbooking') ||
        msgLower.includes('aktif digunakan')
      ) {
        return true;
      }
    }
    return false;
  }

  // 2. Pengurus Kelas / Ekskul (USER)
  if (currentUser.role === 'USER') {
    // Pesan khusus untuk pengurus ini
    if (notif.targetUserId && notif.targetUserId === currentUser.id) {
      return true;
    }

    // Info publik keterisian ruangan (terbooking & baru dimulai)
    if (notif.category === 'ROOM_BOOKED' || notif.category === 'ROOM_STARTED') {
      return true;
    }

    // Notifikasi role USER umum tanpa target user tertentu (broadcast pengurus)
    if (
      notif.targetRole === 'USER' &&
      !notif.targetUserId &&
      notif.category !== 'ADMIN_AUDIT' &&
      notif.category !== 'BOOKING_REQUEST' &&
      notif.category !== 'ACCOUNT_REQUEST'
    ) {
      return true;
    }

    // Fallback deteksi judul publik
    if (!notif.targetRole && !notif.targetUserId) {
      const titleLower = notif.title.toLowerCase();
      if (
        titleLower.includes('terbooking') ||
        titleLower.includes('dimulai') ||
        titleLower.includes('sedang digunakan')
      ) {
        return true;
      }
    }

    return false;
  }

  // 3. Admin Sarpras (ADMIN)
  if (currentUser.role === 'ADMIN') {
    // Notifikasi operasional admin
    if (notif.targetRole === 'ADMIN') {
      return true;
    }

    // Kategori admin & info publik ruangan
    if (
      notif.category === 'BOOKING_REQUEST' ||
      notif.category === 'ACCOUNT_REQUEST' ||
      notif.category === 'ADMIN_AUDIT' ||
      notif.category === 'ROOM_BOOKED' ||
      notif.category === 'ROOM_STARTED'
    ) {
      return true;
    }

    // Jika umum dan tidak ditujukan khusus untuk user lain
    if (!notif.targetUserId && !notif.targetRole) {
      return true;
    }

    return false;
  }

  return false;
}

export interface NotificationBadgeInfo {
  label: string;
  badgeClass: string;
  tagType: 'BOOKED' | 'STARTED' | 'PENDING' | 'ACCOUNT' | 'PERSONAL' | 'SYSTEM';
}

export function getNotificationBadgeInfo(notif: NotificationItem): NotificationBadgeInfo {
  if (notif.category === 'ROOM_BOOKED' || notif.title.toLowerCase().includes('terbooking')) {
    return {
      label: 'Ruangan Terbooking',
      badgeClass: 'bg-blue-100 text-blue-700 border-blue-200',
      tagType: 'BOOKED',
    };
  }

  if (
    notif.category === 'ROOM_STARTED' ||
    notif.title.toLowerCase().includes('dimulai') ||
    notif.title.toLowerCase().includes('sedang digunakan')
  ) {
    return {
      label: 'Kegiatan Dimulai',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
      tagType: 'STARTED',
    };
  }

  if (notif.category === 'BOOKING_REQUEST' || notif.title.toLowerCase().includes('pengajuan peminjaman') || notif.title.toLowerCase().includes('permohonan peminjaman')) {
    return {
      label: 'Permohonan Masuk (Perlu ACC)',
      badgeClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
      tagType: 'PENDING',
    };
  }

  if (notif.category === 'ACCOUNT_REQUEST' || notif.title.toLowerCase().includes('pendaftaran akun')) {
    return {
      label: 'Registrasi Pengurus Baru',
      badgeClass: 'bg-purple-100 text-purple-700 border-purple-200',
      tagType: 'ACCOUNT',
    };
  }

  if (notif.category === 'USER_PERSONAL' || notif.targetUserId) {
    const isApproved = notif.title.toLowerCase().includes('disetujui') || notif.title.toLowerCase().includes('di-acc');
    return {
      label: isApproved ? 'Peminjaman Anda Di-ACC' : 'Status Pengajuan Anda',
      badgeClass: isApproved ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-rose-100 text-rose-700 border-rose-200',
      tagType: 'PERSONAL',
    };
  }

  return {
    label: 'Info Sarpras',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    tagType: 'SYSTEM',
  };
}
