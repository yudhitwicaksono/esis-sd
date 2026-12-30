import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiRequest } from '../api';
import Modal from '../components/Modal';

export default function SanksiView({ user, activeTaId, selectedSiswaId, addToast }) {
  const [items, setItems] = useState([]);
  const [siswaList, setSiswaList] = useState([]);
  const [jenisList, setJenisList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    id_siswa: '',
    id_jenis_sanksi: '',
    tanggal: '2026-12-30',
    catatan: '',
    status_tindak_lanjut: 'dicatat',
  });

  async function loadData() {
    setLoading(true);
    try {
      const q = (user.role === 'siswa' || user.role === 'orang_tua') && selectedSiswaId ? `?id_siswa=${selectedSiswaId}` : '';
      const [sanksiRows, jsRows] = await Promise.all([
        apiRequest(`/sanksi${q}`),
        apiRequest('/master/jenis-sanksi'),
      ]);
      setItems(sanksiRows);
      setJenisList(jsRows);

      if (user.role === 'guru') {
        const swRows = await apiRequest('/master/siswa?status=aktif');
        setSiswaList(swRows);
        setForm((f) => ({
          ...f,
          id_siswa: swRows[0] ? String(swRows[0].id_siswa) : '',
          id_jenis_sanksi: jsRows[0] ? String(jsRows[0].id_jenis_sanksi) : '',
        }));
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user.role, selectedSiswaId]);

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await apiRequest('/sanksi', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          id_siswa: Number(form.id_siswa),
          id_jenis_sanksi: Number(form.id_jenis_sanksi),
          id_tahun_ajaran: activeTaId || 1,
        }),
      });
      addToast('Catatan sanksi berhasil disimpan.', 'success');
      setShowModal(false);
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleUpdateStatus(idSanksi, status) {
    try {
      await apiRequest(`/sanksi/${idSanksi}/tindak-lanjut`, {
        method: 'PATCH',
        body: JSON.stringify({ status_tindak_lanjut: status }),
      });
      addToast('Status tindak lanjut diperbarui.', 'success');
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      {user.role === 'guru' && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Catat Pelanggaran &amp; Sanksi
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Siswa</th>
                <th className="px-4 py-3">Pelanggaran &amp; Sanksi</th>
                <th className="px-4 py-3">Poin</th>
                <th className="px-4 py-3">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Memuat riwayat sanksi...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Tidak ada catatan pelanggaran.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id_sanksi}>
                    <td className="px-4 py-3 text-slate-600">{item.tanggal}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{item.nama_siswa}</div>
                      <div className="text-xs text-slate-400">Kelas {item.nama_kelas}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{item.nama_pelanggaran}</div>
                      <div className="text-xs text-slate-500">{item.bentuk_sanksi}</div>
                      {item.catatan && <div className="text-xs text-slate-400 mt-0.5">Catatan: {item.catatan}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                        item.kategori === 'berat' ? 'bg-rose-100 text-rose-700'
                          : item.kategori === 'sedang' ? 'bg-amber-100 text-amber-700'
                            : 'bg-slate-100 text-slate-700'
                      }`}>
                        {item.poin} poin
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {user.role === 'guru' ? (
                        <select
                          value={item.status_tindak_lanjut}
                          onChange={(e) => handleUpdateStatus(item.id_sanksi, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                        >
                          <option value="dicatat">Dicatat</option>
                          <option value="dipanggil_ortu">Dipanggil Ortu</option>
                          <option value="selesai">Selesai</option>
                        </select>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                          {item.status_tindak_lanjut}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={showModal} title="Catat Pelanggaran &amp; Sanksi Siswa" onClose={() => setShowModal(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Siswa</label>
            <select required value={form.id_siswa} onChange={(e) => setForm({ ...form, id_siswa: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              {siswaList.map((s) => (
                <option key={s.id_siswa} value={s.id_siswa}>{s.nama_siswa} (Kelas {s.nama_kelas})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis Pelanggaran</label>
            <select required value={form.id_jenis_sanksi} onChange={(e) => setForm({ ...form, id_jenis_sanksi: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
              {jenisList.map((j) => (
                <option key={j.id_jenis_sanksi} value={j.id_jenis_sanksi}>{j.nama_pelanggaran} ({j.kategori}, {j.poin} poin)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal</label>
            <input type="date" required value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan Kejadian</label>
            <textarea rows={2} value={form.catatan} onChange={(e) => setForm({ ...form, catatan: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Simpan Sanksi</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
