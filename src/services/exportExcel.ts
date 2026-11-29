import * as XLSX from 'xlsx';
import { Booking, BookingStatus, Room, RoomCategoryItem, User } from '../types';
import { getIndonesianDayName } from '../utils/dateFormat';

export interface ExportExcelOptions {
  categories?: RoomCategoryItem[];
  selectedRoomCategories?: string[];
  selectedStatuses?: BookingStatus[];
  includeSheets?: {
    bookings: boolean;
    rooms: boolean;
    users: boolean;
  };
}

export const exportBookingsToExcel = (
  bookings: Booking[],
  rooms: Room[],
  users: User[],
  options?: ExportExcelOptions
) => {
  const wb = XLSX.utils.book_new();
  const categories = options?.categories || [];
  const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));

  const includeBookings = options?.includeSheets?.bookings ?? true;
  const includeRooms = options?.includeSheets?.rooms ?? true;
  const includeUsers = options?.includeSheets?.users ?? true;

  const hasCategoryFilter =
    options?.selectedRoomCategories !== undefined &&
    options.selectedRoomCategories.length < categories.length;
  const selectedCategorySet = new Set(options?.selectedRoomCategories || []);
  const selectedStatusSet = options?.selectedStatuses
    ? new Set(options.selectedStatuses)
    : null;

  // 1. Data Peminjaman Ruangan
  if (includeBookings) {
    const filteredBookings = bookings
      .filter((b) => {
        if (selectedStatusSet && !selectedStatusSet.has(b.status)) {
          return false;
        }
        if (options?.selectedRoomCategories) {
          const room = roomMap.get(b.roomId);
          if (room) {
            return selectedCategorySet.has(room.category);
          }
          // Keep orphan bookings only when all categories are selected
          return !hasCategoryFilter;
        }
        return true;
      })
      .sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return a.startTime.localeCompare(b.startTime);
      });

    const bookingRows =
      filteredBookings.length > 0
        ? filteredBookings.map((b, index) => {
            const room = roomMap.get(b.roomId);
            const catLabel = room
              ? categoryNameMap.get(room.category) || room.category.replace(/_/g, ' ')
              : '-';

            return {
              'No.': index + 1,
              'Kode Tiket': b.bookingCode,
              'Nama Ruangan': b.roomName,
              'Kategori Ruangan': catLabel,
              'Nama Peminjam': b.userName,
              'Organisasi / Kelas': b.userOrganization,
              'No. WhatsApp': b.userPhone,
              'Hari': getIndonesianDayName(b.date),
              'Tanggal': b.date,
              'Jam Mulai': b.startTime,
              'Jam Selesai': b.endTime,
              'Keperluan / Agenda': b.purpose,
              'Guru Pembimbing / PJ': b.supervisorName,
              'Jumlah Peserta': b.attendeeCount,
              'Fasilitas Tambahan':
                b.additionalItems && b.additionalItems.length > 0
                  ? b.additionalItems.join(', ')
                  : '-',
              'Status Peminjaman': b.status,
              'Disetujui Oleh': b.approvedBy || '-',
              'Alasan Ditolak': b.rejectionReason || '-',
              'Catatan': b.notes || '-',
            };
          })
        : [
            {
              'No.': '-',
              'Kode Tiket': 'Tidak ada data sesuai filter kategori yang dipilih',
            },
          ];

    const wsBookings = XLSX.utils.json_to_sheet(bookingRows);

    wsBookings['!cols'] = [
      { wch: 6 },  // No
      { wch: 15 }, // Kode
      { wch: 28 }, // Ruangan
      { wch: 26 }, // Kategori Ruangan
      { wch: 24 }, // Peminjam
      { wch: 26 }, // Organisasi
      { wch: 16 }, // WhatsApp
      { wch: 12 }, // Hari
      { wch: 12 }, // Tanggal
      { wch: 10 }, // Mulai
      { wch: 10 }, // Selesai
      { wch: 42 }, // Keperluan
      { wch: 24 }, // Pembimbing
      { wch: 14 }, // Peserta
      { wch: 28 }, // Fasilitas
      { wch: 18 }, // Status
      { wch: 24 }, // Approved by
      { wch: 24 }, // Reason
      { wch: 24 }, // Notes
    ];

    XLSX.utils.book_append_sheet(wb, wsBookings, 'Laporan Peminjaman');
  }

  // 2. Data Master Ruangan
  if (includeRooms) {
    const filteredRooms = options?.selectedRoomCategories
      ? rooms.filter((r) => selectedCategorySet.has(r.category))
      : rooms;

    const roomRows =
      filteredRooms.length > 0
        ? filteredRooms.map((r, index) => ({
            'No.': index + 1,
            'Kode Ruangan': r.code,
            'Nama Ruangan': r.name,
            'Kategori': categoryNameMap.get(r.category) || r.category.replace(/_/g, ' '),
            'Gedung': r.building,
            'Lantai': `Lantai ${r.floor}`,
            'Kapasitas (Orang)': r.capacity,
            'Status Saat Ini': r.status,
            'Penanggung Jawab (PIC)': r.picName,
            'Kontak PIC': r.picPhone,
            'Fasilitas Ruangan': r.facilities.join(', '),
          }))
        : [
            {
              'No.': '-',
              'Kode Ruangan': 'Tidak ada ruangan pada kategori yang dipilih',
            },
          ];

    const wsRooms = XLSX.utils.json_to_sheet(roomRows);
    wsRooms['!cols'] = [
      { wch: 6 },
      { wch: 16 },
      { wch: 32 },
      { wch: 28 },
      { wch: 25 },
      { wch: 10 },
      { wch: 18 },
      { wch: 16 },
      { wch: 30 },
      { wch: 16 },
      { wch: 45 },
    ];
    XLSX.utils.book_append_sheet(wb, wsRooms, 'Data Master Ruangan');
  }

  // 3. Data Akun Terdaftar & Status ACC
  if (includeUsers) {
    const userRows = users.map((u, index) => ({
      'No.': index + 1,
      'Nama Lengkap': u.name,
      'NISN / NIP': u.identityNumber,
      'Organisasi / Kelas': u.organization,
      'Email': u.email,
      'No. Handphone': u.phone,
      'Role Akun': u.role,
      'Status Verifikasi (ACC)': u.status,
      'Tanggal Pendaftaran': u.createdAt ? new Date(u.createdAt).toLocaleDateString('id-ID') : '-',
      'Catatan / Alasan': u.rejectionReason || '-',
    }));

    const wsUsers = XLSX.utils.json_to_sheet(userRows);
    wsUsers['!cols'] = [
      { wch: 6 },
      { wch: 26 },
      { wch: 20 },
      { wch: 28 },
      { wch: 26 },
      { wch: 16 },
      { wch: 12 },
      { wch: 22 },
      { wch: 18 },
      { wch: 25 },
    ];
    XLSX.utils.book_append_sheet(wb, wsUsers, 'Akun & Status Otorisasi');
  }

  // Generate filename with timestamp
  const dateStr = new Date().toISOString().slice(0, 10);
  const fileName = `Laporan_RUKI_SMKN46_${dateStr}.xlsx`;

  XLSX.writeFile(wb, fileName);
};
