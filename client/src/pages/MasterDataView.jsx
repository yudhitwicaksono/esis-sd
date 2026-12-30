import React, { useEffect, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { apiRequest } from '../api';
import Modal from '../components/Modal';

export default function MasterDataView({ user, addToast, onTaChanged }) {
  const [tab, setTab] = useState('siswa');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddMapel, setShowAddMapel] = useState(false);
  const [mapelForm, setMapelForm] = useState({ kode_mapel: '', nama_mapel: '', tingkat: 4, kkm: 70 });

  const isGuru = user.role === 'guru';

  async function loadTab() {
    setLoading(true);
    try {
      const endpoints = {
        siswa: '/master/siswa',
        kelas: '/master/kelas',
        mapel: '/master/mata-pelajaran',
        komponen: '/master/komponen-nilai',
        sanksi: '/master/jenis-sanksi',
        ta: '/master/tahun-ajaran',
        users: '/master/users',
      };
      const data = await apiRequest(endpoints[tab]);
      setRows(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTab();
  }, [tab]);

  async function activateTa(id) {
    try {
      await apiRequest(`/master/tahun-ajaran/${id}/aktif`, { method: 'PATCH' });
      addToast('Tahun ajaran aktif diperbarui.', 'success');
      loadTab();
      if (onTaChanged) onTaChanged();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleCreateMapel(e) {
    e.preventDefault();
    try {
      await apiRequest('/master/mata-pelajaran', {
        method: 'POST',
        body: JSON.stringify({ ...mapelForm, tingkat: Number(mapelForm.tingkat), kkm: Number(mapelForm.kkm) }),
      });
      addToast('Mata pelajaran berhasil ditambahkan.', 'success');
      setShowAddMapel(false);
      setMapelForm({ kode_mapel: '', nama_mapel: '', tingkat: 4, kkm: 70 });
      loadTab();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'siswa', label: 'Siswa' },
            { id: 'kelas', label: 'Kelas' },
            { id: 'mapel', label: 'Mata Pelajaran' },
            { id: 'komponen', label: 'Komponen Nilai' },
            { id: 'sanksi', label: 'Jenis Sanksi' },
            { id: 'ta', label: 'Tahun Ajaran' },
            { id: 'users', label: 'Pengguna' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === t.id ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {isGuru && tab === 'mapel' && (
          <button
            type="button"
            onClick={() => setShowAddMapel(true)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Mapel
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-slate-400 text-sm">Memuat data master...</div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                {tab === 'siswa' && <tr><th className="px-4 py-3">NISN</th><th className="px-4 py-3">Nama Siswa</th><th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Orang Tua</th><th className="px-4 py-3">Status</th></tr>}
                {tab === 'kelas' && <tr><th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Tingkat</th><th className="px-4 py-3">Wali Kelas</th><th className="px-4 py-3">Kapasitas</th></tr>}
                {tab === 'mapel' && <tr><th className="px-4 py-3">Kode</th><th className="px-4 py-3">Nama Mapel</th><th className="px-4 py-3">Tingkat</th><th className="px-4 py-3">KKM</th></tr>}
                {tab === 'komponen' && <tr><th className="px-4 py-3">Komponen</th><th className="px-4 py-3">Bobot (%)</th></tr>}
                {tab === 'sanksi' && <tr><th className="px-4 py-3">Pelanggaran</th><th className="px-4 py-3">Kategori</th><th className="px-4 py-3">Poin</th><th className="px-4 py-3">Bentuk Sanksi</th></tr>}
                {tab === 'ta' && <tr><th className="px-4 py-3">Tahun</th><th className="px-4 py-3">Semester</th><th className="px-4 py-3">Status</th>{isGuru && <th className="px-4 py-3 text-right">Aksi</th>}</tr>}
                {tab === 'users' && <tr><th className="px-4 py-3">Username</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Nama Lengkap</th><th className="px-4 py-3">Role</th></tr>}
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr key={i}>
                    {tab === 'siswa' && (<><td className="px-4 py-3 font-mono text-xs">{r.nisn}</td><td className="px-4 py-3 font-semibold">{r.nama_siswa}</td><td className="px-4 py-3">{r.nama_kelas}</td><td className="px-4 py-3">{r.nama_ortu}</td><td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700 font-semibold">{r.status}</span></td></>)}
                    {tab === 'kelas' && (<><td className="px-4 py-3 font-semibold">{r.nama_kelas}</td><td className="px-4 py-3">Kelas {r.tingkat}</td><td className="px-4 py-3">{r.nama_wali_kelas}</td><td className="px-4 py-3">{r.kapasitas}</td></>)}
                    {tab === 'mapel' && (<><td className="px-4 py-3 font-mono text-xs">{r.kode_mapel}</td><td className="px-4 py-3 font-semibold">{r.nama_mapel}</td><td className="px-4 py-3">Kelas {r.tingkat}</td><td className="px-4 py-3">{r.kkm}</td></>)}
                    {tab === 'komponen' && (<><td className="px-4 py-3 font-semibold">{r.nama_komponen}</td><td className="px-4 py-3">{r.bobot_persen}%</td></>)}
                    {tab === 'sanksi' && (<><td className="px-4 py-3 font-semibold">{r.nama_pelanggaran}</td><td className="px-4 py-3">{r.kategori}</td><td className="px-4 py-3">{r.poin}</td><td className="px-4 py-3 text-slate-600">{r.bentuk_sanksi}</td></>)}
                    {tab === 'ta' && (<><td className="px-4 py-3 font-semibold">{r.tahun}</td><td className="px-4 py-3">{r.semester}</td><td className="px-4 py-3">{r.is_aktif ? <span className="px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700 font-semibold">Aktif</span> : <span className="text-xs text-slate-400">Arsip</span>}</td>{isGuru && <td className="px-4 py-3 text-right">{!r.is_aktif && <button type="button" onClick={() => activateTa(r.id_tahun_ajaran)} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"><Check className="w-3 h-3" /> Aktifkan</button>}</td>}</>)}
                    {tab === 'users' && (<><td className="px-4 py-3 font-mono text-xs">{r.username}</td><td className="px-4 py-3 text-slate-600">{r.email || '-'}</td><td className="px-4 py-3 font-semibold">{r.nama_lengkap}</td><td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-700 font-semibold">{r.role}</span></td></>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <Modal open={showAddMapel} title="Tambah Mata Pelajaran" onClose={() => setShowAddMapel(false)}>
        <form onSubmit={handleCreateMapel} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kode Mapel</label>
            <input required value={mapelForm.kode_mapel} onChange={(e) => setMapelForm({ ...mapelForm, kode_mapel: e.target.value })} placeholder="mis. IPA-4" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Mata Pelajaran</label>
            <input required value={mapelForm.nama_mapel} onChange={(e) => setMapelForm({ ...mapelForm, nama_mapel: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tingkat (1-6)</label>
              <input type="number" min="1" max="6" required value={mapelForm.tingkat} onChange={(e) => setMapelForm({ ...mapelForm, tingkat: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">KKM</label>
              <input type="number" min="0" max="100" required value={mapelForm.kkm} onChange={(e) => setMapelForm({ ...mapelForm, kkm: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAddMapel(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Simpan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
