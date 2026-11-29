import React, { useState } from 'react';
import { 
  Bell, 
  Check, 
  CheckCheck, 
  X, 
  AlertCircle, 
  Info, 
  ShieldAlert, 
  CheckCircle2, 
  Calendar, 
  Zap, 
  Clock, 
  UserCheck, 
  FileText,
  Radio,
  Trash2
} from 'lucide-react';
import { NotificationItem, User } from '../types';
import { StorageService } from '../services/storage';
import { isNotificationVisibleForUser, getNotificationBadgeInfo } from '../utils/notificationFilter';

interface NotificationCenterProps {
  currentUser: User | null;
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  currentUser,
  isOpen,
  onClose,
  notifications,
}) => {
  const [activeTab, setActiveTab] = useState<string>('all');
  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState(false);

  if (!isOpen) return null;

  // 1. Filter notifications strictly by visibility rules
  const visibleNotifications = notifications.filter((n) =>
    isNotificationVisibleForUser(n, currentUser)
  );

  // 2. Secondary tab filtering according to role
  const filteredNotifications = visibleNotifications.filter((n) => {
    if (activeTab === 'all') return true;

    // Landing Tabs
    if (!currentUser) {
      if (activeTab === 'booked') {
        return n.category === 'ROOM_BOOKED' || n.title.toLowerCase().includes('terbooking');
      }
      if (activeTab === 'started') {
        return (
          n.category === 'ROOM_STARTED' ||
          n.title.toLowerCase().includes('dimulai') ||
          n.title.toLowerCase().includes('sedang digunakan')
        );
      }
      return true;
    }

    // Pengurus Tabs
    if (currentUser.role === 'USER') {
      if (activeTab === 'my_bookings') {
        return n.targetUserId === currentUser.id;
      }
      if (activeTab === 'rooms') {
        return (
          n.category === 'ROOM_BOOKED' ||
          n.category === 'ROOM_STARTED' ||
          (!n.targetRole && !n.targetUserId)
        );
      }
      return true;
    }

    // Admin Tabs
    if (currentUser.role === 'ADMIN') {
      if (activeTab === 'need_action') {
        return (
          n.category === 'BOOKING_REQUEST' ||
          n.category === 'ACCOUNT_REQUEST' ||
          n.title.toLowerCase().includes('menunggu')
        );
      }
      if (activeTab === 'room_activity') {
        return (
          n.category === 'ROOM_BOOKED' ||
          n.category === 'ROOM_STARTED' ||
          n.title.toLowerCase().includes('ruangan')
        );
      }
      if (activeTab === 'system') {
        return n.category === 'ADMIN_AUDIT';
      }
      return true;
    }

    return true;
  });

  const unreadCount = visibleNotifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = () => {
    void StorageService.markAllNotificationsRead();
  };

  const handleItemClick = (item: NotificationItem) => {
    void StorageService.markNotificationAsRead(item.id);
  };

  const handleDeleteOne = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    void StorageService.deleteNotification(id);
  };

  const handleConfirmClearAll = () => {
    void StorageService.deleteNotifications(visibleNotifications.map((n) => n.id));
    setIsConfirmClearOpen(false);
    setActiveTab('all');
  };

  const handleClosePanel = () => {
    setIsConfirmClearOpen(false);
    onClose();
  };

  const getNotificationIcon = (item: NotificationItem) => {
    if (item.category === 'ROOM_STARTED' || item.title.toLowerCase().includes('dimulai')) {
      return (
        <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-300 text-amber-600 flex items-center justify-center shrink-0">
          <Zap className="w-4 h-4" />
        </div>
      );
    }
    if (item.category === 'ROOM_BOOKED' || item.title.toLowerCase().includes('terbooking')) {
      return (
        <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-300 text-blue-600 flex items-center justify-center shrink-0">
          <Calendar className="w-4 h-4" />
        </div>
      );
    }
    if (item.category === 'BOOKING_REQUEST') {
      return (
        <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-300 text-indigo-600 flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </div>
      );
    }
    if (item.category === 'ACCOUNT_REQUEST') {
      return (
        <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-300 text-purple-600 flex items-center justify-center shrink-0">
          <UserCheck className="w-4 h-4" />
        </div>
      );
    }
    if (item.type === 'SUCCESS') {
      return (
        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-300 text-emerald-600 flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-4 h-4" />
        </div>
      );
    }
    if (item.type === 'ALERT') {
      return (
        <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-300 text-rose-600 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-4 h-4" />
        </div>
      );
    }
    if (item.type === 'WARNING') {
      return (
        <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-300 text-amber-600 flex items-center justify-center shrink-0">
          <AlertCircle className="w-4 h-4" />
        </div>
      );
    }
    return (
      <div className="w-8 h-8 rounded-lg bg-slate-500/10 border border-slate-300 text-slate-600 flex items-center justify-center shrink-0">
        <Info className="w-4 h-4" />
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity" 
        onClick={handleClosePanel}
      />

      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col">
          
          {/* Header */}
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-blue-600/30 rounded-lg text-blue-400">
                {!currentUser ? <Radio className="w-5 h-5 text-emerald-400" /> : <Bell className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold leading-tight">
                  {!currentUser 
                    ? 'Info Keterisian Ruangan Terkini' 
                    : currentUser.role === 'ADMIN'
                    ? 'Pusat Notifikasi Sarpras'
                    : 'Pemberitahuan Pengurus'}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {!currentUser 
                    ? 'Informasi ruangan terbooking & baru dimulai' 
                    : unreadCount > 0 
                    ? `${unreadCount} pemberitahuan belum dibaca` 
                    : 'Semua pemberitahuan telah dibaca'}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  title="Tandai semua dibaca"
                  className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded flex items-center gap-1 transition cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Baca Semua</span>
                </button>
              )}
              <button
                onClick={handleClosePanel}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
                title="Tutup Panel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Context Banner */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-slate-700 font-medium truncate">
                {!currentUser 
                  ? 'Mode Tamu / Landing (Info Publik)' 
                  : currentUser.role === 'ADMIN'
                  ? `Admin: ${currentUser.name}`
                  : `Pengurus: ${currentUser.organization}`}
              </span>
            </div>
            {visibleNotifications.length > 0 && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setIsConfirmClearOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                  title="Hapus semua notifikasi"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus Semua</span>
                </button>
              </div>
            )}
          </div>

          {/* Inline In-App Confirmation for Delete All */}
          {isConfirmClearOpen && visibleNotifications.length > 0 && (
            <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 flex items-center justify-between gap-2 text-xs">
              <span className="text-rose-800 font-medium">
                Hapus semua ({visibleNotifications.length}) notifikasi?
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setIsConfirmClearOpen(false)}
                  className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 font-medium cursor-pointer transition"
                >
                  Batal
                </button>
                <button
                  onClick={handleConfirmClearAll}
                  className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer transition"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          )}

          {/* Role-Specific Filter Tabs */}
          <div className="px-3 pt-2 pb-2 bg-white border-b border-slate-100 flex items-center gap-1 overflow-x-auto text-xs">
            {!currentUser ? (
              // Landing Tabs
              <>
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'all'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Semua Terkini ({visibleNotifications.length})
                </button>
                <button
                  onClick={() => setActiveTab('booked')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'booked'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  📅 Terbooking ({visibleNotifications.filter((n) => n.category === 'ROOM_BOOKED' || n.title.toLowerCase().includes('terbooking')).length})
                </button>
                <button
                  onClick={() => setActiveTab('started')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'started'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  ⚡ Baru Dimulai ({visibleNotifications.filter((n) => n.category === 'ROOM_STARTED' || n.title.toLowerCase().includes('dimulai') || n.title.toLowerCase().includes('sedang digunakan')).length})
                </button>
              </>
            ) : currentUser.role === 'USER' ? (
              // Pengurus Tabs
              <>
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'all'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Semua ({visibleNotifications.length})
                </button>
                <button
                  onClick={() => setActiveTab('my_bookings')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'my_bookings'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  📋 Peminjaman Saya ({visibleNotifications.filter((n) => n.targetUserId === currentUser.id).length})
                </button>
                <button
                  onClick={() => setActiveTab('rooms')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'rooms'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  🏢 Info Ruangan ({visibleNotifications.filter((n) => n.category === 'ROOM_BOOKED' || n.category === 'ROOM_STARTED' || (!n.targetRole && !n.targetUserId)).length})
                </button>
              </>
            ) : (
              // Admin Tabs
              <>
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'all'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Semua ({visibleNotifications.length})
                </button>
                <button
                  onClick={() => setActiveTab('need_action')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'need_action'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  ⏳ Perlu ACC ({visibleNotifications.filter((n) => n.category === 'BOOKING_REQUEST' || n.category === 'ACCOUNT_REQUEST' || n.title.toLowerCase().includes('menunggu')).length})
                </button>
                <button
                  onClick={() => setActiveTab('room_activity')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'room_activity'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  ⚡ Aktivitas Ruangan ({visibleNotifications.filter((n) => n.category === 'ROOM_BOOKED' || n.category === 'ROOM_STARTED').length})
                </button>
                <button
                  onClick={() => setActiveTab('system')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 ${
                    activeTab === 'system'
                      ? 'bg-slate-700 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  ⚙️ Sistem ({visibleNotifications.filter((n) => n.category === 'ADMIN_AUDIT').length})
                </button>
              </>
            )}
          </div>

          {/* Notification List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {filteredNotifications.length === 0 ? (
              <div className="py-16 text-center text-slate-400 px-6">
                <Bell className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p className="font-semibold text-slate-700 text-sm">Belum ada info terkini</p>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {!currentUser 
                    ? 'Hanya pembaruan mengenai ruangan yang sudah terbooking dan kegiatan yang baru saja dimulai yang akan ditampilkan di halaman ini.'
                    : currentUser.role === 'USER'
                    ? 'Pemberitahuan khusus permohonan peminjaman Anda dan status ruangan yang sedang aktif akan muncul di sini.'
                    : 'Tidak ada notifikasi aktif untuk kategori ini.'}
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => {
                const badgeInfo = getNotificationBadgeInfo(notif);

                return (
                  <div
                    key={notif.id}
                    onClick={() => handleItemClick(notif)}
                    className={`p-3.5 rounded-xl transition cursor-pointer border text-left ${
                      notif.isRead
                        ? 'bg-white hover:bg-slate-50/90 border-slate-200/80 text-slate-700 shadow-2xs'
                        : 'bg-blue-50/60 hover:bg-blue-50 border-blue-200/90 text-slate-900 shadow-xs'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {getNotificationIcon(notif)}
                      
                      <div className="flex-1 min-w-0">
                        {/* Tag Badge, Timestamp & Single Delete */}
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${badgeInfo.badgeClass}`}>
                            {badgeInfo.label}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] text-slate-400 flex items-center gap-1 font-medium">
                              <Clock className="w-2.5 h-2.5" />
                              {notif.timestamp}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteOne(e, notif.id)}
                              title="Hapus notifikasi ini"
                              aria-label="Hapus notifikasi ini"
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Title */}
                        <h4 className={`text-xs sm:text-sm font-bold leading-snug line-clamp-2 ${!notif.isRead ? 'text-slate-900' : 'text-slate-700'}`}>
                          {notif.title}
                        </h4>

                        {/* Message Content */}
                        <p className="text-xs text-slate-600 leading-relaxed mt-1 line-clamp-3">
                          {notif.message}
                        </p>

                        {/* Read Status helper */}
                        {!notif.isRead && (
                          <div className="mt-2.5 flex items-center gap-1 text-[10px] text-blue-600 font-semibold">
                            <Check className="w-3 h-3" />
                            <span>Klik untuk tandai sudah dibaca</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Info */}
          <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
            <span className="truncate">
              {!currentUser
                ? 'Panel Notifikasi Terbuka • SMKN 46'
                : `Masuk sebagai: ${currentUser.name}`}
            </span>
            <span className="font-semibold text-slate-600 shrink-0">RUKI Sarpras</span>
          </div>

        </div>
      </div>
    </div>
  );
};
