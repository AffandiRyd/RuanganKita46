export type Role = 'TAMU' | 'USER' | 'ADMIN';

export type UserStatus = 'MENUNGGU_ACC' | 'DISETUJUI' | 'DITOLAK';

export interface User {
  id: string;
  name: string;
  email: string;
  identityNumber: string; // NISN or NIP
  role: Role;
  organization: string; // e.g. "Ketua Kelas XII PPLG 1", "Ketua Ekskul Rohis", "Wakasek Sarpras"
  phone: string;
  status: UserStatus;
  rejectionReason?: string;
  password?: string;
  hasPassword?: boolean;
  createdAt: string;
  token?: string;
}

export type RoomCategory = string;

export interface RoomCategoryItem {
  id: string;
  name: string;
  icon?: string;
  description?: string;
}

export type RoomStatus = 'TERSEDIA' | 'DIGUNAKAN' | 'DIBOOKING' | 'MAINTENANCE';

export interface Room {
  id: string;
  code: string;
  name: string;
  category: RoomCategory;
  floor: number; // 1, 2, 3
  building: string; // Gedung A, Gedung B, Gedung Praktik, Aula Sasana Krida
  capacity: number;
  facilities: string[];
  imageUrl: string;
  status: RoomStatus;
  picName: string; // Penanggung Jawab Ruangan (Guru/Laboran)
  picPhone: string;
  description: string;
}

export type BookingStatus = 'MENUNGGU' | 'DISETUJUI' | 'DITOLAK' | 'SEDANG_BERJALAN' | 'SELESAI' | 'DIBATALKAN';

export interface Booking {
  id: string;
  bookingCode: string; // e.g. RUK-2026-001
  roomId: string;
  roomName: string;
  userId: string;
  userName: string;
  userOrganization: string;
  userPhone: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  purpose: string; // Agenda / keperluan
  supervisorName: string; // Nama guru pembimbing / pembina
  attendeeCount: number;
  additionalItems: string[]; // Projector, Mic, Kabel Terminal, Sound
  notes?: string;
  status: BookingStatus;
  rejectionReason?: string;
  approvedBy?: string;
  approvedAt?: string;
  returnedAt?: string;
  createdAt: string;
}

export type NotificationCategory =
  | 'ROOM_BOOKED'      // Ruangan yang sudah terbooking
  | 'ROOM_STARTED'     // Ruangan yang baru dimulai / sedang berjalan
  | 'BOOKING_REQUEST'  // Pengajuan permohonan pinjam baru (Admin)
  | 'USER_PERSONAL'    // Status permohonan khusus pengurus bersangkutan
  | 'ACCOUNT_REQUEST'  // Pendaftaran akun pengurus baru (Admin)
  | 'ADMIN_AUDIT';     // Perubahan data inventaris / akun oleh admin

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT';
  category?: NotificationCategory;
  targetRole?: Role;
  targetUserId?: string;
  timestamp: string;
  isRead: boolean;
  linkAction?: string;
  roomId?: string;
  bookingId?: string;
}

export type ThemeType = 'navy' | 'emerald' | 'slate';
