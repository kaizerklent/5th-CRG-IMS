'use client';
import { useState, useMemo } from 'react';
import { useAuth } from '@/lib/firebase/AuthContext';
import { Vehicle, VehicleUsage } from '@/lib/types/inventory';
import { addVehicleUsage, updateVehicleUsage, deleteVehicleUsage } from '@/lib/firebase/firestore';

const PER_PAGE = 10;

function Spinner({ sm }: { sm?: boolean }) {
  return (
    <svg className={`animate-spin ${sm ? 'w-3.5 h-3.5' : 'w-4 h-4'}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
    </svg>
  );
}

function fmtDate(s: string) {
  const d = new Date(s + 'T00:00:00');
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

type UsageForm = {
  vehicleId:   string;
  vehicleName: string;
  driver:      string;
  date:        string;
  destination: string;
  purpose:     string;
  mileage:     number | null;
};

const emptyForm = (vehicles: Vehicle[], preselect?: string | null): UsageForm => {
  const v = vehicles.find(x => x.id === preselect) ?? vehicles[0] ?? null;
  return {
    vehicleId:   v?.id ?? '',
    vehicleName: v?.name ?? '',
    driver:      '',
    date:        new Date().toISOString().split('T')[0],
    destination: '',
    purpose:     '',
    mileage:     null,
  };
};

interface Props {
  vehicles:          Vehicle[];
  usage:             VehicleUsage[];
  loading:           boolean;
  initialVehicleId?: string | null;
}

export default function VehicleUsageLog({ vehicles, usage, loading, initialVehicleId }: Props) {
  const { user } = useAuth();
  const adminName = user?.displayName || user?.email || 'Admin';

  const [filterVId, setFilterVId] = useState<string | null>(initialVehicleId ?? null);
  const [page, setPage]           = useState(1);

  const [modal,   setModal]   = useState<'add' | 'edit' | null>(null);
  const [editId,  setEditId]  = useState<string | null>(null);
  const [form,    setForm]    = useState<UsageForm>(emptyForm(vehicles, initialVehicleId));
  const [saving,  setSaving]  = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  const [delId,    setDelId]    = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [delErr,   setDelErr]   = useState<string | null>(null);

  function upd(key: keyof UsageForm, val: any) {
    setForm(prev => {
      const next = { ...prev, [key]: val };
      if (key === 'vehicleId') {
        next.vehicleName = vehicles.find(v => v.id === val)?.name ?? '';
      }
      return next;
    });
  }

  function openAdd(preVehicleId?: string | null) {
    setForm(emptyForm(vehicles, preVehicleId ?? filterVId));
    setEditId(null); setSaveErr(null); setModal('add');
  }

  function openEdit(u: VehicleUsage) {
    setForm({
      vehicleId:   u.vehicleId,
      vehicleName: u.vehicleName,
      driver:      u.driver,
      date:        u.date,
      destination: u.destination,
      purpose:     u.purpose,
      mileage:     u.mileage,
    });
    setEditId(u.id); setSaveErr(null); setModal('edit');
  }

  async function handleSave() {
    if (
      !form.vehicleId ||
      !form.driver.trim() ||
      !form.date ||
      !form.destination.trim() ||
      !form.purpose.trim()
    ) {
      setSaveErr('Please fill in all required fields.');
      return;
    }
    setSaving(true); setSaveErr(null);
    try {
      if (modal === 'add') {
        await addVehicleUsage({ ...form, adminName }, adminName);
      } else if (editId) {
        await updateVehicleUsage(editId, { ...form, adminName }, adminName);
      }
      setModal(null);
    } catch {
      setSaveErr('Failed to save. Please try again.');
    } finally { setSaving(false); }
  }

  async function handleDelete() {
    if (!delId) return;
    const entry = usage.find(u => u.id === delId);
    setDeleting(true); setDelErr(null);
    try {
      await deleteVehicleUsage(delId, entry?.vehicleName ?? delId, adminName);
      setDelId(null);
    } catch {
      setDelErr('Failed to delete. Please try again.');
    } finally { setDeleting(false); }
  }

  const filtered   = useMemo(() =>
    usage.filter(u => !filterVId || u.vehicleId === filterVId),
    [usage, filterVId]
  );
  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const isFormValid =
    !!form.vehicleId &&
    !!form.driver.trim() &&
    !!form.date &&
    !!form.destination.trim() &&
    !!form.purpose.trim();

  return (
    <div className="space-y-4">

      {/* ── Add / Edit modal ── */}
      {modal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-800">
                {modal === 'add' ? 'Log Vehicle Usage' : 'Edit Usage Entry'}
              </h3>
              <button onClick={() => setModal(null)} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
                <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              {saveErr && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{saveErr}</div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Vehicle <span className="text-red-500">*</span>
                </label>
                <select
                  value={form.vehicleId}
                  onChange={e => upd('vehicleId', e.target.value)}
                  className="input-base bg-white"
                >
                  <option value="">Select vehicle</option>
                  {vehicles.map(v => (
                    <option key={v.id} value={v.id}>{v.name} — {v.plateNumber}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Driver Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text" value={form.driver}
                  onChange={e => upd('driver', e.target.value)}
                  placeholder="e.g. Juan dela Cruz" className="input-base"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date" value={form.date}
                  onChange={e => upd('date', e.target.value)}
                  className="input-base"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Destination <span className="text-red-500">*</span>
                </label>
                <input
                  type="text" value={form.destination}
                  onChange={e => upd('destination', e.target.value)}
                  placeholder="e.g. Davao City" className="input-base"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Purpose <span className="text-red-500">*</span>
                </label>
                <input
                  type="text" value={form.purpose}
                  onChange={e => upd('purpose', e.target.value)}
                  placeholder="e.g. Outreach mission, Supply delivery…" className="input-base"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Mileage{' '}
                  <span className="text-xs text-gray-400 font-normal">(optional, km)</span>
                </label>
                <input
                  type="number" min={0}
                  value={form.mileage ?? ''}
                  onChange={e => upd('mileage', e.target.value ? parseInt(e.target.value) : null)}
                  placeholder="e.g. 120" className="input-base"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-100 flex gap-3">
              <button onClick={() => setModal(null)} disabled={saving} className="btn-secondary flex-1">
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving || !isFormValid}
                className="btn-primary flex-1 py-2.5"
              >
                {saving
                  ? <><Spinner sm/> Saving...</>
                  : modal === 'add' ? 'Log Usage' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete confirm ── */}
      {delId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Delete usage entry?</h3>
            <p className="text-sm text-gray-500 mb-4">This cannot be undone.</p>
            {delErr && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{delErr}</div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => { setDelId(null); setDelErr(null); }}
                disabled={deleting}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button onClick={handleDelete} disabled={deleting} className="btn-danger flex-1">
                {deleting ? <><Spinner sm/> Deleting...</> : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <select
          value={filterVId ?? ''}
          onChange={e => { setFilterVId(e.target.value || null); setPage(1); }}
          className="input-base w-auto bg-white"
        >
          <option value="">All Vehicles</option>
          {vehicles.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>

        <button onClick={() => openAdd()} className="btn-primary flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/>
          </svg>
          Log Usage
        </button>
      </div>

      {/* ── Table ── */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-800">
            Usage Log
            <span className="ml-2 bg-gray-100 text-gray-600 text-xs font-semibold px-2 py-0.5 rounded-full">
              {filtered.length} records
            </span>
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                {['Date', 'Vehicle', 'Driver', 'Destination', 'Purpose', 'Mileage', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-5 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="flex items-center justify-center gap-2 text-gray-400">
                      <Spinner/><span className="text-sm">Loading...</span>
                    </div>
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-gray-500 py-12 text-sm">
                    No usage records found.
                  </td>
                </tr>
              ) : paginated.map(u => (
                <tr key={u.id} className="border-b border-gray-50 hover:bg-gray-50 transition">
                  <td className="px-5 py-4 text-gray-600 whitespace-nowrap">{fmtDate(u.date)}</td>
                  <td className="px-5 py-4 font-medium text-gray-800">{u.vehicleName}</td>
                  <td className="px-5 py-4 text-gray-600">{u.driver}</td>
                  <td className="px-5 py-4 text-gray-600">{u.destination}</td>
                  <td className="px-5 py-4 text-gray-500 text-xs max-w-[160px]">
                    <p className="truncate">{u.purpose}</p>
                  </td>
                  <td className="px-5 py-4 text-gray-600 whitespace-nowrap">
                    {u.mileage != null ? `${u.mileage.toLocaleString()} km` : '—'}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEdit(u)}
                        title="Edit"
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                        </svg>
                      </button>
                      <button
                        onClick={() => { setDelId(u.id); setDelErr(null); }}
                        title="Delete"
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-500">
              Showing {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, filtered.length)} of {filtered.length}
            </p>
            <div className="flex gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button
                  key={p} onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-lg text-xs font-medium transition
                    ${p === page ? 'bg-purple-700 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}