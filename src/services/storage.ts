import {
  Room,
  RoomCategoryItem,
  User,
  Booking,
  NotificationItem,
  ThemeType,
  Role,
  UserStatus,
} from '../types';

const LEGACY_KEYS = {
  ROOMS: 'ruki_rooms_v1',
  CATEGORIES: 'ruki_categories_v1',
  USERS: 'ruki_users_v1',
  BOOKINGS: 'ruki_bookings_v1',
  NOTIFICATIONS: 'ruki_notifications_v1',
  CURRENT_USER: 'ruki_current_user_v1',
  THEME: 'ruki_theme_v1',
};

// Event emitter helper for instant reactivity
export const notifyStateChange = (eventName: string, detail?: unknown) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
    window.dispatchEvent(new CustomEvent('ruki_state_updated', { detail }));
  }
};

// In-memory store (session token is kept strictly in memory, never in localStorage)
let authToken: string | null = null;
let currentUserCache: User | null = null;
let roomsCache: Room[] = [];
let categoriesCache: RoomCategoryItem[] = [];
let usersCache: User[] = [];
let bookingsCache: Booking[] = [];
let notificationsCache: NotificationItem[] = [];
let dbConfigMissing = false;
let dbErrorMessage: string | null = null;
let needsAdminSetupCache = false;
let initialized = false;

// Clean up any legacy session item from localStorage on module load
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem(LEGACY_KEYS.CURRENT_USER);
  } catch {
    // ignore storage errors
  }
}

async function apiRequest<T = any>(
  url: string,
  options: { method?: string; body?: unknown } = {}
): Promise<{ ok: boolean; status: number; data?: T; error?: string; needsDatabaseConfig?: boolean; raw?: any }> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  try {
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (json?.needsDatabaseConfig) {
        dbConfigMissing = true;
        dbErrorMessage = json.error || 'DATABASE_URL belum dikonfigurasi.';
      }
      return {
        ok: false,
        status: res.status,
        error: json?.error || `Permintaan gagal (${res.status})`,
        needsDatabaseConfig: Boolean(json?.needsDatabaseConfig),
        raw: json,
      };
    }

    dbConfigMissing = false;
    dbErrorMessage = null;
    return { ok: true, status: res.status, data: json as T, raw: json };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Gagal terhubung ke server. Periksa koneksi jaringan Anda.',
    };
  }
}

