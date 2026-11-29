import React, { useState } from 'react';
import { 
  BarChart3, 
  Users, 
  DoorOpen, 
  Calendar, 
  FileSpreadsheet, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertTriangle, 
  Plus, 
  Edit, 
  Trash2, 
  ShieldCheck, 
  Phone, 
  Sparkles, 
  TrendingUp, 
  Building, 
  Search,
  Check,
  X,
  ArrowUpDown,
  FileCheck2,
  Info,
  UserPlus,
  Tag,
  Eye,
  EyeOff
} from 'lucide-react';
import { Room, RoomCategoryItem, Booking, BookingStatus, User, ThemeType, Role, UserStatus } from '../types';
import { StorageService } from '../services/storage';
import { exportBookingsToExcel } from '../services/exportExcel';
import { THEMES } from './ThemeConfig';
import { SchoolScheduleInfo } from './SchoolScheduleInfo';
import { getIndonesianDayName, formatIndonesianDayDate, INDONESIAN_DAYS } from '../utils/dateFormat';

interface AdminDashboardProps {
  currentUser: User;
  rooms: Room[];
  categories: RoomCategoryItem[];
  bookings: Booking[];
  users: User[];
  theme: ThemeType;
  onOpenNewBooking: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  rooms,
  categories,
  bookings,
  users,
  theme,
  onOpenNewBooking,
}) => {
  const themeConfig = THEMES[theme] || THEMES.navy;
  const [activeTab, setActiveTab] = useState<'analytics' | 'users_acc' | 'bookings' | 'rooms_crud'>('analytics');
  
  // Modals for CRUD rooms
  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  // Room Form State
  const [roomName, setRoomName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [roomCategory, setRoomCategory] = useState<Room['category']>(categories[0]?.id || 'LAB_KOMPUTER');
  const [roomFloor, setRoomFloor] = useState<number>(2);
  const [roomBuilding, setRoomBuilding] = useState('Gedung Praktik Kejuruan');
  const [roomCapacity, setRoomCapacity] = useState<number>(36);
  const [roomFacilitiesStr, setRoomFacilitiesStr] = useState('');
  const [roomImageUrl, setRoomImageUrl] = useState('');
  const [roomPicName, setRoomPicName] = useState('');
  const [roomPicPhone, setRoomPicPhone] = useState('');
  const [roomDescription, setRoomDescription] = useState('');
  const [roomFormError, setRoomFormError] = useState('');

  // Rejection modal state for User or Booking
  const [rejectItem, setRejectItem] = useState<{ type: 'USER' | 'BOOKING'; id: string; name: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Delete confirmation modal state
  const [roomToDelete, setRoomToDelete] = useState<{ id: string; name: string; code: string } | null>(null);
  const [bookingToDelete, setBookingToDelete] = useState<Booking | null>(null);
  const [isBulkDeleteBookingsOpen, setIsBulkDeleteBookingsOpen] = useState(false);

  // User Accounts CRUD States
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userName, setUserName] = useState('');
  const [userIdentityNumber, setUserIdentityNumber] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [showUserPassword, setShowUserPassword] = useState(false);
  const [userOrganization, setUserOrganization] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userRole, setUserRole] = useState<Role>('USER');
  const [userStatus, setUserStatus] = useState<UserStatus>('DISETUJUI');
  const [userFormError, setUserFormError] = useState('');
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | Role>('ALL');

  // Category CRUD States
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<RoomCategoryItem | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categoryIcon, setCategoryIcon] = useState('🏷️');
  const [categoryDescription, setCategoryDescription] = useState('');
  const [categoryFormError, setCategoryFormError] = useState('');
  const [categoryToDelete, setCategoryToDelete] = useState<RoomCategoryItem | null>(null);
  const [categoryDeleteError, setCategoryDeleteError] = useState('');

  // Search, filter & sort in tables
  const [bookingFilterStatus, setBookingFilterStatus] = useState<string>('ALL');
  const [bookingFilterDay, setBookingFilterDay] = useState<string>('ALL');
  const [bookingFilterCategory, setBookingFilterCategory] = useState<string>('ALL');
  const [bookingFilterDate, setBookingFilterDate] = useState<string>('');
  const [bookingSortOrder, setBookingSortOrder] = useState<'date_desc' | 'date_asc'>('date_desc');
  const [userSearchTerm, setUserSearchTerm] = useState<string>('');

  // Export Excel Modal State (Multi-Category Selection)
  const ALL_BOOKING_STATUSES: BookingStatus[] = ['MENUNGGU', 'DISETUJUI', 'SEDANG_BERJALAN', 'SELESAI', 'DITOLAK'];
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportSelectedCategories, setExportSelectedCategories] = useState<string[]>(() => categories.map((c) => c.id));
  const [exportSelectedStatuses, setExportSelectedStatuses] = useState<BookingStatus[]>(ALL_BOOKING_STATUSES);
  const [exportIncludeSheets, setExportIncludeSheets] = useState({
    bookings: true,
    rooms: true,
    users: true,
  });

  // 1. Analytics Calculations
  const totalRooms = rooms.length;
  const inUseRooms = rooms.filter((r) => r.status === 'DIGUNAKAN').length;
  const bookedRooms = rooms.filter((r) => r.status === 'DIBOOKING').length;
  const availableRooms = rooms.filter((r) => r.status === 'TERSEDIA').length;
  const pendingUsers = users.filter((u) => u.status === 'MENUNGGU_ACC');
  const pendingBookings = bookings.filter((b) => b.status === 'MENUNGGU');

  const roomUtilizationPct = totalRooms > 0 ? Math.round(((inUseRooms + bookedRooms) / totalRooms) * 100) : 0;

  // Category usage count
  const categoryCounts = rooms.reduce((acc, r) => {
    acc[r.category] = (acc[r.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Top borrowed rooms
  const roomBookingFrequency = bookings.reduce((acc, b) => {
    acc[b.roomName] = (acc[b.roomName] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const sortedTopRooms = Object.entries(roomBookingFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // 2. Room CRUD Handlers
  const handleOpenAddRoom = () => {
    setEditingRoom(null);
    setRoomName('');
    setRoomCode(`RUM-${Math.floor(100 + Math.random() * 900)}`);
    setRoomCategory(categories[0]?.id || 'LAB_KOMPUTER');
    setRoomFloor(2);
    setRoomBuilding('Gedung Praktik Kejuruan');
    setRoomCapacity(36);
    setRoomFacilitiesStr('AC 2 PK, Projector Full HD, WiFi 6, Whiteboard');
    setRoomImageUrl('https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=800&q=80');
    setRoomPicName('Laboran Sarpras SMKN 46');
    setRoomPicPhone('0812-3456-7890');
    setRoomDescription('Laboratorium kejuruan SMKN 46 Jakarta.');
    setRoomFormError('');
    setIsRoomModalOpen(true);
  };

  const handleOpenEditRoom = (room: Room) => {
    setEditingRoom(room);
    setRoomName(room.name);
    setRoomCode(room.code);
    setRoomCategory(room.category);
    setRoomFloor(room.floor);
    setRoomBuilding(room.building);
    setRoomCapacity(room.capacity);
    setRoomFacilitiesStr(room.facilities.join(', '));
    setRoomImageUrl(room.imageUrl);
    setRoomPicName(room.picName);
    setRoomPicPhone(room.picPhone);
    setRoomDescription(room.description);
    setRoomFormError('');
    setIsRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoomFormError('');
    const facilities = roomFacilitiesStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingRoom) {
      const res = await StorageService.updateRoom({
        ...editingRoom,
        name: roomName,
        code: roomCode,
        category: roomCategory,
        floor: Number(roomFloor),
        building: roomBuilding,
        capacity: Number(roomCapacity),
        facilities,
        imageUrl: roomImageUrl,
        picName: roomPicName,
        picPhone: roomPicPhone,
        description: roomDescription,
      });
      if (!res.success) {
        setRoomFormError(res.message || 'Gagal memperbarui data ruangan.');
        return;
      }
    } else {
      const res = await StorageService.addRoom({
        name: roomName,
        code: roomCode,
        category: roomCategory,
        floor: Number(roomFloor),
        building: roomBuilding,
        capacity: Number(roomCapacity),
        facilities,
        imageUrl: roomImageUrl || 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=800&q=80',
        status: 'TERSEDIA',
        picName: roomPicName,
        picPhone: roomPicPhone,
        description: roomDescription,
      });
      if (!res.success) {
        setRoomFormError(res.message || 'Gagal menambahkan ruangan baru.');
        return;
      }
    }

    setIsRoomModalOpen(false);
  };

  const handleDeleteRoom = (roomId: string, name: string, code: string) => {
    setRoomToDelete({ id: roomId, name, code });
  };

  const handleConfirmDeleteRoom = async () => {
    if (!roomToDelete) return;
    await StorageService.deleteRoom(roomToDelete.id);
    setRoomToDelete(null);
  };

  // 2B. Room Category CRUD Handlers
  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCategoryName('');
    setCategoryIcon('🏷️');
    setCategoryDescription('');
    setCategoryFormError('');
    setIsCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (cat: RoomCategoryItem) => {
    setEditingCategory(cat);
    setCategoryName(cat.name);
    setCategoryIcon(cat.icon || '🏷️');
    setCategoryDescription(cat.description || '');
    setCategoryFormError('');
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCategoryFormError('');

    if (!categoryName.trim()) {
      setCategoryFormError('Nama kategori wajib diisi!');
      return;
    }

    if (editingCategory) {
      const res = await StorageService.updateCategory({
        ...editingCategory,
        name: categoryName.trim(),
        icon: categoryIcon.trim() || '🏷️',
        description: categoryDescription.trim(),
      });
      if (!res.success) {
        setCategoryFormError(res.message);
        return;
      }
    } else {
      const res = await StorageService.addCategory({
        name: categoryName.trim(),
        icon: categoryIcon.trim() || '🏷️',
        description: categoryDescription.trim(),
      });
      if (!res.success) {
        setCategoryFormError(res.message);
        return;
      }
    }

    setIsCategoryModalOpen(false);
  };

  const handleOpenDeleteCategory = (cat: RoomCategoryItem) => {
    setCategoryDeleteError('');
    setCategoryToDelete(cat);
  };

  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    const res = await StorageService.deleteCategory(categoryToDelete.id);
    if (!res.success) {
      setCategoryDeleteError(res.message);
      return;
    }
    setCategoryToDelete(null);
    setCategoryDeleteError('');
  };

  // 3. User ACC & CRUD Handlers
  const handleOpenAddUser = () => {
    setEditingUser(null);
    setUserName('');
    setUserIdentityNumber('');
    setUserEmail('');
    setUserPassword('');
    setShowUserPassword(false);
    setUserOrganization('');
    setUserPhone('');
    setUserRole('USER');
    setUserStatus('DISETUJUI');
    setUserFormError('');
    setIsUserModalOpen(true);
  };

  const handleOpenEditUser = (user: User) => {
    setEditingUser(user);
    setUserName(user.name);
    setUserIdentityNumber(user.identityNumber);
    setUserEmail(user.email || '');
    setUserPassword('');
    setShowUserPassword(false);
    setUserOrganization(user.organization);
    setUserPhone(user.phone);
    setUserRole(user.role);
    setUserStatus(user.status);
    setUserFormError('');
    setIsUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError('');

    if (!userName.trim() || !userIdentityNumber.trim() || !userOrganization.trim() || !userPhone.trim()) {
      setUserFormError('Mohon lengkapi semua kolom yang bertanda bintang (*) !');
      return;
    }

    if (userPassword.trim() && userPassword.trim().length < 6) {
      setUserFormError('Kata sandi minimal harus 6 karakter!');
      return;
    }

    if (editingUser) {
      const res = await StorageService.updateUser(editingUser.id, {
        name: userName.trim(),
        identityNumber: userIdentityNumber.trim(),
        email: userEmail.trim() || `${userIdentityNumber.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}@smkn46jkt.sch.id`,
        organization: userOrganization.trim(),
        phone: userPhone.trim(),
        role: userRole,
        status: userStatus,
        ...(userPassword.trim() ? { password: userPassword.trim() } : {}),
      });

      if (!res.success) {
        setUserFormError(res.message);
        return;
      }
    } else {
      const res = await StorageService.addUser({
        name: userName.trim(),
        identityNumber: userIdentityNumber.trim(),
        email: userEmail.trim(),
        password: userPassword.trim() || undefined,
        organization: userOrganization.trim(),
        phone: userPhone.trim(),
        role: userRole,
        status: userStatus,
      });

      if (!res.success) {
        setUserFormError(res.message);
        return;
      }
    }

    setIsUserModalOpen(false);
  };

  const handleConfirmDeleteUser = async () => {
    if (!userToDelete) return;
    await StorageService.deleteUser(userToDelete.id);
    setUserToDelete(null);
  };

  const handleApproveUser = (userId: string) => {
    void StorageService.approveUser(userId);
  };

  const handleOpenReject = (type: 'USER' | 'BOOKING', id: string, name: string) => {
    setRejectItem({ type, id, name });
    setRejectReason(type === 'USER' ? 'Data identitas / NISN tidak terverifikasi di database Dapodik sekolah.' : 'Ruangan dialokasikan untuk kegiatan kedinasan sekolah yang mendesak.');
  };

  const handleConfirmReject = async () => {
    if (!rejectItem) return;
    if (rejectItem.type === 'USER') {
      await StorageService.rejectUser(rejectItem.id, rejectReason);
    } else {
      await StorageService.rejectBooking(rejectItem.id, rejectReason);
    }
    setRejectItem(null);
    setRejectReason('');
  };

  // 4. Booking Approval Handlers
  const handleApproveBooking = (bookingId: string) => {
    void StorageService.approveBooking(bookingId, currentUser.name);
  };

  const handleSetInUse = (bookingId: string) => {
    void StorageService.setBookingInUse(bookingId);
  };

  const handleCompleteBooking = (bookingId: string) => {
    void StorageService.completeBooking(bookingId);
  };

  const handleConfirmDeleteBooking = async () => {
    if (!bookingToDelete) return;
    await StorageService.deleteBooking(bookingToDelete.id);
    setBookingToDelete(null);
  };

  const handleConfirmBulkDeleteBookings = async () => {
    if (filteredSortedBookings.length === 0) return;
    await StorageService.deleteBookings(filteredSortedBookings.map((b) => b.id));
    setIsBulkDeleteBookingsOpen(false);
  };

  // Filtered, Sorted, and Day+Date Categorized Bookings
  const roomByIdMap = new Map(rooms.map((r) => [r.id, r]));
  const categoryByIdMap = new Map(categories.map((c) => [c.id, c]));

  const filteredSortedBookings = bookings
    .filter((b) => (bookingFilterStatus === 'ALL' ? true : b.status === bookingFilterStatus))
    .filter((b) => (bookingFilterDay === 'ALL' ? true : getIndonesianDayName(b.date) === bookingFilterDay))
    .filter((b) => (!bookingFilterDate ? true : b.date === bookingFilterDate))
    .filter((b) => {
      if (bookingFilterCategory === 'ALL') return true;
      const matchedRoom = roomByIdMap.get(b.roomId);
      return matchedRoom?.category === bookingFilterCategory;
    })
    .slice()
    .sort((a, b) => {
      const dateCmp = bookingSortOrder === 'date_desc'
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.startTime.localeCompare(b.startTime);
    });

  const groupedBookingsByDate = filteredSortedBookings.reduce<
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

  const hasActiveBookingFilters =
    bookingFilterStatus !== 'ALL' ||
    bookingFilterDay !== 'ALL' ||
    bookingFilterCategory !== 'ALL' ||
    Boolean(bookingFilterDate);

  const handleResetBookingFilters = () => {
    setBookingFilterStatus('ALL');
    setBookingFilterDay('ALL');
    setBookingFilterCategory('ALL');
    setBookingFilterDate('');
  };

  // 5. Multi-Category Excel Export Handlers
  const handleOpenExportModal = () => {
    setExportSelectedCategories(categories.map((c) => c.id));
    setExportSelectedStatuses(ALL_BOOKING_STATUSES);
    setExportIncludeSheets({ bookings: true, rooms: true, users: true });
    setIsExportModalOpen(true);
  };

  const toggleExportCategory = (catId: string) => {
    setExportSelectedCategories((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const toggleExportStatus = (status: BookingStatus) => {
    setExportSelectedStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
    );
  };

  const handleConfirmExportExcel = () => {
    exportBookingsToExcel(bookings, rooms, users, {
      categories,
      selectedRoomCategories: exportSelectedCategories,
      selectedStatuses: exportSelectedStatuses,
      includeSheets: exportIncludeSheets,
    });
    setIsExportModalOpen(false);
  };

  const [hasLegacyLocalData, setHasLegacyLocalData] = useState(() => StorageService.hasLegacyLocalData());
  const [isImportingLocal, setIsImportingLocal] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const handleImportLegacyData = async () => {
    setIsImportingLocal(true);
    setImportFeedback(null);
    const res = await StorageService.importLegacyLocalData();
    setIsImportingLocal(false);
    if (res.success) {
      setHasLegacyLocalData(false);
      setImportFeedback(res.message);
    } else {
      setImportFeedback(res.message);
    }
  };

  return (
    <div className="space-y-6">
      {hasLegacyLocalData && (
        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-950">
          <div className="flex items-start gap-2.5">
            <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold block">Data Lokal Browser Terdeteksi</strong>
              <span>
                Anda memiliki data ruangan/riwayat sebelumnya di browser ini. Impor ke database NeonDB agar tersimpan secara permanen di server.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                StorageService.clearLegacyLocalData();
                setHasLegacyLocalData(false);
              }}
              className="px-3 py-1.5 rounded-xl border border-blue-200 hover:bg-blue-100 text-blue-800 font-semibold transition cursor-pointer"
            >
              Abaikan
            </button>
            <button
              type="button"
              disabled={isImportingLocal}
              onClick={handleImportLegacyData}
              className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold transition cursor-pointer"
            >
              {isImportingLocal ? 'Mengimpor...' : 'Impor ke NeonDB'}
            </button>
          </div>
        </div>
      )}

      {importFeedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
          <span>{importFeedback}</span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Top Banner for Wakasek Sarpras */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-700/60 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold border border-blue-400/30">
                WAKIL KEPALA SEKOLAH BIDANG SARANA & PRASARANA
              </span>
              <span className="text-xs text-slate-400 font-mono">SMKN 46 JAKARTA</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Pusat Komando Sarpras & Penggunaan Ruangan
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Otorisasi pendaftaran akun pengurus kelas/ekskul, kontrol persetujuan peminjaman ruangan, inspeksi analitik pemakaian, dan ekspor laporan resmi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleOpenExportModal}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md transition flex items-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Laporan Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-black/40 p-1.5 rounded-2xl mt-6 border border-slate-700/50 overflow-x-auto text-xs">
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition whitespace-nowrap ${
              activeTab === 'analytics' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Dashboard Analitik</span>
          </button>

          <button
            onClick={() => setActiveTab('users_acc')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition whitespace-nowrap relative ${
              activeTab === 'users_acc' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Otorisasi Akun (ACC)</span>
            {pendingUsers.length > 0 && (
              <span className="px-1.5 py-0.2 bg-amber-400 text-slate-950 font-bold rounded-full text-[10px] animate-bounce">
                {pendingUsers.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('bookings')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition whitespace-nowrap ${
              activeTab === 'bookings' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Persetujuan Peminjaman</span>
            {pendingBookings.length > 0 && (
              <span className="px-1.5 py-0.2 bg-rose-500 text-white font-bold rounded-full text-[10px]">
                {pendingBookings.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('rooms_crud')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition whitespace-nowrap ${
              activeTab === 'rooms_crud' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:text-white'
            }`}
          >
            <DoorOpen className="w-4 h-4" />
            <span>Master Data Ruangan</span>
            <span className="text-slate-400 font-mono text-[10px]">({rooms.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: DASHBOARD ANALITIK KOMPREHENSIF */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Key Metric Indicators */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold uppercase tracking-wider">Tingkat Utilisasi</span>
                <TrendingUp className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 mt-2">{roomUtilizationPct}%</div>
              <div className="text-xs text-slate-500 mt-1">
                {inUseRooms + bookedRooms} dari {totalRooms} ruangan terisi hari ini
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold uppercase tracking-wider">Pendaftar Butuh ACC</span>
                <Users className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-3xl font-extrabold text-amber-600 mt-2">{pendingUsers.length}</div>
              <div className="text-xs text-slate-500 mt-1">
                Ketua kelas & ekskul baru mendaftar
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold uppercase tracking-wider">Booking Menunggu ACC</span>
                <Clock className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-3xl font-extrabold text-rose-600 mt-2">{pendingBookings.length}</div>
              <div className="text-xs text-slate-500 mt-1">
                Permohonan siap ditindaklanjuti
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Fasilitas</span>
                <Building className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900 mt-2">{totalRooms}</div>
              <div className="text-xs text-slate-500 mt-1">
                {availableRooms} ruangan siap dipinjam
              </div>
            </div>
          </div>

          {/* Graphical Analytics Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Top 5 Most Borrowed Rooms */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Ruangan Paling Sering Dipinjam</h3>
                  <p className="text-xs text-slate-500">Statistik frekuensi reservasi oleh kelas & ekskul</p>
                </div>
                <span className="text-xs px-2.5 py-1 bg-blue-50 text-blue-700 font-semibold rounded-lg">Top 5</span>
              </div>

              <div className="space-y-3 pt-2">
                {sortedTopRooms.length === 0 ? (
                  <div className="text-xs text-slate-400 py-6 text-center">Belum ada data peminjaman tercatat.</div>
                ) : (
                  sortedTopRooms.map(([name, count], index) => {
                    const maxCount = Math.max(...sortedTopRooms.map((s) => s[1]));
                    const percentage = Math.round((count / (maxCount || 1)) * 100);

                    return (
                      <div key={index} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-slate-800 truncate">{name}</span>
                          <span className="text-blue-700 font-bold">{count} kali dipinjam</span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full transition-all duration-500"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Room Distribution by Category */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Distribusi Kategori Fasilitas Ruang</h3>
                  <p className="text-xs text-slate-500">Komposisi lab kejuruan, ruang teori, dan sarana umum</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('rooms_crud')}
                  className="text-xs px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold rounded-lg border border-blue-200 transition cursor-pointer shrink-0"
                >
                  Atur Kategori →
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                {categories.map((cat, idx) => {
                  const palette = [
                    { box: 'bg-blue-50/70 border-blue-100', title: 'text-blue-800', val: 'text-blue-900', sub: 'text-blue-600' },
                    { box: 'bg-emerald-50/70 border-emerald-100', title: 'text-emerald-800', val: 'text-emerald-900', sub: 'text-emerald-600' },
                    { box: 'bg-purple-50/70 border-purple-100', title: 'text-purple-800', val: 'text-purple-900', sub: 'text-purple-600' },
                    { box: 'bg-amber-50/70 border-amber-100', title: 'text-amber-800', val: 'text-amber-900', sub: 'text-amber-600' },
                    { box: 'bg-indigo-50/70 border-indigo-100', title: 'text-indigo-800', val: 'text-indigo-900', sub: 'text-indigo-600' },
                    { box: 'bg-rose-50/70 border-rose-100', title: 'text-rose-800', val: 'text-rose-900', sub: 'text-rose-600' },
                  ][idx % 6];

                  return (
                    <div key={cat.id} className={`p-3.5 border rounded-2xl ${palette.box}`}>
                      <div className={`text-xs font-medium truncate ${palette.title}`}>
                        {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                      </div>
                      <div className={`text-2xl font-extrabold mt-1 ${palette.val}`}>
                        {categoryCounts[cat.id] || 0}
                      </div>
                      <div className={`text-[11px] mt-0.5 truncate ${palette.sub}`}>
                        {cat.description || 'Kategori ruangan sekolah'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Jadwal Penggunaan Ruangan Sekolah */}
          <SchoolScheduleInfo />
        </div>
      )}

      {/* TAB 2: VERIFIKASI & ACC AKUN PENDAFTARAN */}
      {activeTab === 'users_acc' && (
        <div className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold text-sm block">SOP Otorisasi Akun Sarpras SMKN 46 Jakarta:</strong>
              Untuk mencegah peminjaman fiktif dan menjamin pertanggungjawaban fasilitas kelas/laboratorium, setiap akun ketua kelas atau pengurus ekskul harus disetujui (ACC) terlebih dahulu oleh Wakasek Sarpras sebelum diizinkan meminjam ruangan.
            </div>
          </div>

          {/* Pending Users Requiring ACC */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Permohonan Akun Menunggu ACC ({pendingUsers.length})</h3>
                <p className="text-xs text-slate-500">Tinjau keabsahan identitas pengurus sebelum memberikan hak akses pinjam ruang</p>
              </div>
            </div>

            <div className="p-5 divide-y divide-slate-100">
              {pendingUsers.length === 0 ? (
                <div className="py-12 text-center text-slate-400 space-y-2">
                  <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
                  <div className="font-semibold text-slate-700 text-sm">Semua pendaftaran akun telah diproses</div>
                  <p className="text-xs text-slate-400">Tidak ada pengajuan akun yang tertunda saat ini.</p>
                </div>
              ) : (
                pendingUsers.map((user) => (
                  <div key={user.id} className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{user.name}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                          Menunggu ACC
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span>Organisasi / Jabatan: <strong className="text-blue-700">{user.organization}</strong></span>
                        <span>•</span>
                        <span>NISN / NIP: <strong className="font-mono">{user.identityNumber}</strong></span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <a href={`https://wa.me/${user.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer" className="hover:underline">
                            {user.phone}
                          </a>
                        </span>
                        <span>•</span>
                        <span>Email: {user.email}</span>
                      </div>

                      <div className="text-[11px] text-slate-400">
                        Terdaftar pada: {new Date(user.createdAt).toLocaleString('id-ID')}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenReject('USER', user.id, user.name)}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Tolak</span>
                      </button>

                      <button
                        onClick={() => handleApproveUser(user.id)}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow transition flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Setujui (ACC Akun)</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* List of Approved Users with CRUD */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Daftar Akun Terverifikasi (Telah di-ACC)</h3>
                <p className="text-xs text-slate-500">Kelola, tambah, edit, atau hapus data akun pengurus yang berhak mengajukan peminjaman ruangan</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value as 'ALL' | 'USER' | 'ADMIN')}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">Semua Role</option>
                  <option value="USER">User (Pengurus)</option>
                  <option value="ADMIN">Admin (Sarpras)</option>
                </select>

                <div className="relative min-w-[200px] flex-1 sm:flex-none">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Cari nama, NISN, atau kelas..."
                    value={userSearchTerm}
                    onChange={(e) => setUserSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleOpenAddUser}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shadow-xs cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Tambah Akun</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Nama Lengkap</th>
                    <th className="py-3 px-4">NISN / NIP</th>
                    <th className="py-3 px-4">Organisasi / Kelas</th>
                    <th className="py-3 px-4">Kontak WhatsApp</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status ACC</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users
                    .filter((u) => u.status === 'DISETUJUI')
                    .filter((u) => userRoleFilter === 'ALL' || u.role === userRoleFilter)
                    .filter((u) => 
                      u.name.toLowerCase().includes(userSearchTerm.toLowerCase()) || 
                      u.identityNumber.includes(userSearchTerm) ||
                      u.organization.toLowerCase().includes(userSearchTerm.toLowerCase())
                    )
                    .map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/50 transition">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{u.name}</div>
                          {u.email && <div className="text-[10px] text-slate-400 font-mono">{u.email}</div>}
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-slate-700">{u.identityNumber}</td>
                        <td className="py-3 px-4 text-slate-700">{u.organization}</td>
                        <td className="py-3 px-4 text-slate-600 font-mono">{u.phone}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                            u.role === 'ADMIN' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full text-[11px]">
                            <CheckCircle2 className="w-3 h-3" />
                            Aktif & Ter-ACC
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditUser(u)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                              title="Edit Data Akun Pengurus"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setUserToDelete(u)}
                              disabled={currentUser.id === u.id}
                              className={`p-1.5 rounded-lg transition ${
                                currentUser.id === u.id
                                  ? 'text-slate-300 cursor-not-allowed opacity-40'
                                  : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer'
                              }`}
                              title={currentUser.id === u.id ? 'Tidak dapat menghapus akun Anda sendiri yang sedang aktif' : 'Hapus Akun Pengurus'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {users
                    .filter((u) => u.status === 'DISETUJUI')
                    .filter((u) => userRoleFilter === 'ALL' || u.role === userRoleFilter)
                    .filter((u) => 
                      u.name.toLowerCase().includes(userSearchTerm.toLowerCase()) || 
                      u.identityNumber.includes(userSearchTerm) ||
                      u.organization.toLowerCase().includes(userSearchTerm.toLowerCase())
                    ).length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-400 text-xs">
                        Tidak ada akun pengurus yang sesuai dengan pencarian atau filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MANAJEMEN PERSETUJUAN PEMINJAMAN RUANGAN */}
      {activeTab === 'bookings' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Header & Actions */}
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-base">Daftar Reservasi & Penggunaan Ruangan</h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">
                    {filteredSortedBookings.length} / {bookings.length} Riwayat
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dikelompokkan berdasarkan hari &amp; tanggal agar tertata rapi, mudah disortir, dan dapat dikelola
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {filteredSortedBookings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsBulkDeleteBookingsOpen(true)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {hasActiveBookingFilters
                        ? `Hapus Terfilter (${filteredSortedBookings.length})`
                        : `Hapus Semua Riwayat (${filteredSortedBookings.length})`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Filter & Sort Controls */}
            <div className="px-5 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={bookingSortOrder}
                  onChange={(e) => setBookingSortOrder(e.target.value as 'date_desc' | 'date_asc')}
                  className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer"
                  aria-label="Urutkan riwayat"
                >
                  <option value="date_desc">Terbaru → Terlama</option>
                  <option value="date_asc">Terlama → Terbaru</option>
                </select>
              </div>

              <select
                value={bookingFilterDay}
                onChange={(e) => setBookingFilterDay(e.target.value)}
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

              <select
                value={bookingFilterStatus}
                onChange={(e) => setBookingFilterStatus(e.target.value)}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                aria-label="Filter berdasarkan status"
              >
                <option value="ALL">Semua Status</option>
                <option value="MENUNGGU">Menunggu Persetujuan ({pendingBookings.length})</option>
                <option value="DISETUJUI">Disetujui</option>
                <option value="SEDANG_BERJALAN">Sedang Digunakan</option>
                <option value="SELESAI">Selesai / Dikembalikan</option>
                <option value="DITOLAK">Ditolak</option>
              </select>

              <select
                value={bookingFilterCategory}
                onChange={(e) => setBookingFilterCategory(e.target.value)}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                aria-label="Filter berdasarkan kategori ruangan"
              >
                <option value="ALL">Semua Kategori Ruang</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={bookingFilterDate}
                onChange={(e) => setBookingFilterDate(e.target.value)}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                title="Filter tanggal spesifik"
              />

              {hasActiveBookingFilters && (
                <button
                  type="button"
                  onClick={handleResetBookingFilters}
                  className="px-2.5 py-1.5 rounded-xl text-blue-600 hover:bg-blue-50 font-semibold transition cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
            </div>

            {/* Grouped List by Day & Date */}
            {groupedBookingsByDate.length === 0 ? (
              <div className="py-14 px-5 text-center text-slate-400 space-y-2">
                <Calendar className="w-10 h-10 mx-auto opacity-30" />
                <div className="font-semibold text-slate-700 text-sm">
                  {bookings.length === 0 ? 'Belum ada riwayat peminjaman ruangan' : 'Tidak ada riwayat sesuai filter'}
                </div>
                <p className="text-xs text-slate-500">
                  {bookings.length === 0
                    ? 'Seluruh permohonan peminjaman ruangan yang masuk akan muncul di sini.'
                    : 'Coba ubah filter hari, status, kategori, atau tanggal.'}
                </p>
              </div>
            ) : (
              <div>
                {groupedBookingsByDate.map((group) => (
                  <div key={group.date}>
                    {/* Day & Date Category Header */}
                    <div className="px-5 py-2.5 bg-slate-100/80 border-y border-slate-200/80 flex items-center justify-between gap-2">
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

                    {/* Items for this date */}
                    <div className="p-5 divide-y divide-slate-100">
                      {group.items.map((b) => {
                        const matchedRoom = roomByIdMap.get(b.roomId);
                        const matchedCat = matchedRoom ? categoryByIdMap.get(matchedRoom.category) : undefined;

                        return (
                          <div key={b.id} className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div className="space-y-1.5 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-bold bg-blue-50 text-blue-800 px-2 py-0.5 rounded border border-blue-200">
                                  {b.bookingCode}
                                </span>
                                <span className="font-bold text-slate-900 text-sm">{b.roomName}</span>

                                {matchedCat && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                    {matchedCat.icon ? `${matchedCat.icon} ` : ''}{matchedCat.name}
                                  </span>
                                )}

                                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                  b.status === 'DISETUJUI' ? 'bg-emerald-100 text-emerald-800' :
                                  b.status === 'SEDANG_BERJALAN' ? 'bg-rose-100 text-rose-800 animate-pulse' :
                                  b.status === 'MENUNGGU' ? 'bg-amber-100 text-amber-800' :
                                  b.status === 'SELESAI' ? 'bg-slate-100 text-slate-700' :
                                  'bg-rose-50 text-rose-700'
                                }`}>
                                  {b.status}
                                </span>
                              </div>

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
                                <span>Peminjam: <strong>{b.userName}</strong> ({b.userOrganization})</span>
                                <span>•</span>
                                <span>HP: {b.userPhone}</span>
                              </div>

                              <p className="text-xs text-slate-700">
                                Keperluan: <strong className="text-slate-900">{b.purpose}</strong> (Guru Pendamping: {b.supervisorName})
                              </p>

                              {b.additionalItems && b.additionalItems.length > 0 && (
                                <div className="text-[11px] text-blue-800 bg-blue-50 px-2 py-0.5 rounded inline-block">
                                  Perlengkapan Tambahan: {b.additionalItems.join(', ')}
                                </div>
                              )}
                            </div>

                            {/* Admin Workflow Action Buttons + Delete */}
                            <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
                              {b.status === 'MENUNGGU' && (
                                <>
                                  <button
                                    onClick={() => handleOpenReject('BOOKING', b.id, b.roomName)}
                                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
                                  >
                                    Tolak
                                  </button>
                                  <button
                                    onClick={() => handleApproveBooking(b.id)}
                                    className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow transition cursor-pointer"
                                  >
                                    Setujui (ACC Ruangan)
                                  </button>
                                </>
                              )}

                              {b.status === 'DISETUJUI' && (
                                <button
                                  onClick={() => handleSetInUse(b.id)}
                                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition cursor-pointer flex items-center gap-1"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>Tandai Mulai Pakai</span>
                                </button>
                              )}

                              {b.status === 'SEDANG_BERJALAN' && (
                                <button
                                  onClick={() => handleCompleteBooking(b.id)}
                                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-slate-800 hover:bg-black transition cursor-pointer flex items-center gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Selesai / Dikembalikan</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => setBookingToDelete(b)}
                                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition cursor-pointer flex items-center gap-1"
                                title="Hapus riwayat peminjaman ini"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MASTER DATA RUANGAN (CRUD: INPUT, EDIT, HAPUS) */}
      {activeTab === 'rooms_crud' && (
        <div className="space-y-6">
          {/* Manajemen Kategori Ruangan (Dropdown Filter & Master Kategori) */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 shrink-0">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Kelola Kategori Ruangan (Dropdown Filter)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tambah, ubah nama/ikon, atau hapus kategori ruangan yang muncul di dropdown Landing Page &amp; form inventaris
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenAddCategory}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition flex items-center gap-2 shrink-0 cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Kategori</span>
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {categories.map((cat) => {
                const count = categoryCounts[cat.id] || 0;
                return (
                  <div
                    key={cat.id}
                    className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 hover:bg-white hover:border-blue-200 transition flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-lg shrink-0">{cat.icon || '🏷️'}</span>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-xs truncate" title={cat.name}>
                            {cat.name}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">
                            {cat.description || 'Tanpa keterangan'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                      <span className="text-[11px] font-semibold text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                        {count} Ruangan
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditCategory(cat)}
                          className="p-1.5 hover:bg-blue-50 rounded-lg text-slate-500 hover:text-blue-600 transition cursor-pointer"
                          title="Edit Kategori"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDeleteCategory(cat)}
                          className="p-1.5 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 transition cursor-pointer"
                          title="Hapus Kategori"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Manajemen Inventaris Ruangan Kelas & Sarpras</h3>
                <p className="text-xs text-slate-500">Kelola daftar ruangan, kapasitas, fasilitas, penanggung jawab, dan status</p>
              </div>

              <button
                onClick={handleOpenAddRoom}
                className="px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow transition flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Ruangan Baru</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Foto & Ruangan</th>
                    <th className="py-3 px-4">Kode Ruang</th>
                    <th className="py-3 px-4">Gedung / Lantai</th>
                    <th className="py-3 px-4">Kapasitas</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Penanggung Jawab (PIC)</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rooms.map((room) => {
                    const matchedCat = categories.find((c) => c.id === room.category);
                    return (
                    <tr key={room.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={room.imageUrl}
                            alt={room.name}
                            className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                          />
                          <div>
                            <div className="font-bold text-slate-900">{room.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {matchedCat ? `${matchedCat.icon ? matchedCat.icon + ' ' : ''}${matchedCat.name}` : room.category.replace(/_/g, ' ')}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-700">{room.code}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {room.building} (Lt. {room.floor})
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{room.capacity} Siswa</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          room.status === 'TERSEDIA' ? 'bg-emerald-100 text-emerald-800' :
                          room.status === 'DIGUNAKAN' ? 'bg-rose-100 text-rose-800' :
                          room.status === 'DIBOOKING' ? 'bg-amber-100 text-amber-800' :
                          'bg-slate-200 text-slate-700'
                        }`}>
                          {room.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <div>{room.picName}</div>
                        <div className="text-[10px] text-slate-400">{room.picPhone}</div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenEditRoom(room)}
                            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 hover:text-blue-600 transition"
                            title="Edit Ruangan"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteRoom(room.id, room.name, room.code)}
                            className="p-1.5 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 transition cursor-pointer"
                            title="Hapus Ruangan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: INPUT / EDIT RUANGAN (CRUD) */}
      {isRoomModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editingRoom ? 'Edit Data Ruangan Sarpras' : 'Input Ruangan Baru'}
              </h3>
              <button
                onClick={() => setIsRoomModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRoom} className="p-6 space-y-3.5 max-h-[75vh] overflow-y-auto text-xs">
              {roomFormError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl font-medium">
                  {roomFormError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Ruangan *</label>
                  <input
                    type="text"
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Contoh: Lab RPL 3 (Cyber Security)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Ruang *</label>
                  <input
                    type="text"
                    required
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value)}
                    placeholder="LAB-RPL-03"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori *</label>
                  <select
                    value={roomCategory}
                    onChange={(e) => setRoomCategory(e.target.value)}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lantai *</label>
                  <select
                    value={roomFloor}
                    onChange={(e) => setRoomFloor(Number(e.target.value))}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  >
                    <option value={1}>Lantai 1</option>
                    <option value={2}>Lantai 2</option>
                    <option value={3}>Lantai 3</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kapasitas (Orang) *</label>
                  <input
                    type="number"
                    min={5}
                    max={500}
                    required
                    value={roomCapacity}
                    onChange={(e) => setRoomCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Gedung / Lokasi *</label>
                <input
                  type="text"
                  required
                  value={roomBuilding}
                  onChange={(e) => setRoomBuilding(e.target.value)}
                  placeholder="Gedung Praktik Kejuruan / Gedung A / Sasana Krida"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Daftar Fasilitas (Pisahkan koma) *</label>
                <input
                  type="text"
                  required
                  value={roomFacilitiesStr}
                  onChange={(e) => setRoomFacilitiesStr(e.target.value)}
                  placeholder="36 Unit PC Core i7, AC 2 PK, Projector Full HD, WiFi 6"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Penanggung Jawab (PIC) *</label>
                  <input
                    type="text"
                    required
                    value={roomPicName}
                    onChange={(e) => setRoomPicName(e.target.value)}
                    placeholder="Nama Guru / Laboran"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">No. Kontak PIC *</label>
                  <input
                    type="text"
                    required
                    value={roomPicPhone}
                    onChange={(e) => setRoomPicPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">URL Foto Ruangan</label>
                <input
                  type="url"
                  value={roomImageUrl}
                  onChange={(e) => setRoomImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deskripsi Ruangan</label>
                <textarea
                  rows={2}
                  value={roomDescription}
                  onChange={(e) => setRoomDescription(e.target.value)}
                  placeholder="Peruntukan ruangan..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRoomModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow"
                >
                  {editingRoom ? 'Simpan Perubahan' : 'Tambah Ruangan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REJECTION REASON MODAL */}
      {rejectItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="bg-rose-900 text-white p-5">
              <h3 className="font-bold text-base">Alasan Penolakan</h3>
              <p className="text-xs text-rose-200 mt-0.5">
                {rejectItem.type === 'USER' ? `Tolak pendaftaran akun: ${rejectItem.name}` : `Tolak peminjaman ruangan: ${rejectItem.name}`}
              </p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Masukkan Alasan Resmi Sarpras:
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Berikan alasan yang jelas kepada pemohon..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setRejectItem(null)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  onClick={handleConfirmReject}
                  className="px-5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-semibold shadow"
                >
                  Konfirmasi Tolak
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS RUANGAN */}
      {roomToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner">
                <Trash2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Hapus Ruangan dari Sistem?</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Apakah Anda yakin ingin menghapus ruangan <strong className="text-slate-900 font-bold">{roomToDelete.name}</strong> <span className="font-mono text-slate-500 font-semibold">({roomToDelete.code})</span> dari inventaris Sarpras?
                </p>
                <p className="text-[11px] text-rose-600 font-medium mt-1">
                  Data ruangan ini akan dihapus secara permanen dari sistem.
                </p>
              </div>

              <div className="flex items-center justify-center gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setRoomToDelete(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteRoom}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Ya, Hapus Ruangan</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL INPUT & EDIT AKUN PENGURUS */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  {editingUser ? <Edit className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {editingUser ? 'Edit Data Akun Pengurus' : 'Tambah Akun Pengurus Baru'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {editingUser ? 'Perbarui informasi identitas & wewenang akun' : 'Daftarkan akun ketua kelas atau ekskul dengan hak akses Sarpras'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUserModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4">
              {userFormError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{userFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Muhammad Farhan"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">NISN / NIP *</label>
                  <input
                    type="text"
                    required
                    placeholder="10 digit NISN atau NIP"
                    value={userIdentityNumber}
                    onChange={(e) => setUserIdentityNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Organisasi / Jabatan Kelas *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Ketua Kelas XII RPL 1 / Ketua Ekskul Rohis"
                  value={userOrganization}
                  onChange={(e) => setUserOrganization(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Nomor Kontak WhatsApp *</label>
                  <input
                    type="text"
                    required
                    placeholder="0812-xxxx-xxxx"
                    value={userPhone}
                    onChange={(e) => setUserPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Email Akun</label>
                  <input
                    type="email"
                    placeholder="user@smkn46jkt.sch.id"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  {editingUser ? 'Ubah Kata Sandi (Opsional)' : 'Kata Sandi Akun (Opsional)'}
                </label>
                <div className="relative">
                  <input
                    type={showUserPassword ? 'text' : 'password'}
                    placeholder={
                      editingUser
                        ? 'Kosongkan jika tidak ingin mengubah kata sandi (min. 6 karakter)'
                        : 'Minimal 6 karakter'
                    }
                    value={userPassword}
                    onChange={(e) => setUserPassword(e.target.value)}
                    className="w-full pl-3 pr-10 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowUserPassword((prev) => !prev)}
                    aria-label={showUserPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  >
                    {showUserPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Role Pengguna</label>
                  <select
                    value={userRole}
                    onChange={(e) => setUserRole(e.target.value as 'USER' | 'ADMIN')}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="USER">USER (Pengurus Kelas / Ekskul)</option>
                    <option value="ADMIN">ADMIN (Tim Sarana & Prasarana)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Status Otorisasi (ACC)</label>
                  <select
                    value={userStatus}
                    onChange={(e) => setUserStatus(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="DISETUJUI">DISETUJUI (Aktif Langsung)</option>
                    <option value="MENUNGGU_ACC">MENUNGGU ACC</option>
                    <option value="DITOLAK">DITOLAK</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow transition cursor-pointer"
                >
                  {editingUser ? 'Simpan Perubahan' : 'Tambahkan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS AKUN PENGURUS */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner">
                <Trash2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Hapus Akun Pengguna?</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Apakah Anda yakin ingin menghapus akun <strong className="text-slate-900 font-bold">{userToDelete.name}</strong> <span className="font-semibold text-slate-500">({userToDelete.organization})</span> dengan NISN/NIP <span className="font-mono text-slate-700 font-semibold">{userToDelete.identityNumber}</span>?
                </p>
                <p className="text-[11px] text-rose-600 font-medium mt-1">
                  Pengguna ini tidak akan dapat login atau mengajukan peminjaman ruangan lagi.
                </p>
              </div>

              <div className="flex items-center justify-center gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setUserToDelete(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteUser}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Ya, Hapus Akun</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PERINGATAN HAPUS SATU RIWAYAT PEMINJAMAN */}
      {bookingToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Peringatan: Hapus Riwayat Ini?</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Anda akan menghapus riwayat peminjaman <strong className="font-mono text-slate-900">{bookingToDelete.bookingCode}</strong> untuk ruangan <strong className="text-slate-900">{bookingToDelete.roomName}</strong> ({formatIndonesianDayDate(bookingToDelete.date)}) oleh <strong className="text-slate-900">{bookingToDelete.userName}</strong>.
                </p>
                <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-left text-[11px] text-amber-900 leading-relaxed">
                  <strong>Peringatan:</strong> Data yang dihapus tidak dapat dipulihkan kembali. Pastikan Anda sudah mengekspor laporan Excel jika masih membutuhkan arsip ini.
                </div>
              </div>

              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingToDelete(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                >
                  Batal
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

      {/* MODAL PERINGATAN HAPUS BANYAK RIWAYAT PEMINJAMAN */}
      {isBulkDeleteBookingsOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Peringatan Keras: Hapus {filteredSortedBookings.length} Riwayat?
                </h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  {hasActiveBookingFilters
                    ? `Seluruh ${filteredSortedBookings.length} data riwayat peminjaman yang sesuai filter aktif akan dihapus secara permanen dari sistem.`
                    : `Seluruh ${filteredSortedBookings.length} data riwayat reservasi & penggunaan ruangan akan dikosongkan secara permanen.`}
                </p>
                <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-left text-[11px] text-rose-800 leading-relaxed">
                  <strong>Peringatan:</strong> Tindakan ini tidak bisa dibatalkan. Disarankan untuk melakukan <strong>Export Laporan Excel (.xlsx)</strong> terlebih dahulu sebelum menghapus data real sekolah.
                </div>
              </div>

              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBulkDeleteBookingsOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBulkDeleteBookings}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Ya, Hapus ({filteredSortedBookings.length}) Data</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PENGATURAN EXPORT EXCEL MULTI-KATEGORI */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base">Pengaturan Export Laporan Excel (.xlsx)</h3>
                  <p className="text-[11px] text-slate-400">
                    Pilih satu atau lebih kategori ruangan, status, dan data yang ingin diexport
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
              {/* 1. Multi-select Room Categories */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 text-xs sm:text-sm">
                    1. Kategori Ruangan (Bisa pilih lebih dari 1)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setExportSelectedCategories(
                        exportSelectedCategories.length === categories.length
                          ? []
                          : categories.map((c) => c.id)
                      )
                    }
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                  >
                    {exportSelectedCategories.length === categories.length ? 'Kosongkan' : 'Pilih Semua'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {categories.map((cat) => {
                    const isChecked = exportSelectedCategories.includes(cat.id);
                    const roomCount = categoryCounts[cat.id] || 0;
                    return (
                      <label
                        key={cat.id}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                          isChecked
                            ? 'bg-emerald-50/70 border-emerald-300 text-slate-900'
                            : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleExportCategory(cat.id)}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                          <span className="truncate font-semibold">
                            {cat.icon ? `${cat.icon} ` : ''}{cat.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                          {roomCount} Ruang
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 2. Multi-select Booking Statuses */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 text-xs sm:text-sm">
                    2. Status Riwayat Peminjaman
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setExportSelectedStatuses(
                        exportSelectedStatuses.length === ALL_BOOKING_STATUSES.length
                          ? []
                          : ALL_BOOKING_STATUSES
                      )
                    }
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                  >
                    {exportSelectedStatuses.length === ALL_BOOKING_STATUSES.length ? 'Kosongkan' : 'Pilih Semua'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'MENUNGGU' as BookingStatus, label: 'Menunggu ACC' },
                    { id: 'DISETUJUI' as BookingStatus, label: 'Disetujui' },
                    { id: 'SEDANG_BERJALAN' as BookingStatus, label: 'Sedang Digunakan' },
                    { id: 'SELESAI' as BookingStatus, label: 'Selesai' },
                    { id: 'DITOLAK' as BookingStatus, label: 'Ditolak' },
                  ].map((st) => {
                    const isChecked = exportSelectedStatuses.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border cursor-pointer font-semibold transition ${
                          isChecked
                            ? 'bg-blue-50 border-blue-300 text-blue-800'
                            : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleExportStatus(st.id)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <span>{st.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 3. Multi-select Sheets */}
              <div className="space-y-2.5">
                <label className="font-bold text-slate-800 text-xs sm:text-sm block">
                  3. Bagian / Sheet Excel yang Disertakan
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { key: 'bookings' as const, label: 'Laporan Peminjaman' },
                    { key: 'rooms' as const, label: 'Data Master Ruangan' },
                    { key: 'users' as const, label: 'Akun & Otorisasi' },
                  ].map((sheet) => (
                    <label
                      key={sheet.key}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer font-semibold transition ${
                        exportIncludeSheets[sheet.key]
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={exportIncludeSheets[sheet.key]}
                        onChange={() =>
                          setExportIncludeSheets((prev) => ({
                            ...prev,
                            [sheet.key]: !prev[sheet.key],
                          }))
                        }
                        className="rounded border-slate-300 cursor-pointer"
                      />
                      <span>{sheet.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  {exportSelectedCategories.length} kategori ruang dipilih
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsExportModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer transition"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={
                      (!exportIncludeSheets.bookings &&
                        !exportIncludeSheets.rooms &&
                        !exportIncludeSheets.users) ||
                      ((exportIncludeSheets.bookings || exportIncludeSheets.rooms) &&
                        exportSelectedCategories.length === 0)
                    }
                    onClick={handleConfirmExportExcel}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold shadow flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Download Excel (.xlsx)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT KATEGORI RUANGAN */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-600/30 text-blue-300">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base">
                    {editingCategory ? 'Edit Kategori Ruangan' : 'Tambah Kategori Ruangan'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Otomatis tampil di dropdown Landing Page &amp; Form Ruangan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="p-6 space-y-4 text-xs">
              {categoryFormError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{categoryFormError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">Ikon Kategori (Emoji)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={categoryIcon}
                    onChange={(e) => setCategoryIcon(e.target.value)}
                    maxLength={4}
                    className="w-14 text-center text-lg py-1.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex flex-wrap gap-1 flex-1">
                    {['💻', '🏫', '🏛️', '📚', '🔬', '🎨', '⚽', '🎤', '🏢'].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setCategoryIcon(em)}
                        className={`w-8 h-8 rounded-lg border text-sm flex items-center justify-center transition cursor-pointer ${
                          categoryIcon === em
                            ? 'bg-blue-50 border-blue-400 ring-1 ring-blue-400'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">Nama Kategori *</label>
                <input
                  type="text"
                  required
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="Contoh: Lab Praktik & Studio DKV"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">Keterangan Singkat (Opsional)</label>
                <input
                  type="text"
                  value={categoryDescription}
                  onChange={(e) => setCategoryDescription(e.target.value)}
                  placeholder="Contoh: Studio multimedia, fotografi & desain"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow transition cursor-pointer"
                >
                  {editingCategory ? 'Simpan Perubahan' : 'Tambahkan Kategori'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS KATEGORI */}
      {categoryToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner">
                <Trash2 className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Hapus Kategori Ruangan?</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Apakah Anda yakin ingin menghapus kategori <strong className="text-slate-900 font-bold">{categoryToDelete.icon} {categoryToDelete.name}</strong>?
                </p>
                {categoryDeleteError && (
                  <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 text-left flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{categoryDeleteError}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryToDelete(null);
                    setCategoryDeleteError('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                >
                  Tutup
                </button>
                {!categoryDeleteError && (
                  <button
                    type="button"
                    onClick={handleConfirmDeleteCategory}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Ya, Hapus Kategori</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
