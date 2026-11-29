import React, { useState, useEffect } from 'react';
import { X, Lock, Mail, User as UserIcon, Phone, FileBadge, AlertTriangle, ShieldCheck, CheckCircle2, Eye, EyeOff, KeyRound, ArrowLeft } from 'lucide-react';
import { StorageService } from '../services/storage';
import { User, ThemeType } from '../types';

interface UserAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
  theme: ThemeType;
  initialMode?: 'login' | 'register' | 'first_admin';
  needsAdminSetup?: boolean;
}

export const UserAuthModal: React.FC<UserAuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'login',
  needsAdminSetup = false,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'setup' | 'first_admin'>(initialMode);
  
  // Login form state
  const [loginEmailOrId, setLoginEmailOrId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  
  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regIdentity, setRegIdentity] = useState('');
  const [orgType, setOrgType] = useState('Ketua Kelas');
  const [orgDetail, setOrgDetail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotIdentity, setForgotIdentity] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');

  // First-time password setup state
  const [setupEmail, setSetupEmail] = useState('');
  const [setupAccountLabel, setSetupAccountLabel] = useState('');
  const [setupIdentity, setSetupIdentity] = useState('');
  const [setupNewPassword, setSetupNewPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [showSetupNewPass, setShowSetupNewPass] = useState(false);
  const [showSetupConfirmPass, setShowSetupConfirmPass] = useState(false);

  // First-time Admin Sarpras setup state (only available when 0 admins exist in NeonDB)
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminIdentity, setAdminIdentity] = useState('');
  const [adminOrganization, setAdminOrganization] = useState('Wakasek Bidang Sarana & Prasarana');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [showAdminConfirmPass, setShowAdminConfirmPass] = useState(false);

  // Visibility toggles
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showForgotNewPass, setShowForgotNewPass] = useState(false);
  const [showForgotConfirmPass, setShowForgotConfirmPass] = useState(false);

  // Messages & loading
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg('');
      setSuccessMsg('');
      setIsSubmitting(false);
      setShowLoginPassword(false);
      setShowRegPassword(false);
      setShowForgotNewPass(false);
      setShowForgotConfirmPass(false);
      setShowSetupNewPass(false);
      setShowSetupConfirmPass(false);
      setShowAdminPass(false);
      setShowAdminConfirmPass(false);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsSubmitting(true);

    const res = await StorageService.login(loginEmailOrId.trim(), loginPassword);
    setIsSubmitting(false);

    if (res.needsPasswordSetup && res.setupEmail) {
      setSetupEmail(res.setupEmail);
      setSetupAccountLabel(
        res.setupName
          ? `${res.setupName}${res.setupOrganization ? ` (${res.setupOrganization})` : ''}`
          : res.setupEmail
      );
      setSetupIdentity('');
      setSetupNewPassword('');
      setSetupConfirmPassword('');
      setErrorMsg('');
      setMode('setup');
      return;
    }

    if (!res.success || !res.user) {
      setErrorMsg(res.message);
      return;
    }

    const loggedUser = res.user;
    setSuccessMsg(res.message);
    setTimeout(() => {
      onSuccess(loggedUser);
      onClose();
    }, 350);
  };

  const handleSetupPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (setupNewPassword.trim() !== setupConfirmPassword.trim()) {
      setErrorMsg('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setIsSubmitting(true);
    const res = await StorageService.setupFirstPassword({
      email: setupEmail,
      identityNumber: setupIdentity,
      newPassword: setupNewPassword,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message);
      return;
    }

    setSuccessMsg(res.message);
    if (res.pendingApproval) {
      setTimeout(() => {
        setMode('login');
      }, 2000);
      return;
    }

    if (res.user) {
      const activatedUser = res.user;
      setTimeout(() => {
        onSuccess(activatedUser);
        onClose();
      }, 450);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!regName || !regEmail || !regIdentity || !regPhone || !regPassword.trim()) {
      setErrorMsg('Harap lengkapi semua kolom yang wajib diisi.');
      return;
    }

    const organizationLabel = orgDetail.trim() ? `${orgType} (${orgDetail.trim()})` : orgType;

    setIsSubmitting(true);
    const res = await StorageService.registerUser({
      name: regName.trim(),
      email: regEmail.trim(),
      identityNumber: regIdentity.trim(),
      organization: organizationLabel,
      phone: regPhone.trim(),
      password: regPassword,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message);
      return;
    }

    setSuccessMsg(res.message);
    setTimeout(() => {
      setMode('login');
      setLoginEmailOrId(regEmail);
    }, 2200);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (forgotNewPassword.trim() !== forgotConfirmPassword.trim()) {
      setErrorMsg('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setIsSubmitting(true);
    const res = await StorageService.resetUserPassword({
      email: forgotEmail,
      identityNumber: forgotIdentity,
      newPassword: forgotNewPassword,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message);
      return;
    }

    setSuccessMsg(res.message);
    setLoginEmailOrId(forgotEmail.trim());
    setLoginPassword('');
    setForgotNewPassword('');
    setForgotConfirmPassword('');
    setTimeout(() => {
      setMode('login');
    }, 1500);
  };

  const handleFirstAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!adminName.trim() || !adminEmail.trim() || !adminIdentity.trim() || !adminPassword.trim()) {
      setErrorMsg('Harap lengkapi Nama Admin, Email, NIP/ID, dan Kata Sandi.');
      return;
    }

    if (adminPassword.trim() !== adminConfirmPassword.trim()) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setIsSubmitting(true);
    const res = await StorageService.setupFirstAdmin({
      name: adminName.trim(),
      email: adminEmail.trim(),
      identityNumber: adminIdentity.trim(),
      organization: adminOrganization.trim() || 'Wakasek Bidang Sarana & Prasarana',
      phone: adminPhone.trim() || '-',
      password: adminPassword.trim(),
    });
    setIsSubmitting(false);

    if (!res.success || !res.user) {
      setErrorMsg(res.message);
      return;
    }

    const createdAdmin = res.user;
    setSuccessMsg(res.message);
    setTimeout(() => {
      onSuccess(createdAdmin);
      onClose();
    }, 450);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Top Branding Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-950 p-6 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg border border-blue-400/40 text-2xl">
              🏫
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tracking-widest text-blue-300 uppercase">SMK NEGERI 46 JAKARTA</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/30 text-blue-200 border border-blue-400/30 font-mono">PORTAL RUK!</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-white mt-0.5">
                {mode === 'login'
                  ? 'Masuk ke Sistem Ruangan'
                  : mode === 'register'
                  ? 'Registrasi Akun Pengurus'
                  : mode === 'setup'
                  ? 'Aktivasi Kata Sandi Akun'
                  : mode === 'first_admin'
                  ? 'Setup Akun Admin Sarpras'
                  : 'Pemulihan Kata Sandi Akun'}
              </h2>
            </div>
          </div>

          {/* Mode Switch Tabs */}
          {mode !== 'forgot' && mode !== 'setup' && mode !== 'first_admin' && (
            <div className="flex bg-black/30 p-1 rounded-xl mt-5 text-sm">
              <button
                onClick={() => { setMode('login'); setErrorMsg(''); setSuccessMsg(''); setShowLoginPassword(false); }}
                className={`flex-1 py-2 rounded-lg font-semibold transition text-center ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                Masuk (Login)
              </button>
              <button
                onClick={() => { setMode('register'); setErrorMsg(''); setSuccessMsg(''); setShowRegPassword(false); }}
                className={`flex-1 py-2 rounded-lg font-semibold transition text-center ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                Daftar Akun Baru (Wajib ACC)
              </button>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="p-6">
          {errorMsg && (
            <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              {needsAdminSetup && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <strong className="font-bold block">Belum Ada Admin Sarpras di Database</strong>
                    <span>Daftarkan akun Admin Sarpras pertama (misal: ruki@smk.id) langsung ke NeonDB.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('first_admin');
                      setErrorMsg('');
                      setSuccessMsg('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold shrink-0 transition cursor-pointer"
                  >
                    Buat Admin Pertama
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Terdaftar atau NISN / NIP
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    required
                    value={loginEmailOrId}
                    onChange={(e) => setLoginEmailOrId(e.target.value)}
                    placeholder="Contoh: ruki@smk.id atau NIP / NISN"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Kata Sandi (Password)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMsg('');
                      setSuccessMsg('');
                      if (loginEmailOrId.includes('@')) {
                        setForgotEmail(loginEmailOrId.trim());
                      } else if (loginEmailOrId.trim()) {
                        setForgotIdentity(loginEmailOrId.trim());
                      }
                    }}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                  >
                    Lupa Kata Sandi?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    title={showLoginPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  (Password terenkripsi dengan standard bcrypt & session JWT aman)
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold rounded-xl text-sm shadow-md hover:shadow-lg transition cursor-pointer"
              >
                {isSubmitting ? 'Memverifikasi...' : 'Masuk Sekarang'}
              </button>
            </form>
          ) : mode === 'first_admin' ? (
            <form onSubmit={handleFirstAdminSetup} className="space-y-3.5">
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold block">Inisialisasi Akun Admin Sarpras Pertama</strong>
                  Database NeonDB saat ini belum memiliki akun Admin. Akun yang Anda buat di sini akan langsung aktif (`ADMIN`) dan siap mengelola ruangan, kategori, serta persetujuan akun pengurus.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap Admin *
                  </label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Contoh: Admin Sarpras SMKN 46"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NIP / ID Admin *
                  </label>
                  <input
                    type="text"
                    required
                    value={adminIdentity}
                    onChange={(e) => setAdminIdentity(e.target.value)}
                    placeholder="Contoh: ADM-001 atau NIP"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Admin Sarpras *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="ruki@smk.id"
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jabatan / Unit
                  </label>
                  <input
                    type="text"
                    value={adminOrganization}
                    onChange={(e) => setAdminOrganization(e.target.value)}
                    placeholder="Wakasek Bidang Sarpras"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No. WhatsApp / HP
                  </label>
                  <input
                    type="tel"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kata Sandi Admin *
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPass ? 'text' : 'password'}
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full pl-3 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass((prev) => !prev)}
                      aria-label={showAdminPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 transition cursor-pointer"
                    >
                      {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Konfirmasi Sandi *
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminConfirmPass ? 'text' : 'password'}
                      required
                      value={adminConfirmPassword}
                      onChange={(e) => setAdminConfirmPassword(e.target.value)}
                      placeholder="Ulangi kata sandi"
                      className="w-full pl-3 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminConfirmPass((prev) => !prev)}
                      aria-label={showAdminConfirmPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 transition cursor-pointer"
                    >
                      {showAdminConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold rounded-xl text-sm shadow-md transition cursor-pointer"
                >
                  {isSubmitting ? 'Menyimpan ke NeonDB...' : 'Simpan & Masuk sebagai Admin'}
                </button>
              </div>
            </form>
          ) : mode === 'setup' ? (
            <form onSubmit={handleSetupPassword} className="space-y-4">
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold block">Aktivasi Kata Sandi Pertama Kali</strong>
                  Akun <strong>{setupAccountLabel}</strong> ({setupEmail}) belum memiliki kata sandi. Masukkan NISN/NIP terdaftar dan buat kata sandi baru untuk mengamankan akun Anda.
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Verifikasi NISN / NIP Terdaftar *
                </label>
                <div className="relative">
                  <FileBadge className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    required
                    value={setupIdentity}
                    onChange={(e) => setSetupIdentity(e.target.value)}
                    placeholder="Masukkan NISN atau NIP akun ini"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kata Sandi Baru *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type={showSetupNewPass ? 'text' : 'password'}
                    required
                    value={setupNewPassword}
                    onChange={(e) => setSetupNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupNewPass((prev) => !prev)}
                    aria-label={showSetupNewPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                  >
                    {showSetupNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Konfirmasi Kata Sandi Baru *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type={showSetupConfirmPass ? 'text' : 'password'}
                    required
                    value={setupConfirmPassword}
                    onChange={(e) => setSetupConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupConfirmPass((prev) => !prev)}
                    aria-label={showSetupConfirmPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                  >
                    {showSetupConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold rounded-xl text-sm shadow-md transition cursor-pointer"
                >
                  {isSubmitting ? 'Mengaktifkan...' : 'Aktifkan Sandi & Masuk'}
                </button>
              </div>
            </form>
          ) : mode === 'forgot' ? (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold block">Verifikasi Identitas Pemilik Akun:</strong>
                  Masukkan Email dan NISN/NIP yang terdaftar untuk mengatur ulang kata sandi akun Anda.
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Terdaftar *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="nama@smkn46jkt.sch.id"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NISN / NIP Terdaftar *
                </label>
                <div className="relative">
                  <FileBadge className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    required
                    value={forgotIdentity}
                    onChange={(e) => setForgotIdentity(e.target.value)}
                    placeholder="Masukkan 10 digit NISN atau NIP"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kata Sandi Baru *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type={showForgotNewPass ? 'text' : 'password'}
                    required
                    value={forgotNewPassword}
                    onChange={(e) => setForgotNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowForgotNewPass((prev) => !prev)}
                    aria-label={showForgotNewPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                  >
                    {showForgotNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Konfirmasi Kata Sandi Baru *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type={showForgotConfirmPass ? 'text' : 'password'}
                    required
                    value={forgotConfirmPassword}
                    onChange={(e) => setForgotConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowForgotConfirmPass((prev) => !prev)}
                    aria-label={showForgotConfirmPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                  >
                    {showForgotConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold rounded-xl text-sm shadow-md transition cursor-pointer"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                <ShieldCheck className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold block">Protokol Keamanan Sarpras SMKN 46:</strong>
                  Setiap akun pengurus yang didaftarkan wajib diverifikasi (ACC) oleh Wakasek Sarpras agar seluruh penggunaan ruangan dapat dipertanggungjawabkan dengan aman.
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Siswa / Pengurus *
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Nama sesuai absensi sekolah"
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NISN atau NIP *
                  </label>
                  <div className="relative">
                    <FileBadge className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={regIdentity}
                      onChange={(e) => setRegIdentity(e.target.value)}
                      placeholder="10 digit NISN"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No. WhatsApp Aktif *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jabatan Organisasi *
                  </label>
                  <select
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Ketua Kelas">Ketua Kelas</option>
                    <option value="Pengurus / Sekretaris Kelas">Pengurus / Sekretaris Kelas</option>
                    <option value="Ketua Ekskul">Ketua Ekskul</option>
                    <option value="Pengurus Ekskul">Pengurus Ekskul</option>
                    <option value="Pengurus OSIS / MPK">Pengurus OSIS / MPK</option>
                    <option value="Guru Pembimbing">Guru Pembimbing / PJ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Keterangan Kelas / Ekskul *
                  </label>
                  <input
                    type="text"
                    required
                    value={orgDetail}
                    onChange={(e) => setOrgDetail(e.target.value)}
                    placeholder="Contoh: XII PPLG 1 / Basket"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Sekolah / Aktif *
                </label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="nama@smkn46jkt.sch.id atau email aktif"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kata Sandi Akun *
                </label>
                <div className="relative">
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    aria-label={showRegPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    title={showRegPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
                  >
                    {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold rounded-xl text-sm shadow-md hover:shadow-lg transition cursor-pointer mt-2"
              >
                {isSubmitting ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Pendaftaran (Menunggu ACC)'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
