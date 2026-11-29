import React, { useState } from 'react';
import { 
  Search, 
  Filter, 
  MapPin, 
  Users, 
  Layers, 
  Clock, 
  Calendar, 
  Info, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  ChevronRight, 
  Eye, 
  PlusCircle, 
  Laptop, 
  Building2,
  Wrench
} from 'lucide-react';
import { Room, RoomCategoryItem, Booking, RoomStatus, User, ThemeType } from '../types';
import { THEMES } from './ThemeConfig';
import { SchoolScheduleInfo } from './SchoolScheduleInfo';

interface GuestRoomBoardProps {
  rooms: Room[];
  categories: RoomCategoryItem[];
  bookings: Booking[];
  currentUser: User | null;
  theme: ThemeType;
  onOpenRoomDetail: (room: Room) => void;
  onRequestBooking: (room?: Room) => void;
  onOpenAuth: () => void;
}

export const GuestRoomBoard: React.FC<GuestRoomBoardProps> = ({
  rooms,
  categories,
  bookings,
  currentUser,
  theme,
  onOpenRoomDetail,
  onRequestBooking,
  onOpenAuth,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedFloor, setSelectedFloor] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'timeline'>('grid');

  const themeConfig = THEMES[theme] || THEMES.navy;
  const todayStr = new Date().toISOString().split('T')[0];

  // Filter logic
  const filteredRooms = rooms.filter((room) => {
    const matchesSearch =
      room.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      room.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      room.building.toLowerCase().includes(searchTerm.toLowerCase()) ||
      room.facilities.some((f) => f.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory = selectedCategory === 'ALL' || room.category === selectedCategory;
    const matchesStatus = selectedStatus === 'ALL' || room.status === selectedStatus;
    const matchesFloor = selectedFloor === 'ALL' || String(room.floor) === selectedFloor;

    return matchesSearch && matchesCategory && matchesStatus && matchesFloor;
  });

  // Calculate live counts
  const availableCount = rooms.filter((r) => r.status === 'TERSEDIA').length;
  const inUseCount = rooms.filter((r) => r.status === 'DIGUNAKAN').length;
  const bookedCount = rooms.filter((r) => r.status === 'DIBOOKING').length;
  const maintenanceCount = rooms.filter((r) => r.status === 'MAINTENANCE').length;

  // Helper to find who is currently using the room
  const getCurrentBooking = (roomId: string) => {
    return bookings.find(
      (b) => b.roomId === roomId && b.date === todayStr && (b.status === 'SEDANG_BERJALAN' || b.status === 'DISETUJUI')
    );
  };

  const getStatusBadge = (status: RoomStatus) => {
    switch (status) {
      case 'TERSEDIA':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300/60 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Tersedia (Kosong)
          </span>
        );
      case 'DIGUNAKAN':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300/60 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
            Sedang Digunakan
          </span>
        );
      case 'DIBOOKING':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300/60 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            Terjadwal Hari Ini
          </span>
        );
      case 'MAINTENANCE':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-700 border border-slate-300">
            <Wrench className="w-3 h-3 text-slate-500" />
            Pemeliharaan
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Welcome & School Identity Hero */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden border border-slate-800">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-600/20 via-transparent to-transparent pointer-events-none" />
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-medium mb-3">
            <Building2 className="w-3.5 h-3.5" />
            <span>Papan Informasi Publik Sarana Prasarana SMKN 46 Jakarta</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white mb-2">
            Status Ketersediaan Ruangan Kelas Real-Time
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed mb-6">
            Siswa, guru, dan tamu umum dapat memantau secara langsung status keterisian ruangan, laboratorium komputer, dan aula sekolah secara transparan dan akurat.
          </p>

          {/* Quick Action Button for Booking */}
          <div className="flex flex-wrap items-center gap-3">
            {currentUser && currentUser.status === 'DISETUJUI' ? (
              <button
                onClick={() => onRequestBooking()}
                className={`px-5 py-2.5 rounded-xl font-semibold text-sm shadow-md transition flex items-center gap-2 cursor-pointer ${themeConfig.styles.primary} ${themeConfig.styles.primaryHover}`}
              >
                <PlusCircle className="w-4 h-4" />
                <span>Ajukan Peminjaman Ruangan Baru</span>
              </button>
            ) : currentUser && currentUser.status === 'MENUNGGU_ACC' ? (
              <div className="px-4 py-2 bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span>Akun Anda sedang menunggu ACC Sarpras. Anda dapat melihat ruangan, namun belum dapat meminjam.</span>
              </div>
            ) : (
              <button
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-xl font-semibold text-sm bg-blue-600 hover:bg-blue-500 text-white shadow-md transition flex items-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Login Pengurus untuk Pinjam Ruang</span>
              </button>
            )}

            <div className="text-xs text-slate-400 flex items-center gap-1.5 ml-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              <span>Terupdate Otomatis: {new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB</span>
            </div>
          </div>
        </div>

        {/* Status Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-8 pt-6 border-t border-slate-700/60">
          <div className="bg-slate-800/80 backdrop-blur-xs p-3 sm:p-4 rounded-2xl border border-slate-700/50">
            <div className="text-xs text-slate-400 font-medium">Total Fasilitas Ruang</div>
            <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1">{rooms.length}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Lab, Teori & Aula</div>
          </div>

          <div className="bg-emerald-950/40 backdrop-blur-xs p-3 sm:p-4 rounded-2xl border border-emerald-700/40">
            <div className="text-xs text-emerald-300 font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              Tersedia (Kosong)
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-300 mt-1">{availableCount}</div>
            <div className="text-[11px] text-emerald-400 mt-0.5">Siap digunakan</div>
          </div>

          <div className="bg-rose-950/40 backdrop-blur-xs p-3 sm:p-4 rounded-2xl border border-rose-700/40">
            <div className="text-xs text-rose-300 font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-400"></span>
              Sedang Digunakan
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-rose-300 mt-1">{inUseCount}</div>
            <div className="text-[11px] text-rose-400 mt-0.5">Kelas / Ekskul aktif</div>
          </div>

          <div className="bg-amber-950/40 backdrop-blur-xs p-3 sm:p-4 rounded-2xl border border-amber-700/40">
            <div className="text-xs text-amber-300 font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              Terjadwal Hari Ini
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-300 mt-1">{bookedCount}</div>
            <div className="text-[11px] text-amber-400 mt-0.5">Booking terkonfirmasi</div>
          </div>
        </div>
      </div>

      {/* Jadwal Penggunaan Ruangan Sekolah (Landing Page) */}
      <SchoolScheduleInfo />

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200/80 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          
          {/* Search Box */}
          <div className="relative w-full md:max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama ruangan, kode (misal: LAB-RPL), atau fasilitas..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 hover:bg-slate-100/60 focus:bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
          </div>

          {/* View Toggles & Reset */}
          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <div className="bg-slate-100 p-1 rounded-xl flex items-center text-xs">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tampilan Kartu
              </button>
              <button
                onClick={() => setViewMode('timeline')}
                className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                  viewMode === 'timeline' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Jadwal Hari Ini
              </button>
            </div>

            {(searchTerm || selectedCategory !== 'ALL' || selectedStatus !== 'ALL' || selectedFloor !== 'ALL') && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategory('ALL');
                  setSelectedStatus('ALL');
                  setSelectedFloor('ALL');
                }}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium px-2 py-1.5"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-500 font-medium mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" />
            Filter:
          </span>

          {/* Category Dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Semua Kategori Ruang</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.icon ? `${cat.icon} ` : ''}{cat.name}
              </option>
            ))}
          </select>

          {/* Status Dropdown */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Semua Status Ruang</option>
            <option value="TERSEDIA">🟢 Hanya yang Tersedia (Kosong)</option>
            <option value="DIGUNAKAN">🔴 Sedang Digunakan Saat Ini</option>
            <option value="DIBOOKING">🟡 Terjadwal / Dibooking Hari Ini</option>
            <option value="MAINTENANCE">⚙️ Pemeliharaan</option>
          </select>

          {/* Floor Dropdown */}
          <select
            value={selectedFloor}
            onChange={(e) => setSelectedFloor(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Semua Lantai</option>
            <option value="1">Lantai 1</option>
            <option value="2">Lantai 2</option>
            <option value="3">Lantai 3</option>
          </select>

          <span className="ml-auto text-slate-400 font-mono text-[11px]">
            Menampilkan {filteredRooms.length} dari {rooms.length} Ruangan
          </span>
        </div>
      </div>

      {/* Main View: Grid of Room Cards */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRooms.map((room) => {
            const activeBooking = getCurrentBooking(room.id);

            return (
              <div
                key={room.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col overflow-hidden group"
              >
                {/* Room Image Header with Badges */}
                <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
                  <img
                    src={room.imageUrl}
                    alt={room.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                  {/* Top Badges */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                    <span className="px-2.5 py-1 bg-black/60 backdrop-blur-md rounded-lg text-white font-mono text-[11px] font-semibold border border-white/20">
                      {room.code}
                    </span>
                    {getStatusBadge(room.status)}
                  </div>

                  {/* Room Name on Image bottom */}
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h3 className="text-base font-bold drop-shadow-sm leading-tight">
                      {room.name}
                    </h3>
                    <p className="text-xs text-slate-300 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      <span>{room.building} • Lantai {room.floor}</span>
                    </p>
                  </div>
                </div>

                {/* Card Details */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  {/* Capacity and Specs */}
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>Kapasitas: <strong>{room.capacity} Siswa</strong></span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {(() => {
                          const cat = categories.find((c) => c.id === room.category);
                          return cat ? cat.name : room.category.replace(/_/g, ' ').toLowerCase();
                        })()}
                      </span>
                    </div>
                  </div>

                  {/* Key Facilities Tags */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Fasilitas Utama:
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {room.facilities.slice(0, 3).map((f, i) => (
                        <span
                          key={i}
                          className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md"
                        >
                          {f}
                        </span>
                      ))}
                      {room.facilities.length > 3 && (
                        <span className="text-[11px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-md font-mono">
                          +{room.facilities.length - 3} lainnya
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Live Booking Banner if actively in use or booked */}
                  {activeBooking && (
                    <div className="p-2.5 bg-blue-50/80 border border-blue-200/80 rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between text-blue-900 font-semibold">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                          {activeBooking.startTime} - {activeBooking.endTime} WIB
                        </span>
                        <span className="text-[10px] bg-blue-200/70 text-blue-800 px-1.5 py-0.2 rounded font-mono">
                          {activeBooking.bookingCode}
                        </span>
                      </div>
                      <p className="text-slate-600 text-[11px] truncate">
                        Peminjam: <strong className="text-slate-800">{activeBooking.userName}</strong> ({activeBooking.userOrganization})
                      </p>
                    </div>
                  )}

                  {/* Actions Footer */}
                  <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                    <button
                      onClick={() => onOpenRoomDetail(room)}
                      className="flex-1 py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detail Ruang</span>
                    </button>

                    {room.status === 'TERSEDIA' ? (
                      <button
                        onClick={() => {
                          if (!currentUser) {
                            onOpenAuth();
                          } else {
                            onRequestBooking(room);
                          }
                        }}
                        className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 shadow-xs transition cursor-pointer ${themeConfig.styles.primary} ${themeConfig.styles.primaryHover}`}
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Pinjam Ruang</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => onOpenRoomDetail(room)}
                        className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-medium flex items-center justify-center gap-1 transition"
                      >
                        <Info className="w-3.5 h-3.5" />
                        <span>Jadwal</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Timeline / Schedule View for Today */
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs overflow-x-auto">
          <div className="min-w-[700px]">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Jadwal Penggunaan Ruang Hari Ini ({todayStr})</h3>
                <p className="text-xs text-slate-500">Melihat blok waktu pemakaian ruangan di SMKN 46 Jakarta</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-3 h-3 rounded bg-emerald-200 border border-emerald-400"></span>
                  Kosong / Bebas
                </span>
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-3 h-3 rounded bg-rose-500"></span>
                  Sedang Digunakan
                </span>
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="w-3 h-3 rounded bg-amber-400"></span>
                  Terjadwal Booking
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {filteredRooms.map((room) => {
                const todayBookings = bookings.filter(
                  (b) => b.roomId === room.id && b.date === todayStr && ['SEDANG_BERJALAN', 'DISETUJUI'].includes(b.status)
                );

                return (
                  <div key={room.id} className="p-3 bg-slate-50/70 rounded-xl border border-slate-200/80">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                          {room.code}
                        </span>
                        <span className="font-semibold text-slate-900 text-sm">{room.name}</span>
                        <span className="text-xs text-slate-500">({room.building})</span>
                      </div>
                      {getStatusBadge(room.status)}
                    </div>

                    {todayBookings.length > 0 ? (
                      <div className="space-y-1.5">
                        {todayBookings.map((b) => (
                          <div
                            key={b.id}
                            className={`p-2 rounded-lg text-xs flex items-center justify-between border ${
                              b.status === 'SEDANG_BERJALAN'
                                ? 'bg-rose-50 border-rose-200 text-rose-900'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                            }`}
                          >
                            <div className="flex items-center gap-2 font-medium">
                              <Clock className="w-3.5 h-3.5" />
                              <span>{b.startTime} - {b.endTime} WIB</span>
                              <span>•</span>
                              <span>{b.purpose}</span>
                            </div>
                            <div className="font-semibold text-[11px]">
                              {b.userName} ({b.userOrganization})
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-2 px-3 bg-emerald-50/60 rounded-lg text-xs text-emerald-800 flex items-center gap-1.5 border border-emerald-200/60">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Ruangan ini kosong sepanjang hari ini dan siap dipinjam.</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Guest Notice Callout */}
      {!currentUser && (
        <div className="p-5 bg-gradient-to-r from-blue-50 via-indigo-50 to-slate-50 border border-blue-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="font-bold text-blue-900 text-sm">
              Apakah Anda Pengurus Kelas atau Ekskul SMKN 46?
            </h4>
            <p className="text-xs text-slate-600 max-w-2xl">
              Daftarkan akun Anda dengan mengisi NISN dan nama organisasi. Setelah diverifikasi & di-ACC oleh Sarpras, Anda dapat langsung melakukan peminjaman ruangan secara online tanpa birokrasi manual.
            </p>
          </div>
          <button
            onClick={onOpenAuth}
            className="whitespace-nowrap px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer"
          >
            Daftar / Masuk Akun
          </button>
        </div>
      )}
    </div>
  );
};
