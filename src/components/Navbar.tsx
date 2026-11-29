import React, { useState } from 'react';
import { 
  Bell, 
  LogOut, 
  LogIn, 
  UserPlus, 
  ShieldCheck, 
  ChevronDown, 
  DoorOpen, 
  CalendarCheck,
  KeyRound
} from 'lucide-react';
import { User, ThemeType, NotificationItem } from '../types';
import { isNotificationVisibleForUser } from '../utils/notificationFilter';

interface NavbarProps {
  currentUser: User | null;
  currentTab: 'board' | 'user_portal' | 'admin_portal';
  onChangeTab: (tab: 'board' | 'user_portal' | 'admin_portal') => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onLogout: () => void;
  onOpenNotifications: () => void;
  onOpenTechModal: () => void;
  onOpenAccountSettings?: () => void;
  notifications: NotificationItem[];
  theme: ThemeType;
  onChangeTheme: (theme: ThemeType) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  currentTab,
  onChangeTab,
  onOpenAuth,
  onLogout,
  onOpenNotifications,
  onOpenAccountSettings,
  notifications,
}) => {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  // Unread notifications for this user using exact role and landing restrictions
  const unreadCount = notifications.filter(
    (n) => !n.isRead && isNotificationVisibleForUser(n, currentUser)
  ).length;

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18">
          
          {/* Brand Minimalist Header */}
          <div className="flex items-center">
            <button
              onClick={() => onChangeTab(currentUser?.role === 'ADMIN' ? 'admin_portal' : 'board')}
              className="flex flex-col text-left group cursor-pointer focus:outline-none py-1"
            >
              <span className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 group-hover:text-blue-600 transition-colors leading-none">
                RUKI
              </span>
              <span className="text-[11px] sm:text-xs font-medium text-slate-500 tracking-normal mt-1 leading-none">
                Sarana & Prasarana
              </span>
            </button>
          </div>

          {/* Quick Tab links for logged in user */}
          {currentUser && (
            <div className="hidden md:flex items-center gap-2 text-xs font-semibold">
              {currentUser.role === 'ADMIN' && (
                <button
                  onClick={() => onChangeTab('admin_portal')}
                  className={`px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                    currentTab === 'admin_portal'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-blue-700 hover:bg-slate-100'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Pusat Sarpras</span>
                </button>
              )}

              <button
                onClick={() => onChangeTab('board')}
                className={`px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                  currentTab === 'board'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <DoorOpen className="w-3.5 h-3.5" />
                <span>Papan Ruangan</span>
              </button>

              <button
                onClick={() => onChangeTab('user_portal')}
                className={`px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                  currentTab === 'user_portal'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>Peminjaman Saya</span>
              </button>
            </div>
          )}

          {/* Right Utility Actions */}
          <div className="flex items-center gap-2.5">

            {/* Real-Time Notification Bell */}
            <button
              onClick={onOpenNotifications}
              className="relative p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
              title="Notifikasi Real-Time"
            >
              <Bell className="w-4 h-4 text-slate-600" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs animate-bounce">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* User Session Area */}
            {currentUser ? (
              <div className="relative">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2 p-1.5 pl-2.5 rounded-2xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition cursor-pointer"
                >
                  <div className="text-left hidden sm:block">
                    <div className="text-xs font-bold text-slate-900 truncate max-w-[130px]">
                      {currentUser.name}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate max-w-[130px]">
                      {currentUser.organization}
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                    {currentUser.name.charAt(0)}
                  </div>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <div className="text-xs font-bold text-slate-900">{currentUser.name}</div>
                      <div className="text-[11px] text-slate-500">{currentUser.organization}</div>
                      <div className="mt-1">
                        <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          currentUser.status === 'DISETUJUI' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {currentUser.status === 'DISETUJUI' ? 'Akun Terverifikasi (ACC)' : 'Menunggu ACC Sarpras'}
                        </span>
                      </div>
                    </div>

                    <div className="py-1">
                      {currentUser.role === 'ADMIN' && (
                        <button
                          onClick={() => {
                            onChangeTab('admin_portal');
                            setIsUserMenuOpen(false);
                          }}
                          className={`w-full px-4 py-2 text-xs text-left flex items-center gap-2 cursor-pointer ${
                            currentTab === 'admin_portal' ? 'font-bold text-blue-600 bg-blue-50/50' : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                          <span>Pusat Sarpras (Home)</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          onChangeTab('board');
                          setIsUserMenuOpen(false);
                        }}
                        className={`w-full px-4 py-2 text-xs text-left flex items-center gap-2 cursor-pointer ${
                          currentTab === 'board' ? 'font-bold text-blue-600 bg-blue-50/50' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <DoorOpen className="w-3.5 h-3.5 text-blue-600" />
                        <span>
                          {currentUser.role !== 'ADMIN' ? 'Papan Ruangan (Home)' : 'Papan Monitoring Ruangan'}
                        </span>
                      </button>

                      <button
                        onClick={() => {
                          onChangeTab('user_portal');
                          setIsUserMenuOpen(false);
                        }}
                        className={`w-full px-4 py-2 text-xs text-left flex items-center gap-2 cursor-pointer ${
                          currentTab === 'user_portal' ? 'font-bold text-blue-600 bg-blue-50/50' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <CalendarCheck className="w-3.5 h-3.5 text-blue-600" />
                        <span>Peminjaman Saya</span>
                      </button>
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      {onOpenAccountSettings && (
                        <button
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            onOpenAccountSettings();
                          }}
                          className="w-full px-4 py-2 text-xs text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                          <span>Ubah Email &amp; Sandi</span>
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full px-4 py-2 text-xs text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar Akun</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onOpenAuth('login')}
                  className="px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 transition cursor-pointer flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5 text-slate-500" />
                  <span>Masuk</span>
                </button>

                <button
                  onClick={() => onOpenAuth('register')}
                  className="hidden sm:flex px-4 py-2 rounded-xl text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white shadow-xs transition cursor-pointer items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Daftar Pengurus</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Navigation Strip for logged in users */}
        {currentUser && (
          <div className="flex md:hidden py-2 border-t border-slate-100 overflow-x-auto text-xs font-semibold gap-1">
            {currentUser.role === 'ADMIN' && (
              <button
                onClick={() => onChangeTab('admin_portal')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap cursor-pointer ${
                  currentTab === 'admin_portal' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Pusat Sarpras
              </button>
            )}

            <button
              onClick={() => onChangeTab('board')}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap cursor-pointer ${
                currentTab === 'board' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Papan Ruangan
            </button>

            <button
              onClick={() => onChangeTab('user_portal')}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap cursor-pointer ${
                currentTab === 'user_portal' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Peminjaman Saya
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
