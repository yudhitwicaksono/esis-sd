import React, { useState } from 'react';
import { GraduationCap, Lock, User, LogIn } from 'lucide-react';
import { apiRequest, setToken } from '../api';

const DEMO_ACCOUNTS = [
  { label: 'Guru / Admin', username: 'guru.budi', email: 'guru@esis.sd.id', role: 'guru' },
  { label: 'Siswa (Alya)', username: 'siswa.alya', email: 'alya@esis.sd.id', role: 'siswa' },
  { label: 'Orang Tua', username: 'ortu.hendra', email: 'hendra@esis.sd.id', role: 'orang_tua' },
  { label: 'Kepala Sekolah', username: 'kepsek.sri', email: 'kepsek@esis.sd.id', role: 'kepala_sekolah' },
];

export default function LoginPage({ onLoginSuccess, addToast }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: identifier.trim(), password }),
      });
      setToken(data.access_token);
      addToast(`Selamat datang, ${data.user.nama_lengkap}!`, 'success');
      onLoginSuccess(data.user);
    } catch (err) {
      setErrorMsg(err.message || 'Login gagal. Periksa username/email dan password.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(acc, useEmail = false) {
    setIdentifier(useEmail ? acc.email : acc.username);
    setPassword('password123');
    setErrorMsg('');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-slate-50 to-sky-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200/80 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">E-SIS Sekolah Dasar</h1>
            <p className="text-xs text-slate-500">Sistem Informasi Akademik &amp; Kesiswaan</p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-identifier" className="block text-sm font-medium text-slate-700 mb-1.5">
              Username atau Email
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="mis. guru.budi atau guru@esis.sd.id"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Memproses...' : 'Masuk ke Sistem'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
            Akun Demo (Password: <code className="text-indigo-600">password123</code>)
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.username}
                type="button"
                onClick={() => fillDemo(acc, false)}
                className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-800">{acc.label}</div>
                <div className="text-[11px] text-slate-500 truncate">{acc.username}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
