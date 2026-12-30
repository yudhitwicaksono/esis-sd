import React, { useEffect, useState } from 'react';
import { Plus, CheckCircle, XCircle } from 'lucide-react';
import { apiRequest } from '../api';
import Modal from '../components/Modal';

export default function PpdbView({ user, activeTaId, addToast }) {
  const [items, setItems] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDaftar, setShowDaftar] = useState(false);
  const [verifItem, setVerifItem] = useState(null);

  const [form, setForm] = useState({
    nama_calon: '',
    nik: '',
    tgl_lahir: '2020-05-01',
    nama_ortu: user.nama_lengkap || '',
    no_hp_ortu: user.no_hp || '',
    alamat: '',
    berkas_url: '',
  });

  const [verifForm, setVerifForm] = useState({
    status_verifikasi: 'diterima',
    catatan_verifikasi: '',
    id_kelas: '',
    nisn: '',
    jenis_kelamin: 'L',
  });

  async function loadData() {
    setLoading(true);
    try {
      const data = await apiRequest('/ppdb');
      setItems(data);
      if (user.role === 'guru') {
        const kls = await apiRequest('/master/kelas');
        setKelasList(kls);
        if (kls.length > 0 && !verifForm.id_kelas) {
          setVerifForm((v) => ({ ...v, id_kelas: String(kls[0].id_kelas) }));
        }
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [user.role]);

  async function handleDaftar(e) {
    e.preventDefault();
    try {
      await apiRequest('/ppdb/daftar', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          id_tahun_ajaran: activeTaId || 1,
        }),
      });
      addToast('Pendaftaran PPDB berhasil diajukan.', 'success');
      setShowDaftar(false);
      setForm({
        nama_calon: '',
        nik: '',
        tgl_lahir: '2020-05-01',
        nama_ortu: user.nama_lengkap || '',
        no_hp_ortu: user.no_hp || '',
        alamat: '',
        berkas_url: '',
      });
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleVerifikasi(e) {
    e.preventDefault();
    if (!verifItem) return;
    try {
      const payload = {
        status_verifikasi: verifForm.status_verifikasi,
        catatan_verifikasi: verifForm.catatan_verifikasi,
      };
      if (verifForm.status_verifikasi === 'diterima') {
        payload.penempatan_awal = {
          id_kelas: Number(verifForm.id_kelas),
          nisn: verifForm.nisn,
          jenis_kelamin: verifForm.jenis_kelamin,
          buat_akun_otomatis: true,
        };
      }
      await apiRequest(`/ppdb/${verifItem.id_pendaftaran}/verifikasi`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      addToast(`Pendaftaran ${verifItem.nama_calon} berhasil diverifikasi (${verifForm.status_verifikasi}).`, 'success');
      setVerifItem(null);
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-5">
      {(user.role === 'orang_tua' || user.role === 'guru') && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowDaftar(true)}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajukan Pendaftaran PPDB
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Calon Siswa</th>
                <th className="px-4 py-3">NIK</th>
                <th className="px-4 py-3">Orang Tua / HP</th>
                <th className="px-4 py-3">Tgl Daftar</th>
                <th className="px-4 py-3">Status</th>
                {user.role === 'guru' && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Memuat data PPDB...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Belum ada data pendaftaran PPDB.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id_pendaftaran} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">{item.nama_calon}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{item.nik}</td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{item.nama_ortu}</div>
                      <div className="text-xs text-slate-400">{item.no_hp_ortu}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.tgl_daftar}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                        item.status_verifikasi === 'diterima'
                          ? 'bg-emerald-100 text-emerald-700'
                          : item.status_verifikasi === 'ditolak'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-700'
                      }`}>
                        {item.status_verifikasi}
                      </span>
                      {item.catatan_verifikasi && (
                        <div className="text-xs text-slate-400 mt-1">{item.catatan_verifikasi}</div>
                      )}
                    </td>
                    {user.role === 'guru' && (
                      <td className="px-4 py-3 text-right">
                        {item.status_verifikasi === 'menunggu' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setVerifItem(item);
                              setVerifForm({
                                status_verifikasi: 'diterima',
                                catatan_verifikasi: '',
                                id_kelas: kelasList[0] ? String(kelasList[0].id_kelas) : '',
                                nisn: `016${Date.now().toString().slice(-7)}`,
                                jenis_kelamin: 'L',
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs cursor-pointer"
                          >
                            Verifikasi
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Selesai</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Daftar PPDB */}
      <Modal open={showDaftar} title="Formulir Pendaftaran Siswa Baru (PPDB)" onClose={() => setShowDaftar(false)}>
        <form onSubmit={handleDaftar} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Calon Siswa</label>
            <input required value={form.nama_calon} onChange={(e) => setForm({ ...form, nama_calon: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">NIK</label>
              <input required value={form.nik} onChange={(e) => setForm({ ...form, nik: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Lahir</label>
              <input type="date" required value={form.tgl_lahir} onChange={(e) => setForm({ ...form, tgl_lahir: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Orang Tua</label>
              <input required value={form.nama_ortu} onChange={(e) => setForm({ ...form, nama_ortu: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">No. HP Orang Tua</label>
              <input required value={form.no_hp_ortu} onChange={(e) => setForm({ ...form, no_hp_ortu: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat</label>
            <textarea rows={2} value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tautan Berkas (Akta/KK)</label>
            <input value={form.berkas_url} onChange={(e) => setForm({ ...form, berkas_url: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowDaftar(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Kirim Pendaftaran</button>
          </div>
        </form>
      </Modal>

      {/* Modal Verifikasi PPDB */}
      <Modal open={Boolean(verifItem)} title={`Verifikasi PPDB: ${verifItem?.nama_calon || ''}`} onClose={() => setVerifItem(null)}>
        <form onSubmit={handleVerifikasi} className="space-y-4">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setVerifForm({ ...verifForm, status_verifikasi: 'diterima' })}
              className={`flex-1 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                verifForm.status_verifikasi === 'diterima' ? 'bg-emerald-50 border-emerald-500 text-emerald-700' : 'border-slate-200 text-slate-600'
              }`}
            >
              <CheckCircle className="w-4 h-4" /> Diterima
            </button>
            <button
              type="button"
              onClick={() => setVerifForm({ ...verifForm, status_verifikasi: 'ditolak' })}
              className={`flex-1 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                verifForm.status_verifikasi === 'ditolak' ? 'bg-rose-50 border-rose-500 text-rose-700' : 'border-slate-200 text-slate-600'
              }`}
            >
              <XCircle className="w-4 h-4" /> Ditolak
            </button>
          </div>

          {verifForm.status_verifikasi === 'diterima' && (
            <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-semibold text-slate-700">Penempatan Kelas Awal &amp; NISN</div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Kelas Penempatan</label>
                <select required value={verifForm.id_kelas} onChange={(e) => setVerifForm({ ...verifForm, id_kelas: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                  {kelasList.map((k) => (
                    <option key={k.id_kelas} value={k.id_kelas}>{k.nama_kelas} (Tingkat {k.tingkat})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">NISN</label>
                  <input required value={verifForm.nisn} onChange={(e) => setVerifForm({ ...verifForm, nisn: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Jenis Kelamin</label>
                  <select value={verifForm.jenis_kelamin} onChange={(e) => setVerifForm({ ...verifForm, jenis_kelamin: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan Verifikasi</label>
            <input value={verifForm.catatan_verifikasi} onChange={(e) => setVerifForm({ ...verifForm, catatan_verifikasi: e.target.value })} placeholder="Opsional" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setVerifItem(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-sm">Batal</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">Simpan Verifikasi</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
