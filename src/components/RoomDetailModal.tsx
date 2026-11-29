import React from 'react';
import { X, MapPin, Users, Phone, User, CheckCircle2, Clock, Calendar, AlertCircle } from 'lucide-react';
import { Room, RoomCategoryItem, Booking } from '../types';

interface RoomDetailModalProps {
  room: Room | null;
  categories?: RoomCategoryItem[];
  isOpen: boolean;
  onClose: () => void;
  bookings: Booking[];
  onBookThisRoom: (room: Room) => void;
}

export const RoomDetailModal: React.FC<RoomDetailModalProps> = ({
  room,
  categories = [],
  isOpen,
  onClose,
  bookings,
  onBookThisRoom,
}) => {
  if (!isOpen || !room) return null;

  const roomBookings = bookings.filter((b) => b.roomId === room.id && b.status !== 'DIBATALKAN');

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header Image */}
        <div className="relative h-56 bg-slate-900">
          <img
            src={room.imageUrl}
            alt={room.name}
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
          
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/50 text-white/80 hover:text-white hover:bg-black/70 transition"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-6 right-6 text-white">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs px-2 py-0.5 bg-blue-600 rounded font-semibold">
                {room.code}
              </span>
              <span className="text-xs text-blue-300">
                {room.building} • Lantai {room.floor}
              </span>
            </div>
            <h2 className="text-2xl font-extrabold">{room.name}</h2>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
          {/* Quick Info Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <div className="text-slate-400 text-xs font-medium">Kapasitas Maksimal</div>
              <div className="text-lg font-bold text-slate-900 flex items-center gap-1.5 mt-0.5">
                <Users className="w-4 h-4 text-blue-600" />
                <span>{room.capacity} Siswa</span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <div className="text-slate-400 text-xs font-medium">Kategori Ruang</div>
              <div className="text-sm font-bold text-slate-900 mt-1">
                {(() => {
                  const cat = categories.find((c) => c.id === room.category);
                  return cat ? `${cat.icon ? cat.icon + ' ' : ''}${cat.name}` : room.category.replace(/_/g, ' ');
                })()}
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <div className="text-slate-400 text-xs font-medium">Status Operasional</div>
              <div className="text-sm font-bold mt-1 text-slate-800">
                {room.status}
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Deskripsi & Peruntukan
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50/70 p-3 rounded-xl border border-slate-100">
              {room.description}
            </p>
          </div>

          {/* Facilities List */}
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Daftar Fasilitas Ruangan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {room.facilities.map((fac, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>{fac}</span>
                </div>
              ))}
            </div>
          </div>

          {/* PIC Sarpras / Guru PJ */}
          <div className="p-3.5 bg-blue-50 border border-blue-200/80 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                <User className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-blue-800 font-medium">Penanggung Jawab Ruangan (PIC):</div>
                <div className="text-sm font-bold text-slate-900">{room.picName}</div>
                <div className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3 text-blue-600" />
                  <span>{room.picPhone}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Schedules for This Room */}
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Agenda / Peminjaman Terdaftar</span>
              <span className="text-[11px] font-normal text-slate-500">{roomBookings.length} kegiatan</span>
            </h3>

            {roomBookings.length === 0 ? (
              <div className="p-4 bg-slate-50 rounded-xl text-center text-xs text-slate-500 border border-slate-100">
                Belum ada jadwal peminjaman aktif untuk ruangan ini.
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {roomBookings.map((b) => (
                  <div key={b.id} className="p-3 bg-white border border-slate-200 rounded-xl text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-blue-600" />
                        <span>{b.date} ({b.startTime} - {b.endTime} WIB)</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        b.status === 'DISETUJUI' ? 'bg-emerald-100 text-emerald-800' :
                        b.status === 'SEDANG_BERJALAN' ? 'bg-rose-100 text-rose-800' :
                        b.status === 'SELESAI' ? 'bg-slate-100 text-slate-700' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {b.status}
                      </span>
                    </div>
                    <div className="text-slate-600">{b.purpose}</div>
                    <div className="text-[11px] text-slate-400">
                      Oleh: <strong>{b.userName}</strong> ({b.userOrganization})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            Tutup
          </button>
          <button
            onClick={() => {
              onClose();
              onBookThisRoom(room);
            }}
            className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow transition cursor-pointer"
          >
            Ajukan Peminjaman Ruang Ini
          </button>
        </div>
      </div>
    </div>
  );
};
