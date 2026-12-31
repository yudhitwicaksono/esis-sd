import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Database,
  UserPlus,
  CalendarCheck,
  ShieldAlert,
  Award,
  FileCheck2,
  BarChart3,
  Menu,
  LogOut,
  KeyRound,
} from 'lucide-react';
import { apiRequest, getToken, setToken } from './api';
import ToastContainer from './components/Toast';
import Modal from './components/Modal';
import LoginPage from './components/LoginPage';
import DashboardView from './pages/DashboardView';
import MasterDataView from './pages/MasterDataView';
import PpdbView from './pages/PpdbView';
import AbsensiView from './pages/AbsensiView';
import SanksiView from './pages/SanksiView';
import NilaiView from './pages/NilaiView';
import RaporView from './pages/RaporView';
import LaporanView from './pages/LaporanView';

const NAV_BY_ROLE = {
  guru: [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'master', label: 'Data Master', icon: Database },
    { id: 'ppdb', label: 'PPDB', icon: UserPlus },
    { id: 'absensi', label: 'Absensi Harian', icon: CalendarCheck },
    { id: 'sanksi', label: 'Sanksi & Pembinaan', icon: ShieldAlert },
    { id: 'nilai', label: 'Nilai Mapel', icon: Award },
    { id: 'rapor', label: 'Rapor Semester', icon: FileCheck2 },
    { id: 'laporan', label: 'Laporan', icon: BarChart3 },
  ],
  kepala_sekolah: [
    { id: 'dashboard', label: 'Dashboard Eksekutif', icon: LayoutDashboard },
    { id: 'master', label: 'Data Master (Lihat)', icon: Database },
    { id: 'ppdb', label: 'Monitoring PPDB', icon: UserPlus },
    { id: 'absensi', label: 'Monitoring Absensi', icon: CalendarCheck },
    { id: 'sanksi', label: 'Monitoring Sanksi', icon: ShieldAlert },
    { id: 'nilai', label: 'Monitoring Nilai', icon: Award },
    { id: 'rapor', label: 'Validasi Rapor', icon: FileCheck2 },
    { id: 'laporan', label: 'Laporan & Leger', icon: BarChart3 },
  ],
  orang_tua: [
    { id: 'dashboard', label: 'Dashboard Anak', icon: LayoutDashboard },
    { id: 'ppdb', label: 'Pendaftaran PPDB', icon: UserPlus },
    { id: 'absensi', label: 'Kehadiran Anak', icon: CalendarCheck },
    { id: 'sanksi', label: 'Catatan Sanksi', icon: ShieldAlert },
    { id: 'nilai', label: 'Nilai Mapel', icon: Award },
    { id: 'rapor', label: 'Rapor Semester', icon: FileCheck2 },
  ],
  siswa: [
    { id: 'dashboard', label: 'Dashboard Siswa', icon: LayoutDashboard },
    { id: 'absensi', label: 'Kehadiran Saya', icon: CalendarCheck },
    { id: 'sanksi', label: 'Catatan Sanksi', icon: ShieldAlert },
    { id: 'nilai', label: 'Nilai Mapel', icon: Award },
    { id: 'rapor', label: 'Rapor Semester', icon: FileCheck2 },
  ],
};

const ROLE_LABELS = {
  guru: 'Guru / Admin',
  siswa: 'Siswa',
  orang_tua: 'Orang Tua / Wali',
  kepala_sekolah: 'Kepala Sekolah',
};

