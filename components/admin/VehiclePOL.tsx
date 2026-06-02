'use client';
import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/firebase/AuthContext';
import { Vehicle, VehiclePOL, POLTransaction } from '@/lib/types/inventory';
import {
  subscribeVehiclePOL, subscribePOLHistory,
  initVehiclePOL, addPOLFuelType, removePOLFuelType, recordPOLTransaction,
} from '@/lib/firebase/firestore';

const LOW_PCT = 20;

function pct(balance: number, allocation: number) {
  return allocation > 0 ? Math.round((balance / allocation) * 100) : 0;
}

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

interface Props {
  vehicles:          Vehicle[];
  loading:           boolean;
  initialVehicleId?: string | null;
}

export default function VehiclePOLComponent({ vehicles, loading, initialVehicleId }: Props) {
  const { user } = useAuth();
  const adminName = user?.displayName || user?.email || 'Admin';

  const [selectedVId, setSelectedVId] = useState<string | null>(
    initialVehicleId ?? (vehicles[0]?.id ?? null)
  );
  const [polData,    setPolData]    = useState<VehiclePOL | null>(null);
  const [history,    setHistory]    = useState<POLTransaction[]>([]);
  const [polLoading, setPolLoading] = useState(true);

  // Transaction form
  const [txFuel,   setTxFuel]   = useState('');
  const [txLiters, setTxLiters] = useState('');
  const [txType,   setTxType]   = useState<'add' | 'dispense'>('dispense');
  const [txNote,   setTxNote]   = useState('');
  const [txBusy,   setTxBusy]   = useState(false);
  const [txErr,    setTxErr]    = useState<string | null>(null);
  const [txOk,     setTxOk]     = useState(false);

  // Add fuel type form
  const [newFuelName,   setNewFuelName]   = useState('');
  const [newFuelLiters, setNewFuelLiters] = useState('');
  const [addFuelBusy,   setAddFuelBusy]   = useState(false);
  const [addFuelErr,    setAddFuelErr]    = useState<string | null>(null);
  const [addFuelOk,     setAddFuelOk]     = useState(false);
  const [delFuelName,   setDelFuelName]   = useState<string | null>(null);
  const [delFuelBusy,   setDelFuelBusy]   = useState(false);

  // Sync initialVehicleId when navigated from expanded card
  useEffect(() => {
    if (initialVehicleId) setSelectedVId(initialVehicleId);
  }, [initialVehicleId]);

  // Subscribe to POL doc + history
  useEffect(() => {
    if (!selectedVId) {
      setPolData(null);
      setHistory([]);
      setPolLoading(false);
      return;
    }
    setPolLoading(true);

    // Ensure the POL doc exists
    initVehiclePOL(selectedVId).catch(() => {});

    const u1 = subscribeVehiclePOL(selectedVId, data => {
      setPolData(data);
      setPolLoading(false);
    });
    const u2 = subscribePOLHistory(selectedVId, setHistory);
    return () => { u1(); u2(); };
  }, [selectedVId]);

  // Auto-select first fuel type when polData changes
  useEffect(() => {
    const keys = Object.keys(polData?.fuels ?? {});
    if (keys.length > 0 && !keys.includes(txFuel)) setTxFuel(keys[0]);
    if (keys.length === 0) setTxFuel('');
  }, [polData]);

  const selectedVehicle = vehicles.find(v => v.id === selectedVId) ?? null;
  const fuelKeys        = Object.keys(polData?.fuels ?? {});
  const lowFuels        = fuelKeys.filter(k => {
    const f = polData!.fuels[k];
    return pct(f.balance, f.allocation) <= LOW_PCT;
  });

  async function handleTransaction() {
    if (!selectedVId || !polData || !txFuel) return;
    const liters = parseFloat(txLiters);
    if (!liters || liters <= 0) { setTxErr('Enter a valid number of litres.'); return; }
    setTxBusy(true); setTxErr(null);
    try {
      await recordPOLTransaction(
        selectedVId, selectedVehicle?.name ?? selectedVId,
        txType, txFuel, liters, txNote, polData, adminName
      );
      setTxLiters(''); setTxNote(''); setTxOk(true);
      setTimeout(() => setTxOk(false), 3000);
    } catch (e: any) {
      setTxErr(e.message || 'Failed. Please try again.');
    } finally { setTxBusy(false); }
  }

  async function handleAddFuel() {
    if (!selectedVId) return;
    const name   = newFuelName.trim();
    const liters = parseFloat(newFuelLiters);
    if (!name)              { setAddFuelErr('Enter a fuel type name.'); return; }
    if (fuelKeys.includes(name)) { setAddFuelErr(`"${name}" already exists.`); return; }
    if (!liters || liters <= 0) { setAddFuelErr('Enter a starting allocation.'); return; }
    setAddFuelBusy(true); setAddFuelErr(null);
    try {
      await addPOLFuelType(
        selectedVId, selectedVehicle?.name ?? selectedVId, name, liters, adminName
      );
      setNewFuelName(''); setNewFuelLiters(''); setAddFuelOk(true);
      setTimeout(() => setAddFuelOk(false), 3000);
    } catch {
      setAddFuelErr('Failed to add fuel type. Please try again.');
    } finally { setAddFuelBusy(false); }
  }

  async function handleRemoveFuel(fuelName: string) {
    if (!selectedVId) return;
    setDelFuelBusy(true);
    try {
      await removePOLFuelType(
        selectedVId, selectedVehicle?.name ?? selectedVId, fuelName, adminName
      );
      setDelFuelName(null);
    } catch { /* keep dialog open */ }
    finally { setDelFuelBusy(false); }
  }

  if (loading) return (
    <div className="flex items-center justify-center h-40 gap-2 text-gray-400">
      <Spinner/><span className="text-sm">Loading vehicles...</span>
    </div>
  );

  if (vehicles.length === 0) return (
    <div className="card p-12 text-center">
      <p className="text-gray-500 font-medium">No vehicles yet.</p>
      <p className="text-sm text-gray-400 mt-1">Add a vehicle first before tracking POL.</p>
    </div>
  );

  return (
    <div className="space-y-5 max-w-3xl">

      {/* ── Delete fuel type confirm ── */}
      {delFuelName && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Remove fuel type?</h3>
            <p className="text-sm text-gray-600 mb-1 font-medium">"{delFuelName}"</p>
            <p className="text-sm text-gray-500 mb-6">
              Transaction history will be kept but this fuel type will no longer appear in the tracker.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDelFuelName(null)} disabled={delFuelBusy} className="btn-secondary flex-1">
                Cancel
              </button>
              <button onClick={() => handleRemoveFuel(delFuelName)} disabled={delFuelBusy} className="btn-danger flex-1">
                {delFuelBusy ? <Spinner sm/> : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Vehicle switcher ── */}
      <div className="flex gap-2 flex-wrap">
        {vehicles.map(v => (
          <button
            key={v.id}
            onClick={() => setSelectedVId(v.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium border transition
              ${selectedVId === v.id
                ? 'bg-purple-700 text-white border-purple-700'
                : 'border-gray-200 text-gray-600 bg-white hover:border-purple-300 hover:text-purple-700'}`}
          >
            {v.name}
          </button>
        ))}
      </div>

      {polLoading ? (
        <div className="flex items-center justify-center h-24 gap-2 text-gray-400">
          <Spinner/><span className="text-sm">Loading POL data...</span>
        </div>
      ) : (
        <>
          {/* ── Low fuel alert ── */}
          {lowFuels.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex items-center gap-3">
              <svg className="w-5 h-5 text-amber-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
              </svg>
              <p className="text-sm font-semibold text-amber-800">
                {lowFuels.join(' and ')} {lowFuels.length === 1 ? 'is' : 'are'} running low (below {LOW_PCT}%)
              </p>
            </div>
          )}

          {/* ── Fuel balance cards ── */}
          {fuelKeys.length === 0 ? (
            <div className="card p-10 text-center">
              <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"/>
                </svg>
              </div>
              <p className="text-gray-600 font-medium mb-1">No fuel types set up</p>
              <p className="text-sm text-gray-400">
                Add a fuel type below to start tracking POL for {selectedVehicle?.name}.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4">
              {fuelKeys.map(k => {
                const f   = polData!.fuels[k];
                const p   = pct(f.balance, f.allocation);
                const low = p <= LOW_PCT;
                return (
                  <div key={k} className={`card p-5 ${low ? 'border-amber-200 bg-amber-50/30' : ''}`}>
                    <div className="flex items-center justify-between mb-3">
                      <span className={`text-xs font-bold uppercase tracking-wide px-2.5 py-1 rounded-full
                        ${low ? 'bg-amber-100 text-amber-700' : 'bg-purple-100 text-purple-700'}`}>
                        {k}
                      </span>
                      <span className={`text-xs font-semibold ${low ? 'text-amber-600' : 'text-gray-400'}`}>
                        {p}%
                      </span>
                    </div>
                    <div className="mb-1">
                      <span className={`text-3xl font-bold ${low ? 'text-amber-700' : 'text-gray-900'}`}>
                        {f.balance.toLocaleString()}
                      </span>
                      <span className="text-sm text-gray-400 ml-1.5">L</span>
                    </div>
                    <p className="text-xs text-gray-400 mb-3">of {f.allocation.toLocaleString()} L allocated</p>
                    <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden mb-4">
                      <div
                        className={`h-full rounded-full transition-all duration-500
                          ${low ? 'bg-amber-500' : 'bg-purple-600'}`}
                        style={{ width: `${p}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => { setTxFuel(k); setTxType('dispense'); }}
                        className="py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
                      >
                        − Dispense
                      </button>
                      <button
                        onClick={() => { setTxFuel(k); setTxType('add'); }}
                        className="py-1.5 text-xs font-medium rounded-lg border border-purple-200 text-purple-700 bg-purple-50 hover:bg-purple-100 transition"
                      >
                        + Top up
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── Action + Manage grid ── */}
          <div className="grid grid-cols-2 gap-4">

            {/* Dispense / top up form */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-gray-800 mb-1">Dispense or top up</h3>
              <p className="text-xs text-gray-400 mb-4">Record fuel used from allocation, or add a refill.</p>
              {fuelKeys.length === 0 ? (
                <p className="text-sm text-gray-400 italic">Add a fuel type first.</p>
              ) : (
                <div className="space-y-3">
                  {txErr && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{txErr}</div>
                  )}
                  {txOk && (
                    <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700 font-medium">
                      Transaction recorded.
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Fuel type</label>
                    <select value={txFuel} onChange={e => setTxFuel(e.target.value)} className="input-base bg-white">
                      {fuelKeys.map(k => (
                        <option key={k} value={k}>
                          {k} — {polData!.fuels[k].balance.toLocaleString()} L left
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Litres</label>
                      <input
                        type="number" min={0.1} step={0.1}
                        value={txLiters} onChange={e => setTxLiters(e.target.value)}
                        placeholder="e.g. 50" className="input-base"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Action</label>
                      <select
                        value={txType}
                        onChange={e => setTxType(e.target.value as 'add' | 'dispense')}
                        className="input-base bg-white"
                      >
                        <option value="dispense">Dispense</option>
                        <option value="add">Top up</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Note <span className="text-gray-400 font-normal">(optional)</span>
                    </label>
                    <textarea
                      value={txNote} onChange={e => setTxNote(e.target.value)} rows={2}
                      placeholder="e.g. Mission to Davao, Monthly refill…"
                      className="input-base resize-none"
                    />
                  </div>
                  <button
                    onClick={handleTransaction}
                    disabled={txBusy || !txFuel || !txLiters}
                    className="btn-primary w-full py-2.5"
                  >
                    {txBusy ? <><Spinner sm/> Saving...</> : 'Confirm'}
                  </button>
                </div>
              )}
            </div>

            {/* Manage fuel types */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-gray-800 mb-1">Manage fuel types</h3>
              <p className="text-xs text-gray-400 mb-4">Add or remove fuel types for {selectedVehicle?.name}.</p>

              {fuelKeys.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {fuelKeys.map(k => (
                    <span key={k} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-medium">
                      {k}
                      <button
                        onClick={() => setDelFuelName(k)}
                        className="hover:text-red-600 transition"
                        title={`Remove ${k}`}
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
                        </svg>
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {addFuelErr && (
                <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{addFuelErr}</div>
              )}
              {addFuelOk && (
                <div className="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700 font-medium">
                  Fuel type added.
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Fuel name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text" value={newFuelName} maxLength={30}
                    onChange={e => { setNewFuelName(e.target.value); setAddFuelErr(null); }}
                    placeholder="e.g. Diesel, Octane, LPG…" className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Starting allocation (litres) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number" min={1} value={newFuelLiters}
                    onChange={e => setNewFuelLiters(e.target.value)}
                    placeholder="e.g. 300" className="input-base"
                  />
                </div>
                <button
                  onClick={handleAddFuel}
                  disabled={addFuelBusy || !newFuelName.trim() || !newFuelLiters}
                  className="btn-secondary w-full py-2.5"
                >
                  {addFuelBusy ? <><Spinner sm/> Adding...</> : '+ Add fuel type'}
                </button>
              </div>
            </div>
          </div>

          {/* ── Transaction history ── */}
          {history.length > 0 && (
            <div className="card overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <h3 className="text-sm font-semibold text-gray-800">Transaction History</h3>
              </div>
              <div className="divide-y divide-gray-50">
                {history.map(h => {
                  const isAdd = h.type === 'add';
                  return (
                    <div key={h.id} className="flex items-start gap-3 px-6 py-4">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0
                        ${isAdd ? 'bg-green-100' : 'bg-red-100'}`}>
                        <svg
                          className={`w-4 h-4 ${isAdd ? 'text-green-600' : 'text-red-500'}`}
                          fill="none" viewBox="0 0 24 24" stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d={isAdd ? 'M12 4v16m8-8H4' : 'M20 12H4'}/>
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800">
                          {h.fuel} — {isAdd ? 'Allocation added' : 'Fuel dispensed'}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5 truncate">{h.note || 'No note'}</p>
                        <p className="text-xs text-gray-300 mt-0.5">{fmtDate(h.date)}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className={`text-sm font-semibold ${isAdd ? 'text-green-600' : 'text-red-500'}`}>
                          {isAdd ? '+' : '−'}{h.liters.toLocaleString()} L
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">{h.balance.toLocaleString()} L left</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}