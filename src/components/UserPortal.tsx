import React, { useState } from 'react';
import { 
  PlusCircle, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  FileText, 
  Edit3, 
  Trash2, 
  Building2, 
  UserCheck, 
  ShieldAlert, 
  Sparkles,
  Printer,
  ChevronRight,
  Phone,
  ArrowUpDown,
  AlertTriangle,
  KeyRound
} from 'lucide-react';
import { User, Booking, Room, ThemeType } from '../types';
import { StorageService } from '../services/storage';
import { THEMES } from './ThemeConfig';
import { getIndonesianDayName, formatIndonesianDayDate, INDONESIAN_DAYS } from '../utils/dateFormat';

interface UserPortalProps {
  currentUser: User;
  bookings: Booking[];
  rooms: Room[];
  theme: ThemeType;
  onRequestBooking: () => void;
  onEditBooking: (booking: Booking) => void;
  onOpenAccountSettings?: () => void;
}

export const UserPortal: React.FC<UserPortalProps> = ({
  currentUser,
  bookings,
  rooms,
  theme,
  onRequestBooking,
  onEditBooking,
  onOpenAccountSettings,
}) => {
  const themeConfig = THEMES[theme] || THEMES.navy;
  const [activeTab, setActiveTab] = useState<'ALL' | 'AKTIF' | 'MENUNGGU' | 'RIWAYAT'>('ALL');
  const [sortOrder, setSortOrder] = useState<'date_desc' | 'date_asc'>('date_desc');
  const [filterDay, setFilterDay] = useState<string>('ALL');
  const [filterDate, setFilterDate] = useState<string>('');
  const [ticketModalBooking, setTicketModalBooking] = useState<Booking | null>(null);
  const [bookingToDelete, setBookingToDelete] = useState<Booking | null>(null);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);

  // Filter bookings belonging to this user
  const myBookings = bookings.filter((b) => b.userId === currentUser.id);

  const displayedBookings = myBookings
    .filter((b) => {
      if (activeTab === 'AKTIF') return ['DISETUJUI', 'SEDANG_BERJALAN'].includes(b.status);
      if (activeTab === 'MENUNGGU') return b.status === 'MENUNGGU';
      if (activeTab === 'RIWAYAT') return ['SELESAI', 'DITOLAK', 'DIBATALKAN'].includes(b.status);
      return true;
    })
    .filter((b) => (filterDay === 'ALL' ? true : getIndonesianDayName(b.date) === filterDay))
    .filter((b) => (!filterDate ? true : b.date === filterDate))
    .slice()
    .sort((a, b) => {
      const dateCmp = sortOrder === 'date_desc'
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.startTime.localeCompare(b.startTime);
    });

  const groupedBookings = displayedBookings.reduce<
    Array<{ date: string; dayName: string; fullDateLabel: string; items: Booking[] }>
  >((groups, booking) => {
    const existing = groups.find((g) => g.date === booking.date);
    if (existing) {
      existing.items.push(booking);
    } else {
      groups.push({
        date: booking.date,
        dayName: getIndonesianDayName(booking.date),
        fullDateLabel: formatIndonesianDayDate(booking.date),
        items: [booking],
      });
    }
    return groups;
  }, []);

  const hasActiveFilters = filterDay !== 'ALL' || Boolean(filterDate);

  const handleResetFilters = () => {
    setFilterDay('ALL');
    setFilterDate('');
  };

  const handleConfirmDeleteBooking = async () => {
    if (!bookingToDelete) return;
    await StorageService.deleteBooking(bookingToDelete.id);
    setBookingToDelete(null);
  };

  const handleConfirmBulkDelete = async () => {
    if (displayedBookings.length === 0) return;
    await StorageService.deleteBookings(displayedBookings.map((b) => b.id));
    setIsBulkDeleteOpen(false);
  };

  const isApproved = currentUser.status === 'DISETUJUI';
  const isPending = currentUser.status === 'MENUNGGU_ACC';
  const isRejected = currentUser.status === 'DITOLAK';

  return (
    <div className="space-y-6">
      {/* User Identity & ACC Status Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white flex items-center justify-center font-extrabold text-2xl shadow-md border-2 border-white">
              {currentUser.name.charAt(0)}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{currentUser.name}</h1>
                {isApproved && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    <UserCheck className="w-3.5 h-3.5" />
                    Terverifikasi & ACC Sarpras
                  </span>
                )}
                {isPending && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Menunggu ACC Sarpras
                  </span>
                )}
                {isRejected && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Akun Ditolak
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
                <span className="font-semibold text-slate-700">Organisasi: {currentUser.organization}</span>
                <span>•</span>
                <span>NISN/NIP: <strong className="font-mono">{currentUser.identityNumber}</strong></span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3 h-3 text-blue-600" />
                  {currentUser.phone}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {onOpenAccountSettings && (
              <button
                type="button"
                onClick={onOpenAccountSettings}
                className="px-4 py-3 rounded-2xl font-semibold text-xs border border-slate-200 hover:bg-slate-50 text-slate-700 transition flex items-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-blue-600" />
                <span>Ubah Email / Sandi</span>
              </button>
            )}

            {isApproved ? (
              <button
                onClick={onRequestBooking}
                className={`px-5 py-3 rounded-2xl font-semibold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer ${themeConfig.styles.primary} ${themeConfig.styles.primaryHover}`}
              >
                <PlusCircle className="w-4 h-4" />
                <span>Buat Pengajuan Peminjaman</span>
              </button>
            ) : (
              <div className="text-xs p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl max-w-sm">
                Akun Anda sedang diverifikasi. Wakasek Sarpras akan meninjau identitas Anda sebelum fitur peminjaman aktif.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Total Permohonan</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{myBookings.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Seluruh kegiatan</div>
        </div>

        <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-200 shadow-xs">
          <div className="text-xs text-emerald-800 font-medium">Disetujui / Aktif</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {myBookings.filter((b) => ['DISETUJUI', 'SEDANG_BERJALAN'].includes(b.status)).length}
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5">Siap dipakai</div>
        </div>

        <div className="bg-amber-50/60 p-4 rounded-2xl border border-amber-200 shadow-xs">
          <div className="text-xs text-amber-800 font-medium">Menunggu ACC</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">
            {myBookings.filter((b) => b.status === 'MENUNGGU').length}
          </div>
          <div className="text-[11px] text-amber-600 mt-0.5">Dalam antrean verifikasi</div>
        </div>

        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Selesai / Riwayat</div>
          <div className="text-2xl font-bold text-slate-700 mt-1">
            {myBookings.filter((b) => b.status === 'SELESAI').length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Ruangan dikembalikan</div>
        </div>
      </div>

      {/* Bookings List Section */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Tab Headers */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Daftar Peminjaman Ruangan Saya</h2>
            <p className="text-xs text-slate-500">Lacak status persetujuan dan riwayat penggunaan fasilitas sekolah</p>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-xl text-xs">
            <button
              onClick={() => setActiveTab('ALL')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua ({myBookings.length})
            </button>
            <button
              onClick={() => setActiveTab('MENUNGGU')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'MENUNGGU' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Menunggu ACC
            </button>
            <button
              onClick={() => setActiveTab('AKTIF')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'AKTIF' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Disetujui
            </button>
            <button
              onClick={() => setActiveTab('RIWAYAT')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'RIWAYAT' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Riwayat
            </button>
          </div>
        </div>

        {/* Sort & Day/Date Filter Bar */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'date_desc' | 'date_asc')}
                className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer"
                aria-label="Urutkan peminjaman"
              >
                <option value="date_desc">Terbaru → Terlama</option>
                <option value="date_asc">Terlama → Terbaru</option>
              </select>
            </div>

            <select
              value={filterDay}
              onChange={(e) => setFilterDay(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              aria-label="Filter berdasarkan hari"
            >
              <option value="ALL">Semua Hari</option>
              {INDONESIAN_DAYS.map((day) => (
                <option key={day} value={day}>
                  Hari {day}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              title="Filter tanggal spesifik"
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-2.5 py-1.5 rounded-xl text-blue-600 hover:bg-blue-50 font-semibold transition cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>

          {displayedBookings.length > 0 && (
            <button
              type="button"
              onClick={() => setIsBulkDeleteOpen(true)}
              className="px-3 py-1.5 rounded-xl font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {hasActiveFilters || activeTab !== 'ALL'
                  ? `Hapus Terfilter (${displayedBookings.length})`
                  : `Hapus Semua (${displayedBookings.length})`}
              </span>
            </button>
          )}
        </div>

        {/* Content List Grouped by Day & Date */}
        {groupedBookings.length === 0 ? (
          <div className="p-4 sm:p-6 py-16 text-center text-slate-400 space-y-3">
            <Calendar className="w-12 h-12 mx-auto text-slate-300" />
            <div className="font-semibold text-slate-700">Belum ada data peminjaman di kategori ini</div>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {hasActiveFilters
                ? 'Tidak ada jadwal peminjaman yang cocok dengan filter hari atau tanggal.'
                : 'Silakan ajukan peminjaman ruangan untuk kegiatan belajar, rapat, ataupun ekstrakurikuler kelas Anda.'}
            </p>
            {isApproved && !hasActiveFilters && (
              <button
                onClick={onRequestBooking}
                className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                + Pinjam Ruangan Sekarang
              </button>
            )}
          </div>
        ) : (
          <div>
            {groupedBookings.map((group) => (
              <div key={group.date}>
                {/* Day & Date Section Header */}
                <div className="px-4 sm:px-6 py-2.5 bg-slate-100/80 border-y border-slate-200/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-bold">
                      {group.dayName}
                    </span>
                    <span className="font-bold text-slate-800 text-xs sm:text-sm">
                      {group.fullDateLabel}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                    {group.items.length} Peminjaman
                  </span>
                </div>

                <div className="p-4 sm:p-6 divide-y divide-slate-100">
                  {group.items.map((b) => (
                    <div key={b.id} className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2.5 py-0.5 rounded-md border border-slate-200">
                            {b.bookingCode}
                          </span>
                          <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                            {b.roomName}
                          </h3>
                          
                          {/* Status badge */}
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            b.status === 'DISETUJUI' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                            b.status === 'SEDANG_BERJALAN' ? 'bg-rose-100 text-rose-800 border border-rose-200 animate-pulse' :
                            b.status === 'MENUNGGU' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                            b.status === 'SELESAI' ? 'bg-slate-100 text-slate-700 border border-slate-200' :
                            'bg-rose-100 text-rose-700 border border-rose-200'
                          }`}>
                            {b.status === 'MENUNGGU' ? 'Menunggu ACC Sarpras' :
                             b.status === 'SEDANG_BERJALAN' ? 'Sedang Digunakan' :
                             b.status === 'DISETUJUI' ? 'Disetujui' :
                             b.status === 'SELESAI' ? 'Selesai Dikembalikan' : b.status}
                          </span>
                        </div>

                        {/* Date & Hours */}
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                          <span className="flex items-center gap-1 font-medium">
                            <Calendar className="w-3.5 h-3.5 text-blue-600" />
                            {group.dayName}, {b.date}
                          </span>
                          <span className="flex items-center gap-1 font-medium">
                            <Clock className="w-3.5 h-3.5 text-blue-600" />
                            {b.startTime} - {b.endTime} WIB
                          </span>
                          <span>•</span>
                          <span>Guru PJ: <strong>{b.supervisorName}</strong></span>
                          <span>•</span>
                          <span>Peserta: <strong>{b.attendeeCount} Siswa</strong></span>
                        </div>

                        {/* Purpose */}
                        <p className="text-xs text-slate-600">
                          Keperluan: <span className="font-medium text-slate-800">{b.purpose}</span>
                        </p>

                        {/* Additional Equipment */}
                        {b.additionalItems && b.additionalItems.length > 0 && (
                          <div className="flex items-center gap-1 text-[11px] text-blue-800 bg-blue-50/70 px-2 py-0.5 rounded max-w-fit">
                            <span>Perlengkapan:</span>
                            <span className="font-medium">{b.additionalItems.join(', ')}</span>
                          </div>
                        )}

                        {/* Rejection notice if any */}
                        {b.status === 'DITOLAK' && b.rejectionReason && (
                          <div className="text-xs text-rose-800 bg-rose-50 p-2 rounded-lg border border-rose-200">
                            Alasan Penolakan: {b.rejectionReason}
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 self-end md:self-center">
                        <button
                          onClick={() => setTicketModalBooking(b)}
                          className="p-2 text-xs border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                          title="Lihat Tiket Digital"
                        >
                          <FileText className="w-3.5 h-3.5 text-blue-600" />
                          <span>Tiket Izin</span>
                        </button>

                        {b.status === 'MENUNGGU' && (
                          <button
                            onClick={() => onEditBooking(b)}
                            className="p-2 text-xs border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl flex items-center gap-1 transition cursor-pointer"
                            title="Edit Permohonan"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                            <span>Edit</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setBookingToDelete(b)}
                          className="p-2 text-xs border border-rose-200 hover:bg-rose-50 text-rose-700 rounded-xl flex items-center gap-1 transition cursor-pointer"
                          title={b.status === 'MENUNGGU' ? 'Batalkan & Hapus Permohonan' : 'Hapus Riwayat Peminjaman'}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          <span>{b.status === 'MENUNGGU' ? 'Batal' : 'Hapus'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Digital Ticket Modal */}
      {ticketModalBooking && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            {/* Ticket Header */}
            <div className="bg-slate-900 text-white p-6 text-center relative border-b-2 border-dashed border-slate-300">
              <span className="text-[10px] font-bold tracking-widest text-blue-400 uppercase">
                SMK NEGERI 46 JAKARTA • RUKI
              </span>
              <h3 className="text-xl font-bold mt-1">SURAT IZIN PENGGUNAAN RUANGAN</h3>
              <p className="text-xs text-slate-400 mt-0.5">Sistem Manajemen Sarana & Prasarana</p>

              <div className="mt-4 p-2 bg-slate-800 rounded-xl font-mono text-xs tracking-wider text-blue-300 border border-slate-700 inline-block">
                {ticketModalBooking.bookingCode}
              </div>
            </div>

            {/* Ticket Details */}
            <div className="p-6 space-y-3.5 text-xs text-slate-700">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-400">Ruangan:</span>
                <span className="font-bold text-slate-900">{ticketModalBooking.roomName}</span>
              </div>

              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-400">Hari / Tanggal:</span>
                <span className="font-semibold text-slate-900">{formatIndonesianDayDate(ticketModalBooking.date)}</span>
              </div>

              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-400">Waktu Pemakaian:</span>
                <span className="font-semibold text-slate-900">{ticketModalBooking.startTime} - {ticketModalBooking.endTime} WIB</span>
              </div>

              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-400">Penanggung Jawab:</span>
                <span className="font-semibold text-slate-900">{ticketModalBooking.userName} ({ticketModalBooking.userOrganization})</span>
              </div>

              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-400">Guru Pendamping:</span>
                <span className="font-semibold text-slate-900">{ticketModalBooking.supervisorName}</span>
              </div>

              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-400">Status Validasi:</span>
                <span className="font-bold text-emerald-700">{ticketModalBooking.status}</span>
              </div>

              {ticketModalBooking.approvedBy && (
                <div className="p-2 bg-blue-50 rounded-lg text-blue-900 text-[11px]">
                  Disahkan secara digital oleh: <strong>{ticketModalBooking.approvedBy}</strong>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setTicketModalBooking(null)}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  window.print();
                }}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Bukti Izin</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PERINGATAN HAPUS SATU RIWAYAT / BATALKAN PEMINJAMAN */}
      {bookingToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bookingToDelete.status === 'MENUNGGU' ? 'Batalkan & Hapus Permohonan?' : 'Peringatan: Hapus Riwayat Ini?'}
                </h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Anda akan menghapus data peminjaman <strong className="font-mono text-slate-900">{bookingToDelete.bookingCode}</strong> untuk ruangan <strong className="text-slate-900 font-bold">{bookingToDelete.roomName}</strong> ({formatIndonesianDayDate(bookingToDelete.date)}).
                </p>
                <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-left text-[11px] text-amber-900 leading-relaxed">
                  <strong>Peringatan:</strong> Data yang sudah dihapus akan hilang secara permanen dan tidak bisa dikembalikan.
                </div>
              </div>

              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingToDelete(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteBooking}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Ya, Hapus Permanen</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PERINGATAN HAPUS BANYAK RIWAYAT */}
      {isBulkDeleteOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Peringatan: Hapus {displayedBookings.length} Peminjaman?
                </h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Seluruh <strong>{displayedBookings.length}</strong> data peminjaman yang sedang ditampilkan akan dihapus secara permanen dari daftar Anda.
                </p>
                <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-left text-[11px] text-rose-800 leading-relaxed">
                  <strong>Peringatan:</strong> Tindakan ini tidak dapat dibatalkan. Pastikan data tersebut memang sudah tidak diperlukan lagi.
                </div>
              </div>

              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBulkDeleteOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBulkDelete}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Ya, Hapus ({displayedBookings.length}) Data</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
