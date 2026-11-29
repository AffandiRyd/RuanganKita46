import React, { useState, useEffect } from 'react';
import { StorageService } from './services/storage';
import { User, Room, RoomCategoryItem, Booking, NotificationItem, ThemeType } from './types';
import { Navbar } from './components/Navbar';
import { GuestRoomBoard } from './components/GuestRoomBoard';
import { UserPortal } from './components/UserPortal';
import { AdminDashboard } from './components/AdminDashboard';
import { UserAuthModal } from './components/UserAuthModal';
import { BookingModal } from './components/BookingModal';
import { RoomDetailModal } from './components/RoomDetailModal';
import { NotificationCenter } from './components/NotificationCenter';
import { GolangDbModal } from './components/GolangDbModal';
import { AccountSettingsModal } from './components/AccountSettingsModal';
import { THEMES } from './components/ThemeConfig';
import { Bell, ShieldCheck, CheckCircle2, AlertCircle, Info, ExternalLink } from 'lucide-react';

export default function App() {
  // Application Data States
  const [currentUser, setCurrentUser] = useState<User | null>(() => StorageService.getCurrentUser());
  const [rooms, setRooms] = useState<Room[]>(() => StorageService.getRooms());
  const [categories, setCategories] = useState<RoomCategoryItem[]>(() => StorageService.getCategories());
  const [bookings, setBookings] = useState<Booking[]>(() => StorageService.getBookings());
  const [users, setUsers] = useState<User[]>(() => StorageService.getUsers());
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => StorageService.getNotifications());
  const [theme, setTheme] = useState<ThemeType>(() => StorageService.getTheme());

  // Navigation State - Admin defaults directly to Pusat Sarpras home
  const [currentTab, setCurrentTab] = useState<'board' | 'user_portal' | 'admin_portal'>(() => {
    const savedUser = StorageService.getCurrentUser();
    return savedUser?.role === 'ADMIN' ? 'admin_portal' : 'board';
  });

  // Modal States
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'first_admin'>('login');
  
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [bookingToEdit, setBookingToEdit] = useState<Booking | null>(null);
  const [selectedRoomForBooking, setSelectedRoomForBooking] = useState<Room | null>(null);

  const [isRoomDetailOpen, setIsRoomDetailOpen] = useState(false);
  const [selectedRoomForDetail, setSelectedRoomForDetail] = useState<Room | null>(null);

  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isTechModalOpen, setIsTechModalOpen] = useState(false);
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState(false);

  // Floating Toast State for Real-Time Event
  const [toastMessage, setToastMessage] = useState<{ title: string; message: string; type: string } | null>(null);
  const [dbMissingNotice, setDbMissingNotice] = useState<string | null>(null);
  const [needsAdminSetup, setNeedsAdminSetup] = useState<boolean>(() => StorageService.needsAdminSetup());

  // Sync state with NeonDB backend & custom reactive events
  useEffect(() => {
    const handleSync = () => {
      setCurrentUser(StorageService.getCurrentUser());
      setRooms(StorageService.getRooms());
      setCategories(StorageService.getCategories());
      setBookings(StorageService.getBookings());
      setUsers(StorageService.getUsers());
      setNotifications(StorageService.getNotifications());
      setTheme(StorageService.getTheme());
      setDbMissingNotice(StorageService.isDatabaseConfigMissing() ? StorageService.getDatabaseError() : null);
      setNeedsAdminSetup(StorageService.needsAdminSetup());
    };

    const handleNotifUpdate = (event: Event) => {
      const currentNotifs = StorageService.getNotifications();
      setNotifications(currentNotifs);
      const customEvent = event as CustomEvent<{ isNewNotification?: boolean }>;
      if (customEvent.detail?.isNewNotification && currentNotifs.length > 0 && !currentNotifs[0].isRead) {
        setToastMessage({
          title: currentNotifs[0].title,
          message: currentNotifs[0].message,
          type: currentNotifs[0].type,
        });
        setTimeout(() => setToastMessage(null), 4500);
      }
    };

    window.addEventListener('ruki_state_updated', handleSync);
    window.addEventListener('ruki_auth_changed', handleSync);
    window.addEventListener('ruki_rooms_updated', handleSync);
    window.addEventListener('ruki_categories_updated', handleSync);
    window.addEventListener('ruki_bookings_updated', handleSync);
    window.addEventListener('ruki_users_updated', handleSync);
    window.addEventListener('ruki_theme_changed', handleSync);
    window.addEventListener('ruki_notifications_updated', handleNotifUpdate);

    // Initial load from NeonDB + periodic refresh every 20s
    void StorageService.syncAll(false);
    const intervalId = window.setInterval(() => {
      void StorageService.syncAll(true);
    }, 20000);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('ruki_state_updated', handleSync);
      window.removeEventListener('ruki_auth_changed', handleSync);
      window.removeEventListener('ruki_rooms_updated', handleSync);
      window.removeEventListener('ruki_categories_updated', handleSync);
      window.removeEventListener('ruki_bookings_updated', handleSync);
      window.removeEventListener('ruki_users_updated', handleSync);
      window.removeEventListener('ruki_theme_changed', handleSync);
      window.removeEventListener('ruki_notifications_updated', handleNotifUpdate);
    };
  }, []);

  const handleOpenAuth = (mode: 'login' | 'register' | 'first_admin' = 'login') => {
    setAuthMode(mode);
    setIsAuthModalOpen(true);
  };

  const handleLogout = () => {
    StorageService.logout();
    setCurrentUser(null);
    setCurrentTab('board');
  };

  const handleRequestBooking = (room?: Room) => {
    if (!currentUser) {
      handleOpenAuth('login');
      return;
    }
    if (currentUser.status === 'MENUNGGU_ACC') {
      setToastMessage({
        title: 'Akun Menunggu ACC',
        message: 'Akun Anda masih berstatus MENUNGGU ACC dari Wakasek Sarpras. Silakan hubungi admin sarpras untuk verifikasi.',
        type: 'WARNING',
      });
      setTimeout(() => setToastMessage(null), 5000);
      return;
    }
    setSelectedRoomForBooking(room || null);
    setBookingToEdit(null);
    setIsBookingModalOpen(true);
  };

  const handleEditBooking = (booking: Booking) => {
    setBookingToEdit(booking);
    setSelectedRoomForBooking(null);
    setIsBookingModalOpen(true);
  };

  const handleOpenRoomDetail = (room: Room) => {
    setSelectedRoomForDetail(room);
    setIsRoomDetailOpen(true);
  };

  const handleThemeChange = (newTheme: ThemeType) => {
    setTheme(newTheme);
    StorageService.setTheme(newTheme);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        currentUser={currentUser}
        currentTab={currentTab}
        onChangeTab={setCurrentTab}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
        onOpenNotifications={() => setIsNotificationOpen(true)}
        onOpenTechModal={() => setIsTechModalOpen(true)}
        onOpenAccountSettings={() => setIsAccountSettingsOpen(true)}
        notifications={notifications}
        theme={theme}
        onChangeTheme={handleThemeChange}
      />

      {/* Main App Content View */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {dbMissingNotice && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold block text-sm">Konfigurasi Database Diperlukan</strong>
              <p className="mt-0.5 leading-relaxed">
                {dbMissingNotice} Tambahkan variabel <code className="px-1.5 py-0.5 bg-amber-100 rounded font-mono">DATABASE_URL</code> dari neondb.com melalui menu <strong>Settings → Secrets</strong> lalu muat ulang halaman.
              </p>
            </div>
          </div>
        )}

        {!dbMissingNotice && needsAdminSetup && !currentUser && (
          <div className="mb-6 p-4 rounded-2xl bg-blue-50 border border-blue-200 text-blue-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <strong className="font-bold block text-sm">Database NeonDB Siap — Akun Admin Sarpras Belum Dibuat</strong>
                <p className="mt-0.5 leading-relaxed">
                  Belum ada akun Admin Sarpras di database. Buat akun Admin pertama Anda (misalnya <span className="font-mono font-semibold">ruki@smk.id</span>) untuk mulai mengisi kategori, ruangan, dan mengelola peminjaman.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleOpenAuth('first_admin')}
              className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold shrink-0 transition cursor-pointer shadow-xs"
            >
              Buat Akun Admin Sarpras
            </button>
          </div>
        )}

        {currentTab === 'board' && (
          <GuestRoomBoard
            rooms={rooms}
            categories={categories}
            bookings={bookings}
            currentUser={currentUser}
            theme={theme}
            onOpenRoomDetail={handleOpenRoomDetail}
            onRequestBooking={handleRequestBooking}
            onOpenAuth={() => handleOpenAuth('login')}
          />
        )}

        {currentTab === 'user_portal' && currentUser && (
          <UserPortal
            currentUser={currentUser}
            bookings={bookings}
            rooms={rooms}
            theme={theme}
            onRequestBooking={() => handleRequestBooking()}
            onEditBooking={handleEditBooking}
            onOpenAccountSettings={() => setIsAccountSettingsOpen(true)}
          />
        )}

        {currentTab === 'admin_portal' && currentUser && currentUser.role === 'ADMIN' && (
          <AdminDashboard
            currentUser={currentUser}
            rooms={rooms}
            categories={categories}
            bookings={bookings}
            users={users}
            theme={theme}
            onOpenNewBooking={() => handleRequestBooking()}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-400 border-t border-slate-800 text-xs py-10 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-white font-bold text-base">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                <span>RUKI — Sarana & Prasarana</span>
              </div>
              <p className="text-slate-400 max-w-xl text-xs leading-relaxed">
                Sistem Informasi & Manajemen Peminjaman Ruang Kelas, Laboratorium Kejuruan, dan Aula Serbaguna SMK Negeri 46 Jakarta Timur.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsTechModalOpen(true)}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-400 rounded-xl font-mono text-xs border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
              >
                <span>Spesifikasi Golang & NeonDB 5432</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2">
            <div>
              © 2026 Tim Sarana dan Prasarana SMK Negeri 46 Jakarta. Jl. Cipinang Muara I, Jatinegara, Jakarta Timur.
            </div>
            <div className="flex items-center gap-4">
              <span>Keamanan JWT & Anti-SQL Injection</span>
              <span>•</span>
              <span>PostgreSQL Port 5432</span>
              <span>•</span>
              <span>Export XLSX Ready</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <UserAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(u) => {
          setCurrentUser(u);
          if (u.role === 'ADMIN') {
            setCurrentTab('admin_portal');
          } else {
            setCurrentTab('board');
          }
        }}
        theme={theme}
        initialMode={authMode}
        needsAdminSetup={needsAdminSetup}
      />

      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => {
          setIsBookingModalOpen(false);
          setBookingToEdit(null);
          setSelectedRoomForBooking(null);
        }}
        currentUser={currentUser}
        rooms={rooms}
        selectedRoom={selectedRoomForBooking}
        bookingToEdit={bookingToEdit}
        onSuccess={() => {
          setBookings(StorageService.getBookings());
          setRooms(StorageService.getRooms());
        }}
        theme={theme}
      />

      <RoomDetailModal
        room={selectedRoomForDetail}
        categories={categories}
        isOpen={isRoomDetailOpen}
        onClose={() => setIsRoomDetailOpen(false)}
        bookings={bookings}
        onBookThisRoom={(r) => handleRequestBooking(r)}
      />

      <NotificationCenter
        currentUser={currentUser}
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        notifications={notifications}
      />

      <GolangDbModal
        isOpen={isTechModalOpen}
        onClose={() => setIsTechModalOpen(false)}
      />

      <AccountSettingsModal
        isOpen={isAccountSettingsOpen}
        onClose={() => setIsAccountSettingsOpen(false)}
        currentUser={currentUser}
        onSuccess={(updatedUser) => {
          setCurrentUser(updatedUser);
          setUsers(StorageService.getUsers());
        }}
      />

      {/* Real-time Toast Alert Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white p-4 rounded-2xl shadow-2xl border border-slate-700 flex items-start gap-3 animate-in slide-in-from-bottom-5 duration-300">
          <div className="p-2 rounded-xl bg-blue-600/30 text-blue-400 mt-0.5">
            <Bell className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-white truncate">{toastMessage.title}</h4>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed line-clamp-2">
              {toastMessage.message}
            </p>
          </div>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white p-1"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