export const StorageService = {
  // Theme (UI preference only)
  getTheme(): ThemeType {
    if (typeof window === 'undefined') return 'navy';
    const saved = localStorage.getItem(LEGACY_KEYS.THEME) as ThemeType;
    return saved || 'navy';
  },

  setTheme(theme: ThemeType) {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LEGACY_KEYS.THEME, theme);
    }
    notifyStateChange('ruki_theme_changed');
  },

  isInitialized(): boolean {
    return initialized;
  },

  isDatabaseConfigMissing(): boolean {
    return dbConfigMissing;
  },

  needsAdminSetup(): boolean {
    return needsAdminSetupCache;
  },

  getDatabaseError(): string | null {
    return dbErrorMessage;
  },

  // Bootstrap & sync all data from NeonDB backend
  async syncAll(emitNotifEvent = false): Promise<boolean> {
    const prevTopId = notificationsCache[0]?.id;
    const res = await apiRequest<{
      currentUser: User | null;
      needsAdminSetup?: boolean;
      categories: RoomCategoryItem[];
      rooms: Room[];
      bookings: Booking[];
      users: User[];
      notifications: NotificationItem[];
    }>('/api/bootstrap');

    initialized = true;

    if (!res.ok || !res.data) {
      notifyStateChange('ruki_state_updated');
      return false;
    }

    if (authToken && !res.data.currentUser) {
      // Token expired or invalid on server
      authToken = null;
    }
    needsAdminSetupCache = Boolean(res.data.needsAdminSetup);
    currentUserCache = res.data.currentUser;
    categoriesCache = res.data.categories || [];
    roomsCache = res.data.rooms || [];
    bookingsCache = res.data.bookings || [];
    usersCache = res.data.users || [];
    notificationsCache = res.data.notifications || [];

    notifyStateChange('ruki_rooms_updated');
    notifyStateChange('ruki_categories_updated');
    notifyStateChange('ruki_bookings_updated');
    notifyStateChange('ruki_users_updated');
    notifyStateChange('ruki_auth_changed');

    const hasNew = Boolean(
      emitNotifEvent &&
        notificationsCache.length > 0 &&
        notificationsCache[0].id !== prevTopId &&
        !notificationsCache[0].isRead
    );
    notifyStateChange('ruki_notifications_updated', { isNewNotification: hasNew });
    return true;
  },

  // Cached synchronous getters for reactive UI rendering
  getRooms(): Room[] {
    return roomsCache;
  },

  getCategories(): RoomCategoryItem[] {
    return categoriesCache;
  },

  getUsers(): User[] {
    return usersCache;
  },

  getBookings(): Booking[] {
    return bookingsCache;
  },

  getNotifications(): NotificationItem[] {
    return notificationsCache;
  },

  getCurrentUser(): User | null {
    return currentUserCache;
  },

  setCurrentUser(user: User | null) {
    if (!user) {
      authToken = null;
      currentUserCache = null;
    } else {
      currentUserCache = user;
    }
    notifyStateChange('ruki_auth_changed');
  },

  logout() {
    authToken = null;
    currentUserCache = null;
    usersCache = [];
    void this.syncAll();
  },

  // ==========================================
  // AUTHENTICATION & ACCOUNT CREDENTIALS
  // ==========================================
  async login(
    emailOrId: string,
    password: string
  ): Promise<{
    success: boolean;
    message: string;
    user?: User;
    needsPasswordSetup?: boolean;
    setupEmail?: string;
    setupName?: string;
    setupOrganization?: string;
  }> {
    const res = await apiRequest<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: { emailOrId, password },
    });

    if (!res.ok || !res.data) {
      if (res.raw?.needsPasswordSetup) {
        return {
          success: false,
          message: res.error || 'Akun perlu aktivasi kata sandi pertama kali.',
          needsPasswordSetup: true,
          setupEmail: res.raw.email,
          setupName: res.raw.name,
          setupOrganization: res.raw.organization,
        };
      }
      return { success: false, message: res.error || 'Gagal masuk ke sistem.' };
    }

    authToken = res.data.token;
    currentUserCache = res.data.user;
    await this.syncAll();
    return {
      success: true,
      message: `Selamat datang kembali, ${res.data.user.name}!`,
      user: res.data.user,
    };
  },

  async setupFirstPassword(params: {
    email: string;
    identityNumber: string;
    newPassword: string;
  }): Promise<{ success: boolean; message: string; user?: User; pendingApproval?: boolean }> {
    const res = await apiRequest<{ user?: User; token?: string; pendingApproval?: boolean; message: string }>(
      '/api/auth/setup-password',
      {
        method: 'POST',
        body: params,
      }
    );

    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal mengatur kata sandi.' };
    }

    if (res.data.pendingApproval) {
      return { success: true, pendingApproval: true, message: res.data.message };
    }

    if (res.data.token && res.data.user) {
      authToken = res.data.token;
      currentUserCache = res.data.user;
      await this.syncAll();
    }

    return {
      success: true,
      message: res.data.message,
      user: res.data.user,
    };
  },

  async setupFirstAdmin(params: {
    name: string;
    email: string;
    identityNumber: string;
    organization: string;
    phone: string;
    password: string;
  }): Promise<{ success: boolean; message: string; user?: User }> {
    const res = await apiRequest<{ user: User; token: string; message: string }>(
      '/api/auth/setup-first-admin',
      {
        method: 'POST',
        body: params,
      }
    );

    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal membuat akun Admin Sarpras.' };
    }

    authToken = res.data.token;
    currentUserCache = res.data.user;
    needsAdminSetupCache = false;
    await this.syncAll();
    return {
      success: true,
      message: res.data.message,
      user: res.data.user,
    };
  },

  async registerUser(params: {
    name: string;
    email: string;
    identityNumber: string;
    organization: string;
    phone: string;
    password?: string;
  }): Promise<{ success: boolean; message: string; user?: User }> {
    const res = await apiRequest<{ user: User; message: string }>('/api/auth/register', {
      method: 'POST',
      body: params,
    });

    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Pendaftaran akun gagal.' };
    }

    await this.syncAll(true);
    return { success: true, message: res.data.message, user: res.data.user };
  },

  async resetUserPassword(params: {
    email: string;
    identityNumber: string;
    newPassword: string;
  }): Promise<{ success: boolean; message: string; user?: User }> {
    const res = await apiRequest<{ user: User; message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: params,
    });

    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal memperbarui kata sandi.' };
    }

    await this.syncAll();
    return { success: true, message: res.data.message, user: res.data.user };
  },

  async updateAccountCredentials(
    _userId: string,
    params: { email: string; currentPassword?: string; newPassword?: string }
  ): Promise<{ success: boolean; message: string; user?: User }> {
    const res = await apiRequest<{ user: User; message: string }>('/api/account/credentials', {
      method: 'PUT',
      body: params,
    });

    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal memperbarui akun.' };
    }

    currentUserCache = res.data.user;
    await this.syncAll();
    return { success: true, message: res.data.message, user: res.data.user };
  },

  // ==========================================
  // ROOMS CRUD (ADMIN)
  // ==========================================
  async addRoom(room: Omit<Room, 'id'>): Promise<{ success: boolean; message?: string; room?: Room }> {
    const res = await apiRequest<{ room: Room }>('/api/rooms', {
      method: 'POST',
      body: room,
    });
    if (!res.ok || !res.data) {
      return { success: false, message: res.error };
    }
    await this.syncAll(true);
    return { success: true, room: res.data.room };
  },

  async updateRoom(room: Room): Promise<{ success: boolean; message?: string; room?: Room }> {
    const res = await apiRequest<{ room: Room }>(`/api/rooms/${encodeURIComponent(room.id)}`, {
      method: 'PUT',
      body: room,
    });
    if (!res.ok || !res.data) {
      return { success: false, message: res.error };
    }
    await this.syncAll();
    return { success: true, room: res.data.room };
  },

  async deleteRoom(roomId: string): Promise<boolean> {
    const res = await apiRequest(`/api/rooms/${encodeURIComponent(roomId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await this.syncAll(true);
    }
    return res.ok;
  },

  // ==========================================
  // CATEGORIES CRUD (ADMIN)
  // ==========================================
  async addCategory(params: {
    name: string;
    icon?: string;
    description?: string;
  }): Promise<{ success: boolean; message: string; category?: RoomCategoryItem }> {
    const res = await apiRequest<{ category: RoomCategoryItem; message: string }>('/api/categories', {
      method: 'POST',
      body: params,
    });
    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal menambah kategori.' };
    }
    await this.syncAll(true);
    return { success: true, message: res.data.message, category: res.data.category };
  },

  async updateCategory(
    updated: RoomCategoryItem
  ): Promise<{ success: boolean; message: string; category?: RoomCategoryItem }> {
    const res = await apiRequest<{ category: RoomCategoryItem; message: string }>(
      `/api/categories/${encodeURIComponent(updated.id)}`,
      {
        method: 'PUT',
        body: updated,
      }
    );
    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal memperbarui kategori.' };
    }
    await this.syncAll(true);
    return { success: true, message: res.data.message, category: res.data.category };
  },

  async deleteCategory(categoryId: string): Promise<{ success: boolean; message: string }> {
    const res = await apiRequest<{ success: boolean; message: string }>(
      `/api/categories/${encodeURIComponent(categoryId)}`,
      {
        method: 'DELETE',
      }
    );
    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal menghapus kategori.' };
    }
    await this.syncAll(true);
    return { success: true, message: res.data.message };
  },

  // ==========================================
  // USERS CRUD & ACC (ADMIN)
  // ==========================================
  async addUser(params: {
    name: string;
    email?: string;
    identityNumber: string;
    organization: string;
    phone: string;
    password?: string;
    role?: Role;
    status?: UserStatus;
  }): Promise<{ success: boolean; message: string; user?: User }> {
    const res = await apiRequest<{ user: User; message: string }>('/api/users', {
      method: 'POST',
      body: params,
    });
    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal menambah akun.' };
    }
    await this.syncAll(true);
    return { success: true, message: res.data.message, user: res.data.user };
  },

  async updateUser(
    userId: string,
    updates: Partial<User>
  ): Promise<{ success: boolean; message: string; user?: User }> {
    const res = await apiRequest<{ user: User; message: string }>(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: updates,
    });
    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal memperbarui akun.' };
    }
    await this.syncAll(true);
    return { success: true, message: res.data.message, user: res.data.user };
  },

  async approveUser(userId: string): Promise<boolean> {
    const res = await apiRequest(`/api/users/${encodeURIComponent(userId)}/approve`, { method: 'POST' });
    if (res.ok) await this.syncAll(true);
    return res.ok;
  },

  async rejectUser(userId: string, reason: string): Promise<boolean> {
    const res = await apiRequest(`/api/users/${encodeURIComponent(userId)}/reject`, {
      method: 'POST',
      body: { reason },
    });
    if (res.ok) await this.syncAll(true);
    return res.ok;
  },

  async deleteUser(userId: string): Promise<{ success: boolean; message: string }> {
    const res = await apiRequest<{ success: boolean; message: string }>(
      `/api/users/${encodeURIComponent(userId)}`,
      { method: 'DELETE' }
    );
    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal menghapus akun.' };
    }
    await this.syncAll(true);
    return { success: true, message: res.data.message };
  },

  // ==========================================
  // BOOKINGS & WORKFLOW
  // ==========================================
  checkTimeConflict(
    roomId: string,
    date: string,
    startTime: string,
    endTime: string,
    excludeBookingId?: string
  ): { hasConflict: boolean; conflictingBooking?: Booking } {
    const activeBookings = bookingsCache.filter((b) => {
      if (excludeBookingId && b.id === excludeBookingId) return false;
      if (b.roomId !== roomId) return false;
      if (b.date !== date) return false;
      return ['MENUNGGU', 'DISETUJUI', 'SEDANG_BERJALAN'].includes(b.status);
    });

    const conflict = activeBookings.find((b) => startTime < b.endTime && b.startTime < endTime);
    if (conflict) {
      return { hasConflict: true, conflictingBooking: conflict };
    }
    return { hasConflict: false };
  },

  async createBooking(
    bookingData: Omit<Booking, 'id' | 'bookingCode' | 'createdAt' | 'status'>
  ): Promise<{ success: boolean; message: string; booking?: Booking }> {
    const res = await apiRequest<{ booking: Booking; message: string }>('/api/bookings', {
      method: 'POST',
      body: bookingData,
    });
    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal mengirim permohonan peminjaman.' };
    }
    await this.syncAll(true);
    return { success: true, message: res.data.message, booking: res.data.booking };
  },

  async updateBooking(booking: Booking): Promise<{ success: boolean; message: string }> {
    const res = await apiRequest<{ booking: Booking; message: string }>(
      `/api/bookings/${encodeURIComponent(booking.id)}`,
      {
        method: 'PUT',
        body: booking,
      }
    );
    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal memperbarui peminjaman.' };
    }
    await this.syncAll();
    return { success: true, message: res.data.message };
  },

  async deleteBooking(bookingId: string): Promise<boolean> {
    const res = await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}`, { method: 'DELETE' });
    if (res.ok) await this.syncAll();
    return res.ok;
  },

  async deleteBookings(bookingIds: string[]): Promise<boolean> {
    const res = await apiRequest('/api/bookings/bulk-delete', {
      method: 'POST',
      body: { ids: bookingIds },
    });
    if (res.ok) await this.syncAll();
    return res.ok;
  },

  async approveBooking(bookingId: string, _adminName: string): Promise<boolean> {
    const res = await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/approve`, { method: 'POST' });
    if (res.ok) await this.syncAll(true);
    return res.ok;
  },

  async rejectBooking(bookingId: string, reason: string): Promise<boolean> {
    const res = await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/reject`, {
      method: 'POST',
      body: { reason },
    });
    if (res.ok) await this.syncAll(true);
    return res.ok;
  },

  async setBookingInUse(bookingId: string): Promise<boolean> {
    const res = await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/start`, { method: 'POST' });
    if (res.ok) await this.syncAll(true);
    return res.ok;
  },

  async completeBooking(bookingId: string): Promise<boolean> {
    const res = await apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/complete`, { method: 'POST' });
    if (res.ok) await this.syncAll(true);
    return res.ok;
  },

  // ==========================================
  // NOTIFICATIONS
  // ==========================================
  async markNotificationAsRead(id: string): Promise<void> {
    notificationsCache = notificationsCache.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    notifyStateChange('ruki_notifications_updated', { isNewNotification: false });
    if (authToken) {
      await apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
    }
  },

  async markAllNotificationsRead(): Promise<void> {
    notificationsCache = notificationsCache.map((n) => ({ ...n, isRead: true }));
    notifyStateChange('ruki_notifications_updated', { isNewNotification: false });
    if (authToken) {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
    }
  },

  async deleteNotification(id: string): Promise<void> {
    notificationsCache = notificationsCache.filter((n) => n.id !== id);
    notifyStateChange('ruki_notifications_updated', { isNewNotification: false });
    if (authToken) {
      await apiRequest(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
    }
  },

  async deleteNotifications(ids: string[]): Promise<void> {
    const idSet = new Set(ids);
    notificationsCache = notificationsCache.filter((n) => !idSet.has(n.id));
    notifyStateChange('ruki_notifications_updated', { isNewNotification: false });
    if (authToken) {
      await apiRequest('/api/notifications/bulk-delete', {
        method: 'POST',
        body: { ids },
      });
    }
  },

  // ==========================================
  // LEGACY LOCALSTORAGE MIGRATION HELPER
  // ==========================================
  hasLegacyLocalData(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return Boolean(
        localStorage.getItem(LEGACY_KEYS.ROOMS) ||
          localStorage.getItem(LEGACY_KEYS.CATEGORIES) ||
          localStorage.getItem(LEGACY_KEYS.USERS) ||
          localStorage.getItem(LEGACY_KEYS.BOOKINGS)
      );
    } catch {
      return false;
    }
  },

  async importLegacyLocalData(): Promise<{ success: boolean; message: string }> {
    if (typeof window === 'undefined') {
      return { success: false, message: 'Tidak berjalan di browser.' };
    }
    const readJson = (key: string) => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };

    const payload = {
      categories: readJson(LEGACY_KEYS.CATEGORIES),
      rooms: readJson(LEGACY_KEYS.ROOMS),
      users: readJson(LEGACY_KEYS.USERS),
      bookings: readJson(LEGACY_KEYS.BOOKINGS),
      notifications: readJson(LEGACY_KEYS.NOTIFICATIONS),
    };

    const res = await apiRequest<{ success: boolean; message: string }>('/api/admin/import-local', {
      method: 'POST',
      body: payload,
    });

    if (!res.ok || !res.data) {
      return { success: false, message: res.error || 'Gagal mengimpor data lokal ke NeonDB.' };
    }

    this.clearLegacyLocalData();
    await this.syncAll();
    return { success: true, message: res.data.message };
  },

  clearLegacyLocalData() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(LEGACY_KEYS.ROOMS);
      localStorage.removeItem(LEGACY_KEYS.CATEGORIES);
      localStorage.removeItem(LEGACY_KEYS.USERS);
      localStorage.removeItem(LEGACY_KEYS.BOOKINGS);
      localStorage.removeItem(LEGACY_KEYS.NOTIFICATIONS);
      localStorage.removeItem(LEGACY_KEYS.CURRENT_USER);
    } catch {
      // ignore
    }
  },
};