export default function App() {
  const [user, setUser] = useState(null);
  const [siswaList, setSiswaList] = useState([]);
  const [selectedSiswaId, setSelectedSiswaId] = useState(null);
  const [activeTaId, setActiveTaId] = useState(1);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [toasts, setToasts] = useState([]);

  const [showPwdModal, setShowPwdModal] = useState(false);
  const [pwdForm, setPwdForm] = useState({ password_lama: '', password_baru: '' });

  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const loadSession = useCallback(async () => {
    if (!getToken()) {
      setAuthChecking(false);
      return;
    }
    try {
      const me = await apiRequest('/auth/me');
      setUser(me.user);
      setSiswaList(me.siswa || []);
      if (me.siswa && me.siswa.length > 0) {
        setSelectedSiswaId(me.siswa[0].id_siswa);
      }
      if (me.user.role === 'guru' || me.user.role === 'kepala_sekolah') {
        const taRows = await apiRequest('/master/tahun-ajaran');
        const aktif = taRows.find((t) => t.is_aktif);
        if (aktif) setActiveTaId(aktif.id_tahun_ajaran);
      }
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  // Heartbeat for 1-click launcher auto-stop when browser tab is closed
  useEffect(() => {
    const sendBeat = () => {
      fetch('/api/v1/heartbeat', { method: 'POST' }).catch(() => {});
    };
    sendBeat();
    const timer = setInterval(sendBeat, 3000);
    const handleBye = () => {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/v1/heartbeat/bye');
      }
    };
    window.addEventListener('pagehide', handleBye);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pagehide', handleBye);
    };
  }, []);

  function handleLoginSuccess(loggedUser) {
    setUser(loggedUser);
    setActiveTab('dashboard');
    loadSession();
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setSiswaList([]);
    setSelectedSiswaId(null);
    addToast('Anda telah keluar dari sistem.', 'info');
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    try {
      await apiRequest('/auth/password', {
        method: 'PUT',
        body: JSON.stringify(pwdForm),
      });
      addToast('Kata sandi berhasil diperbarui.', 'success');
      setShowPwdModal(false);
      setPwdForm({ password_lama: '', password_baru: '' });
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Memuat sesi aplikasi...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginPage onLoginSuccess={handleLoginSuccess} addToast={addToast} />
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
      </>
    );
  }

  const navItems = NAV_BY_ROLE[user.role] || [];
  const currentNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
              ES
            </div>
            <div className="truncate">
              <div className="font-bold text-slate-900 leading-tight text-sm sm:text-base truncate">E-SIS Sekolah Dasar</div>
              <div className="text-xs text-slate-500 hidden sm:block">TA 2026/2027 · Semester Ganjil</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPwdModal(true)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600 flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ubah Sandi</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto flex-1 flex relative">
        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-900/40 z-20 lg:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-30 w-64 bg-white border-r border-slate-200 transform transition-transform duration-200 flex-col pt-20 lg:pt-4 pb-6 px-3 ${
            mobileMenuOpen ? 'flex translate-x-0' : 'hidden lg:flex -translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="px-3 py-2.5 mb-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">Login Sebagai</div>
            <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">{user.nama_lengkap}</div>
            <div className="text-xs text-indigo-600 font-medium">{ROLE_LABELS[user.role]}</div>
          </div>

          <nav className="space-y-1 flex-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition cursor-pointer ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
          <div className="mb-6">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{currentNav?.label}</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Portal {ROLE_LABELS[user.role]} · {user.username}
            </p>
          </div>

          {activeTab === 'dashboard' && (
            <DashboardView
              user={user}
              siswaList={siswaList}
              selectedSiswaId={selectedSiswaId}
              onSelectSiswa={setSelectedSiswaId}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'master' && (
            <MasterDataView user={user} addToast={addToast} onTaChanged={loadSession} />
          )}
          {activeTab === 'ppdb' && (
            <PpdbView user={user} activeTaId={activeTaId} addToast={addToast} />
          )}
          {activeTab === 'absensi' && (
            <AbsensiView user={user} activeTaId={activeTaId} selectedSiswaId={selectedSiswaId} addToast={addToast} />
          )}
          {activeTab === 'sanksi' && (
            <SanksiView user={user} activeTaId={activeTaId} selectedSiswaId={selectedSiswaId} addToast={addToast} />
          )}
          {activeTab === 'nilai' && (
            <NilaiView user={user} activeTaId={activeTaId} selectedSiswaId={selectedSiswaId} addToast={addToast} />
          )}
          {activeTab === 'rapor' && (
            <RaporView user={user} activeTaId={activeTaId} selectedSiswaId={selectedSiswaId} addToast={addToast} />
          )}
          {activeTab === 'laporan' && <LaporanView addToast={addToast} />}
        </main>
      </div>

      {/* Modal Ubah Password */}
      <Modal open={showPwdModal} title="Ubah Kata Sandi" onClose={() => setShowPwdModal(false)}>
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Password Lama</label>
            <input
              type="password"
              required
              value={pwdForm.password_lama}
              onChange={(e) => setPwdForm({ ...pwdForm, password_lama: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Password Baru (min. 8 karakter)</label>
            <input
              type="password"
              required
              minLength={8}
              value={pwdForm.password_baru}
              onChange={(e) => setPwdForm({ ...pwdForm, password_baru: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowPwdModal(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Simpan</button>
          </div>
        </form>
      </Modal>

      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </div>
  );
}
