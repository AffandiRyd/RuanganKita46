import React, { useState, useEffect, useRef } from 'react';
import { X, Calendar, Clock, AlertTriangle, CheckCircle2, ShieldCheck, Info } from 'lucide-react';
import { Room, Booking, User, ThemeType } from '../types';
import { StorageService } from '../services/storage';
import { THEMES } from './ThemeConfig';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  rooms: Room[];
  selectedRoom?: Room | null;
  bookingToEdit?: Booking | null;
  onSuccess: (booking: Booking) => void;
  theme: ThemeType;
}

const ADDITIONAL_EQUIPMENT = [
  'Projector Portabel & Layar Tripod',
  'Sound System Portable (Mic Wireless 2 Unit)',
  'Kabel Roll / Terminal Listrik (15 Meter)',
  'Pointer Laser Presentation',
  'Whiteboard Marker & Penghapus Tambahan',
  'Kamera Tripod Dokumentasi',
];

function getJakartaTodayStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  rooms,
  selectedRoom,
  bookingToEdit,
  onSuccess,
  theme,
}) => {
  const _themeConfig = THEMES[theme] || THEMES.navy;
  void _themeConfig;

  const [roomId, setRoomId] = useState<string>('');
  const [date, setDate] = useState<string>(() => getJakartaTodayStr());
  const [startTime, setStartTime] = useState<string>('08:00');
  const [endTime, setEndTime] = useState<string>('11:00');
  const [purpose, setPurpose] = useState<string>('');
  const [supervisorName, setSupervisorName] = useState<string>('');
  const [attendeeCount, setAttendeeCount] = useState<number>(30);
  const [additionalItems, setAdditionalItems] = useState<string[]>([]);
  const [notes, setNotes] = useState<string>('');

  const [conflictWarning, setConflictWarning] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const wasOpenRef = useRef(false);

  // Initialize values ONLY when modal transitions from closed to open
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }

    if (wasOpenRef.current) {
      return;
    }
    wasOpenRef.current = true;

    const todayStr = getJakartaTodayStr();
    if (bookingToEdit) {
      setRoomId(bookingToEdit.roomId);
      setDate(bookingToEdit.date);
      setStartTime(bookingToEdit.startTime);
      setEndTime(bookingToEdit.endTime);
      setPurpose(bookingToEdit.purpose);
      setSupervisorName(bookingToEdit.supervisorName);
      setAttendeeCount(bookingToEdit.attendeeCount);
      setAdditionalItems(bookingToEdit.additionalItems || []);
      setNotes(bookingToEdit.notes || '');
    } else if (selectedRoom) {
      setRoomId(selectedRoom.id);
      setDate(todayStr);
      setStartTime('08:00');
      setEndTime('11:00');
      setPurpose('');
      setSupervisorName('');
      setAttendeeCount(selectedRoom.capacity > 30 ? 30 : selectedRoom.capacity);
      setAdditionalItems([]);
      setNotes('');
    } else {
      const firstRoom = rooms[0];
      setRoomId(firstRoom ? firstRoom.id : '');
      setDate(todayStr);
      setStartTime('08:00');
      setEndTime('11:00');
      setPurpose('');
      setSupervisorName('');
      setAttendeeCount(firstRoom ? (firstRoom.capacity > 30 ? 30 : firstRoom.capacity) : 30);
      setAdditionalItems([]);
      setNotes('');
    }
    setErrorMessage(null);
    setIsSubmitting(false);
  }, [isOpen, bookingToEdit, selectedRoom, rooms]);

  // If rooms finished loading after modal opened and no roomId is selected yet, select first room without touching other inputs
  useEffect(() => {
    if (isOpen && !roomId && rooms.length > 0 && !bookingToEdit && !selectedRoom) {
      setRoomId(rooms[0].id);
    }
  }, [isOpen, roomId, rooms, bookingToEdit, selectedRoom]);

  // Real-time conflict checking whenever roomId, date, startTime, or endTime changes
  useEffect(() => {
    if (!roomId || !date || !startTime || !endTime) {
      setConflictWarning(null);
      return;
    }

    if (startTime >= endTime) {
      setConflictWarning('Jam mulai harus lebih awal dari jam selesai.');
      return;
    }

    const check = StorageService.checkTimeConflict(
      roomId,
      date,
      startTime,
      endTime,
      bookingToEdit ? bookingToEdit.id : undefined
    );

    if (check.hasConflict) {
      const conf = check.conflictingBooking!;
      setConflictWarning(
        `Jadwal bentrok! Ruangan ini sudah dibooking oleh ${conf.userName} (${conf.userOrganization}) pada ${conf.startTime} - ${conf.endTime} WIB.`
      );
    } else {
      setConflictWarning(null);
    }
  }, [roomId, date, startTime, endTime, bookingToEdit]);

  if (!isOpen) return null;

  const currentRoom = rooms.find((r) => r.id === roomId);

  const toggleEquipment = (item: string) => {
    if (additionalItems.includes(item)) {
      setAdditionalItems(additionalItems.filter((i) => i !== item));
    } else {
      setAdditionalItems([...additionalItems, item]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!currentUser) {
      setErrorMessage('Anda harus login terlebih dahulu.');
      return;
    }

    if (currentUser.status !== 'DISETUJUI') {
      setErrorMessage('Akun Anda belum disetujui (ACC) oleh Wakasek Sarpras.');
      return;
    }

    if (!roomId) {
      setErrorMessage('Pilih ruangan terlebih dahulu.');
      return;
    }

    if (startTime >= endTime) {
      setErrorMessage('Jam selesai harus setelah jam mulai.');
      return;
    }

    if (startTime < '06:30') {
      setErrorMessage('Peminjaman ruangan paling awal dapat dimulai pukul 06:30 WIB (awal jam kegiatan sekolah).');
      return;
    }

    if (endTime > '17:00') {
      setErrorMessage('Batas maksimal penggunaan ruangan di SMKN 46 adalah pukul 17:00 WIB (akhir sesi ekstrakurikuler).');
      return;
    }

    if (conflictWarning && conflictWarning.includes('bentrok')) {
      setErrorMessage(conflictWarning);
      return;
    }

    const roomObj = rooms.find((r) => r.id === roomId);
    const roomName = roomObj ? roomObj.name : 'Ruangan SMKN 46';

    setIsSubmitting(true);
    if (bookingToEdit) {
      // Edit existing
      const updatedBooking: Booking = {
        ...bookingToEdit,
        roomId,
        roomName,
        date,
        startTime,
        endTime,
        purpose,
        supervisorName,
        attendeeCount: Number(attendeeCount),
        additionalItems,
        notes,
      };

      const res = await StorageService.updateBooking(updatedBooking);
      setIsSubmitting(false);
      if (!res.success) {
        setErrorMessage(res.message);
        return;
      }
      onSuccess(updatedBooking);
      onClose();
    } else {
      // Create new
      const res = await StorageService.createBooking({
        roomId,
        roomName,
        userId: currentUser.id,
        userName: currentUser.name,
        userOrganization: currentUser.organization,
        userPhone: currentUser.phone,
        date,
        startTime,
        endTime,
        purpose,
        supervisorName,
        attendeeCount: Number(attendeeCount),
        additionalItems,
        notes,
      });
      setIsSubmitting(false);

      if (!res.success) {
        setErrorMessage(res.message);
        return;
      }

      onSuccess(res.booking!);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-950 p-6 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-xl shadow">
              📋
            </div>
            <div>
              <span className="text-[11px] font-bold text-blue-300 uppercase tracking-wider">
                SARPRAS SMKN 46 JAKARTA
              </span>
              <h2 className="text-xl font-bold">
                {bookingToEdit ? 'Edit Formulir Peminjaman Ruang' : 'Formulir Permohonan Peminjaman Ruang'}
              </h2>
            </div>
          </div>

          <div className="mt-3 text-xs text-slate-300 flex items-center gap-2">
            <span>Pemohon: <strong>{currentUser?.name}</strong></span>
            <span>•</span>
            <span>{currentUser?.organization}</span>
            <span>•</span>
            <span>HP: {currentUser?.phone}</span>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Room Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pilih Ruangan yang Hendak Dipinjam *
            </label>
            <select
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.code}) — Kapasitas: {r.capacity} org [{r.building}]
                </option>
              ))}
            </select>
            {currentRoom && (
              <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                <Info className="w-3.5 h-3.5 text-blue-500" />
                <span>Lokasi: {currentRoom.building}, Lantai {currentRoom.floor} • PIC: {currentRoom.picName}</span>
              </p>
            )}
          </div>

          {/* Date and Times */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Penggunaan *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Mulai *
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Selesai *
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
              </div>
            </div>
          </div>

          {/* Agenda / Keperluan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Keperluan / Agenda Kegiatan *
            </label>
            <textarea
              required
              rows={2}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Jelaskan tujuan peminjaman secara jelas (misal: Praktik Tambahan Pemrograman Web, Latihan Teater Lomba, Rapat Harian Pengurus OSIS)"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Supervisor & Attendee count */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Guru Pembimbing / Penanggung Jawab *
              </label>
              <input
                type="text"
                required
                value={supervisorName}
                onChange={(e) => setSupervisorName(e.target.value)}
                placeholder="Nama Guru Pembina atau Wali Kelas"
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Estimasi Jumlah Siswa / Peserta
              </label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={attendeeCount}
                onChange={(e) => setAttendeeCount(Number(e.target.value))}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Additional School Equipment */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Peminjaman Perlengkapan Sarpras Tambahan (Opsional)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ADDITIONAL_EQUIPMENT.map((eq) => {
                const isSelected = additionalItems.includes(eq);
                return (
                  <button
                    type="button"
                    key={eq}
                    onClick={() => toggleEquipment(eq)}
                    className={`p-2 rounded-xl text-xs text-left border flex items-center justify-between transition cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 border-blue-400 text-blue-900 font-semibold'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span>{eq}</span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0 ml-1" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Catatan Khusus (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Kunci diambil pukul 07:45 di pos piket Sarpras"
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Pertanggungjawaban notice */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-start gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-700 flex-shrink-0 mt-0.5" />
            <div>
              <strong>Pernyataan Pertanggungjawaban:</strong>
              <p className="mt-0.5 text-slate-500 text-[11px]">
                Dengan mengajukan peminjaman ini, pengurus kelas/ekskul bersedia menjaga kebersihan, mematikan AC & lampu sebelum meninggalkan ruangan, serta mengembalikan kunci ke pihak Sarpras.
              </p>
            </div>
          </div>

          {conflictWarning && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong>Peringatan Jadwal:</strong>
                <p>{conflictWarning}</p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Footer Submit */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white rounded-xl text-xs font-semibold shadow-md transition cursor-pointer"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : bookingToEdit
                ? 'Simpan Perubahan Peminjaman'
                : 'Kirim Permohonan Peminjaman'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
