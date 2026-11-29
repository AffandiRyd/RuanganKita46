import React from 'react';
import { BookOpen, Clock, Sun, Sunset } from 'lucide-react';

export const SchoolScheduleInfo: React.FC = () => {
  return (
    <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900 text-base flex flex-wrap items-center gap-2">
            <span>Jadwal Penggunaan Ruangan Sekolah (06:30 - 17:00 WIB)</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
              Jadwal Resmi SMKN 46
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pembagian sesi pagi untuk Kegiatan Belajar Mengajar (KBM) dan sesi sore untuk Ekstrakurikuler
          </p>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold shrink-0 self-start sm:self-auto">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span>Batas Tutup: 17:00 WIB</span>
        </div>
      </div>

      {/* Simple 2-Card Schedule: Pagi (KBM) & Sore (Ekskul) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Jadwal Pagi: KBM */}
        <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200/80 flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-rose-100 text-rose-700 shrink-0">
            <Sun className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 text-sm">Jadwal Pagi — KBM</span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white">
                  Belajar
                </span>
              </div>
              <span className="font-mono font-bold text-xs text-rose-700 bg-white px-2.5 py-1 rounded-lg border border-rose-200">
                06:30 - 15:00 WIB
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Waktu prioritas penuh untuk Kegiatan Belajar Mengajar (KBM) kelas, praktikum laboratorium, dan kegiatan akademik sekolah.
            </p>
          </div>
        </div>

        {/* Jadwal Sore: Ekskul */}
        <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-indigo-100 text-indigo-700 shrink-0">
            <Sunset className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 text-sm">Jadwal Sore — Ekskul</span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-600 text-white">
                  Ekskul
                </span>
              </div>
              <span className="font-mono font-bold text-xs text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-200">
                15:00 - 17:00 WIB
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Sesi khusus kegiatan ekstrakurikuler, organisasi siswa (OSIS), dan latihan tambahan setelah jam pelajaran berakhir.
            </p>
          </div>
        </div>
      </div>

      {/* Aturan / Reminder (Tetap Dipertahankan) */}
      <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl flex items-start sm:items-center gap-2 text-xs text-amber-900">
        <BookOpen className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
        <div>
          <span className="font-bold mr-1">Aturan Sarpras SMKN 46:</span>
          <span className="text-amber-800 leading-relaxed">
            Pukul <strong>06:30 - 15:00 WIB</strong> diprioritaskan penuh untuk Kegiatan Belajar Mengajar (KBM). Seluruh kegiatan Ekstrakurikuler diizinkan mulai pukul <strong>15:00 WIB</strong> dan wajib selesai serta mengembalikan kunci paling lambat pukul <strong>17:00 WIB</strong> (batas maksimal operasional sekolah).
          </span>
        </div>
      </div>
    </div>
  );
};
