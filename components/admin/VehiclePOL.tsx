'use client';
import { useState, useEffect, useRef, useCallback, ChangeEvent, DragEvent } from 'react';
import { useAuth } from '@/lib/firebase/AuthContext';
import { Vehicle, OrgPOL, POLTransaction } from '@/lib/types/inventory';
import {
  subscribeOrgPOL, subscribeVehiclePOLHistory,
  initOrgPOL, addOrgPOLFuelType, removeOrgPOLFuelType,
  topUpOrgPOLFuel, dispenseOrgPOLToVehicle,
} from '@/lib/firebase/firestore';
import { uploadToCloudinary } from '@/lib/cloudinary';
import { exportPOLTransactions } from '@/lib/utils/exportXLSX';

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

// ─── Gas Slip Uploader ────────────────────────────────────────────────────────

interface GasSlipUploaderProps {
  urls: string[];
  onAdd: (url: string) => void;
  onRemove: (index: number) => void;
  required?: boolean;
}

function GasSlipUploader({ urls, onAdd, onRemove, required }: GasSlipUploaderProps) {
  const [uploading,  setUploading]  = useState(false);
  const [progress,   setProgress]   = useState(0);
  const [error,      setError]      = useState<string | null>(null);
  const [dragOver,   setDragOver]   = useState(false);
  const [lightbox,   setLightbox]   = useState<string | null>(null);
  const fileInputRef                = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setUploading(true);
    setProgress(0);
    try {
      const result = await uploadToCloudinary(file, 'receipts', (p) => setProgress(p));
      onAdd(result.url);
    } catch (err: any) {
      setError(err?.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }, [onAdd]);

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    Array.from(e.target.files || []).forEach(f => handleFile(f));
    e.target.value = '';
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    Array.from(e.dataTransfer.files || []).forEach(f => handleFile(f));
  }

  return (
    <div>
      {/* Label */}
      <label className="block text-xs font-medium text-gray-700 mb-1.5">
        Gas slips / delivery documents
        {required ? (
          <span className="text-red-500 font-medium ml-2">* required for dispense</span>
        ) : (
          <span className="text-gray-400 font-normal ml-1">(optional — multiple allowed)</span>
        )}
      </label>

      {/* Document type hints */}
      <div className="flex flex-wrap gap-1.5 mb-2.5">
        {['Gas slip', 'Delivery advice', 'DA number', 'Receipt', 'Purchase order'].map(tag => (
          <span key={tag}
            className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 text-xs font-medium border border-blue-100">
            {tag}
          </span>
        ))}
      </div>

      {/* Uploaded thumbnails */}
      {urls.length > 0 && (
        <div className="grid grid-cols-4 gap-2 mb-3">
          {urls.map((url, i) => (
            <div key={i} className="relative group rounded-xl overflow-hidden bg-gray-100 aspect-square">
              <img
                src={url}
                alt={`Document ${i + 1}`}
                className="w-full h-full object-cover cursor-pointer"
                onClick={() => setLightbox(url)}
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100">
                <button type="button" onClick={() => setLightbox(url)}
                  className="p-1.5 bg-white rounded-lg hover:bg-gray-100 transition" title="View">
                  <svg className="w-3.5 h-3.5 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                  </svg>
                </button>
                <button type="button" onClick={() => onRemove(i)}
                  className="p-1.5 bg-red-600 rounded-lg hover:bg-red-700 transition" title="Remove">
                  <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
                  </svg>
                </button>
              </div>
              <div className="absolute bottom-1 left-1 bg-black/50 text-white text-xs px-1.5 py-0.5 rounded font-mono">
                #{i + 1}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Drop zone */}
      <div
        onDrop={onDrop}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onClick={() => !uploading && fileInputRef.current?.click()}
        role="button" aria-label="Upload gas slip or document" tabIndex={0}
        onKeyDown={e => e.key === 'Enter' && fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-xl transition cursor-pointer p-3
          ${dragOver ? 'border-blue-500 bg-blue-50'
            : uploading ? 'border-gray-300 bg-gray-50 cursor-not-allowed'
            : 'border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50/40'}`}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-2 py-1">
            <Spinner />
            <div className="w-full max-w-[140px]">
              <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full transition-all duration-200" style={{ width: `${progress}%` }}/>
              </div>
              <p className="text-xs text-gray-500 text-center mt-1">Uploading {progress}%…</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${dragOver ? 'bg-blue-100' : 'bg-gray-100'}`}>
              <svg className={`w-4 h-4 ${dragOver ? 'text-blue-500' : 'text-gray-400'}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
              </svg>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-600">
                <span className="text-blue-600">Click to attach</span> or drag & drop
              </p>
              <p className="text-xs text-gray-400">Gas slips, DA, receipts — JPEG, PNG, PDF</p>
            </div>
          </div>
        )}
      </div>

      <input ref={fileInputRef} type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        multiple className="hidden" onChange={onInputChange} disabled={uploading}/>

      {error && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-red-600">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd"/>
          </svg>
          {error}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4 cursor-zoom-out"
          onClick={() => setLightbox(null)}>
          <div className="relative max-w-2xl w-full" onClick={e => e.stopPropagation()}>
            <img src={lightbox} alt="Document" className="w-full max-h-[80vh] object-contain rounded-xl shadow-2xl"/>
            <button onClick={() => setLightbox(null)}
              className="absolute top-3 right-3 w-8 h-8 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center transition">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── HistoryEntry ─────────────────────────────────────────────────────────────

function HistoryEntry({ h }: { h: POLTransaction }) {
  const isAdd      = h.type === 'add';
  const docUrls    = h.documentUrls ?? [];
  const daNumber   = h.daNumber     ?? '';
  const slipNumber = h.slipNumber   ?? '';

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  function prev() { setLightboxIdx(i => i === null ? null : (i - 1 + docUrls.length) % docUrls.length); }
  function next() { setLightboxIdx(i => i === null ? null : (i + 1) % docUrls.length); }

  useEffect(() => {
    if (lightboxIdx === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape')     setLightboxIdx(null);
      if (e.key === 'ArrowLeft')  prev();
      if (e.key === 'ArrowRight') next();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, docUrls.length]);

  return (
    <>
      <div className="flex items-start gap-3 px-6 py-4">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0
          ${isAdd ? 'bg-green-100' : 'bg-red-100'}`}>
          <svg className={`w-4 h-4 ${isAdd ? 'text-green-600' : 'text-red-500'}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d={isAdd ? 'M12 4v16m8-8H4' : 'M20 12H4'}/>
          </svg>
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800">
            {h.fuel} — {isAdd ? 'Allocation added' : 'Fuel dispensed'}
          </p>
          <p className="text-xs text-gray-400 mt-0.5 truncate">{h.note || 'No note'}</p>

          {(daNumber || slipNumber) && (
            <div className="flex gap-2 mt-1 flex-wrap">
              {daNumber && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-xs font-mono">
                  DA {daNumber}
                </span>
              )}
              {slipNumber && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-100 text-gray-600 text-xs font-mono">
                  Slip {slipNumber}
                </span>
              )}
            </div>
          )}

          {docUrls.length > 0 && (
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {docUrls.slice(0, 4).map((url, idx) => (
                <button key={idx} type="button" onClick={() => setLightboxIdx(idx)}
                  className="w-9 h-9 rounded-lg overflow-hidden ring-1 ring-gray-200 hover:ring-blue-400 transition block focus:outline-none focus:ring-2 focus:ring-blue-500"
                  title={`View document ${idx + 1} of ${docUrls.length}`}>
                  <img src={url} alt={`Doc ${idx + 1}`} className="w-full h-full object-cover"/>
                </button>
              ))}
              {docUrls.length > 4 && (
                <button type="button" onClick={() => setLightboxIdx(4)}
                  className="w-9 h-9 rounded-lg bg-gray-100 hover:bg-blue-50 flex items-center justify-center text-xs font-medium text-gray-500 hover:text-blue-600 ring-1 ring-gray-200 hover:ring-blue-400 transition focus:outline-none"
                  title={`View all ${docUrls.length} documents`}>
                  +{docUrls.length - 4}
                </button>
              )}
            </div>
          )}

          <p className="text-xs text-gray-300 mt-1">{fmtDate(h.date)}</p>
        </div>

        <div className="text-right flex-shrink-0">
          <p className={`text-sm font-semibold ${isAdd ? 'text-green-600' : 'text-red-500'}`}>
            {isAdd ? '+' : '−'}{h.liters.toLocaleString()} L
          </p>
          {/* Show the org pool balance after this transaction */}
          <p className="text-xs text-gray-400 mt-0.5">{h.balance.toLocaleString()} L left</p>
        </div>
      </div>

      {lightboxIdx !== null && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[60] p-4 cursor-zoom-out"
          onClick={() => setLightboxIdx(null)}>
          <div className="relative w-full max-w-3xl flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="bg-gray-900 text-white px-4 py-3 rounded-t-xl flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
                <span className="text-sm font-semibold truncate">
                  {h.fuel} — {isAdd ? 'Allocation' : 'Dispense'} document {lightboxIdx + 1} of {docUrls.length}
                </span>
                {daNumber && (
                  <span className="text-xs bg-blue-700 text-white px-2 py-0.5 rounded-full font-mono flex-shrink-0">
                    DA {daNumber}
                  </span>
                )}
                {slipNumber && (
                  <span className="text-xs bg-gray-600 text-white px-2 py-0.5 rounded-full font-mono flex-shrink-0">
                    Slip {slipNumber}
                  </span>
                )}
              </div>
              <button onClick={() => setLightboxIdx(null)}
                className="w-7 h-7 bg-gray-700 hover:bg-gray-600 rounded-lg flex items-center justify-center transition flex-shrink-0 ml-3"
                aria-label="Close">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>
            <div className="relative bg-gray-900 rounded-b-xl overflow-hidden">
              <img src={docUrls[lightboxIdx]} alt={`Document ${lightboxIdx + 1}`}
                className="w-full max-h-[75vh] object-contain"/>
              {docUrls.length > 1 && (
                <>
                  <button onClick={prev}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 rounded-full flex items-center justify-center transition"
                    aria-label="Previous document">
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/>
                    </svg>
                  </button>
                  <button onClick={next}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 rounded-full flex items-center justify-center transition"
                    aria-label="Next document">
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7"/>
                    </svg>
                  </button>
                </>
              )}
            </div>
            {docUrls.length > 1 && (
              <div className="flex items-center gap-1.5 justify-center mt-3">
                {docUrls.map((_, i) => (
                  <button key={i} onClick={() => setLightboxIdx(i)}
                    aria-label={`Go to document ${i + 1}`}
                    className={`rounded-full transition-all duration-200 ${
                      i === lightboxIdx ? 'w-4 h-2.5 bg-white' : 'w-2.5 h-2.5 bg-white/40 hover:bg-white/70'
                    }`}/>
                ))}
              </div>
            )}
            {docUrls.length > 2 && (
              <div className="flex gap-2 justify-center mt-3 flex-wrap">
                {docUrls.map((url, i) => (
                  <button key={i} type="button" onClick={() => setLightboxIdx(i)}
                    className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition flex-shrink-0 ${
                      i === lightboxIdx ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'
                    }`} title={`Document ${i + 1}`}>
                    <img src={url} alt={`Thumb ${i + 1}`} className="w-full h-full object-cover"/>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  vehicles:          Vehicle[];
  loading:           boolean;
  initialVehicleId?: string | null;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function VehiclePOLComponent({ vehicles, loading, initialVehicleId }: Props) {
  const { user } = useAuth();
  const adminName = user?.displayName || user?.email || 'Admin';

  const [selectedVId, setSelectedVId] = useState<string | null>(
    initialVehicleId ?? (vehicles[0]?.id ?? null)
  );

  // ── Org pool (shared across all vehicles) ─────────────────────────────────
  // Fuel balances come from orgPOL/default, NOT per vehicle.
  const [polData,    setPolData]    = useState<OrgPOL>({ fuels: {} });
  // History is per-vehicle — only dispenses for the selected vehicle.
  const [history,    setHistory]    = useState<POLTransaction[]>([]);
  const [polLoading, setPolLoading] = useState(true);

  // ── Transaction form ──────────────────────────────────────────────────────
  const [txFuel,    setTxFuel]    = useState('');
  const [txLiters,  setTxLiters]  = useState('');
  const [txType,    setTxType]    = useState<'add' | 'dispense'>('dispense');
  const [txNote,    setTxNote]    = useState('');
  const [txDaNo,    setTxDaNo]    = useState('');
  const [txSlipNo,  setTxSlipNo]  = useState('');
  const [txDocUrls, setTxDocUrls] = useState<string[]>([]);
  const [txBusy,    setTxBusy]    = useState(false);
  const [txErr,     setTxErr]     = useState<string | null>(null);
  const [txOk,      setTxOk]      = useState(false);

  // ── Add fuel type form ────────────────────────────────────────────────────
  const [newFuelName,   setNewFuelName]   = useState('');
  const [newFuelLiters, setNewFuelLiters] = useState('');
  const [addFuelBusy,   setAddFuelBusy]   = useState(false);
  const [addFuelErr,    setAddFuelErr]    = useState<string | null>(null);
  const [addFuelOk,     setAddFuelOk]     = useState(false);
  const [delFuelName,   setDelFuelName]   = useState<string | null>(null);
  const [delFuelBusy,   setDelFuelBusy]   = useState(false);

  // ── Sync initialVehicleId ─────────────────────────────────────────────────
  useEffect(() => {
    if (initialVehicleId) setSelectedVId(initialVehicleId);
  }, [initialVehicleId]);

  // ── Subscribe to ORG pool (single shared pool) ────────────────────────────
  // Previously subscribed to vehiclePOL/{vehicleId} — now subscribes to
  // orgPOL/default so all vehicles read from the same fuel balance.
  useEffect(() => {
    setPolLoading(true);
    initOrgPOL().catch(e => console.warn('initOrgPOL:', e));
    const unsub = subscribeOrgPOL(data => {
      setPolData(data);
      setPolLoading(false);
    });
    return () => unsub();
  }, []); // ← no selectedVId dependency — org pool is global

  // ── Subscribe to per-vehicle history ─────────────────────────────────────
  // History is still per-vehicle so you can see what each vehicle drew.
  useEffect(() => {
    if (!selectedVId) { setHistory([]); return; }
    const unsub = subscribeVehiclePOLHistory(selectedVId, setHistory);
    return () => unsub();
  }, [selectedVId]);

  // ── Auto-select first fuel type ───────────────────────────────────────────
  useEffect(() => {
    const keys = Object.keys(polData?.fuels ?? {});
    if (keys.length > 0 && !keys.includes(txFuel)) setTxFuel(keys[0]);
    if (keys.length === 0) setTxFuel('');
  }, [polData]);

  const selectedVehicle = vehicles.find(v => v.id === selectedVId) ?? null;
  const fuelKeys        = Object.keys(polData?.fuels ?? {});
  const lowFuels        = fuelKeys.filter(k => {
    const f = polData.fuels[k];
    return pct(f.balance, f.allocation) <= LOW_PCT;
  });

  // ── Reset dispense-only fields when switching to top-up ──────────────────
  function handleTxTypeChange(val: 'add' | 'dispense') {
    setTxType(val);
    if (val === 'add') {
      setTxDaNo('');
      setTxSlipNo('');
      setTxDocUrls([]);
    }
  }

  // ── Submit transaction ────────────────────────────────────────────────────
  // Dispense draws from the shared org pool and logs to per-vehicle history.
  // Top-up replenishes the shared org pool (no vehicle needed).
  async function handleTransaction() {
    if (!txFuel) return;
    const liters = parseFloat(txLiters);
    if (!liters || liters <= 0) { setTxErr('Enter a valid number of litres.'); return; }

    if (txType === 'dispense') {
      if (!selectedVId) { setTxErr('Select a vehicle to dispense to.'); return; }
      const balance = polData.fuels[txFuel]?.balance ?? 0;
      if (liters > balance) {
        setTxErr(`Cannot dispense ${liters} L — only ${balance.toLocaleString()} L remaining in the org pool.`);
        return;
      }
    }

    setTxBusy(true); setTxErr(null);
    try {
      if (txType === 'dispense') {
        await dispenseOrgPOLToVehicle(
          selectedVId!,
          selectedVehicle?.name ?? selectedVId!,
          txFuel,
          liters,
          txNote,
          polData,
          adminName,
          txSlipNo  || undefined,
          txDocUrls.length > 0 ? txDocUrls : undefined,
          txDaNo    || undefined,
        );
      } else {
        // Top-up replenishes the shared org pool
        await topUpOrgPOLFuel(
          txFuel,
          liters,
          txNote,
          '',       // quarter — left blank from quick top-up; use manage panel for full allocations
          polData,
          adminName,
        );
      }
      setTxLiters('');
      setTxNote('');
      setTxDaNo('');
      setTxSlipNo('');
      setTxDocUrls([]);
      setTxOk(true);
      setTimeout(() => setTxOk(false), 3000);
    } catch (e: any) {
      setTxErr(e.message || 'Failed. Please try again.');
    } finally {
      setTxBusy(false);
    }
  }

  // ── Add fuel type ─────────────────────────────────────────────────────────
  // Adds a new fuel type to the shared org pool.
  async function handleAddFuel() {
    const name   = newFuelName.trim();
    const liters = parseFloat(newFuelLiters);
    if (!name)                   { setAddFuelErr('Enter a fuel type name.'); return; }
    if (fuelKeys.includes(name)) { setAddFuelErr(`"${name}" already exists.`); return; }
    if (!liters || liters <= 0)  { setAddFuelErr('Enter a starting allocation.'); return; }
    setAddFuelBusy(true); setAddFuelErr(null);
    try {
      await addOrgPOLFuelType(name, liters, '', adminName);
      setNewFuelName(''); setNewFuelLiters('');
      setAddFuelOk(true);
      setTimeout(() => setAddFuelOk(false), 3000);
    } catch (e: any) {
      setAddFuelErr(e.message || 'Failed to add fuel type. Please try again.');
    } finally {
      setAddFuelBusy(false);
    }
  }

  // ── Remove fuel type ──────────────────────────────────────────────────────
  async function handleRemoveFuel(fuelName: string) {
    setDelFuelBusy(true);
    try {
      await removeOrgPOLFuelType(fuelName, adminName);
      setDelFuelName(null);
    } catch { /* keep dialog open */ }
    finally { setDelFuelBusy(false); }
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  if (loading) return (
    <div className="flex items-center justify-center h-40 gap-2 text-gray-400">
      <Spinner/><span className="text-sm">Loading vehicles…</span>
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
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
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
      {/* Switching vehicle only changes which vehicle's history is shown below.
          The fuel balance cards above always reflect the shared org pool. */}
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
          <Spinner/><span className="text-sm">Loading POL data…</span>
        </div>
      ) : (
        <>
          {/* ── Org pool notice ── */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex items-center gap-3">
            <svg className="w-4 h-4 text-blue-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"/>
            </svg>
            <p className="text-xs text-blue-700">
              Fuel balances below are the <strong>organisation's shared pool</strong>. All vehicles draw from this allocation. Select a vehicle above to see its individual dispense history.
            </p>
          </div>

          {/* ── Low fuel alert ── */}
          {lowFuels.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex items-center gap-3">
              <svg className="w-5 h-5 text-amber-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd"
                  d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"/>
              </svg>
              <p className="text-sm font-semibold text-amber-800">
                {lowFuels.join(' and ')} {lowFuels.length === 1 ? 'is' : 'are'} running low (below {LOW_PCT}% of org allocation)
              </p>
            </div>
          )}

          {/* ── Fuel balance cards ── */}
          {fuelKeys.length === 0 ? (
            <div className="card p-10 text-center">
              <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"/>
                </svg>
              </div>
              <p className="text-gray-600 font-medium mb-1">No fuel types in the org pool</p>
              <p className="text-sm text-gray-400">
                Add a fuel type below to start tracking POL.
              </p>
            </div>
          ) : (
            <div className={`grid gap-4 ${fuelKeys.length === 1 ? 'grid-cols-1' : fuelKeys.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {fuelKeys.map(k => {
                const f   = polData.fuels[k];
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
                        className={`h-full rounded-full transition-all duration-500 ${low ? 'bg-amber-500' : 'bg-purple-600'}`}
                        style={{ width: `${p}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => { setTxFuel(k); setTxType('dispense'); }}
                        className="py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition">
                        − Dispense
                      </button>
                      <button onClick={() => { setTxFuel(k); setTxType('add'); }}
                        className="py-1.5 text-xs font-medium rounded-lg border border-purple-200 text-purple-700 bg-purple-50 hover:bg-purple-100 transition">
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

            {/* ── Dispense / top up form ── */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-gray-800 mb-1">
                {txType === 'dispense' ? 'Dispense fuel' : 'Top up allocation'}
              </h3>
              <p className="text-xs text-gray-400 mb-4">
                {txType === 'dispense'
                  ? `Draw from the org pool for ${selectedVehicle?.name ?? 'the selected vehicle'}. Attach gas slips or delivery documents.`
                  : 'Add a government allocation refill to the org pool.'}
              </p>

              {fuelKeys.length === 0 ? (
                <p className="text-sm text-gray-400 italic">Add a fuel type first.</p>
              ) : (
                <div className="space-y-3">
                  {txErr && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{txErr}</div>
                  )}
                  {txOk && (
                    <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700 font-medium">
                      Transaction recorded successfully.
                    </div>
                  )}

                  {/* Vehicle — only needed for dispense. Kept in sync with the
                      switcher above: picking a vehicle here also updates the
                      switcher, and vice versa, since both read/write selectedVId. */}
                  {txType === 'dispense' && (
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Vehicle <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={selectedVId ?? ''}
                        onChange={e => setSelectedVId(e.target.value || null)}
                        className="input-base bg-white"
                      >
                        <option value="">Select vehicle</option>
                        {vehicles.map(v => (
                          <option key={v.id} value={v.id}>{v.name} — {v.plateNumber}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Fuel type */}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Fuel type</label>
                    <select value={txFuel} onChange={e => setTxFuel(e.target.value)} className="input-base bg-white">
                      {fuelKeys.map(k => (
                        <option key={k} value={k}>
                          {k} — {polData.fuels[k].balance.toLocaleString()} L left
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Litres + Action */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Litres</label>
                      <input type="number" min={0.1} step={0.1}
                        value={txLiters} onChange={e => setTxLiters(e.target.value)}
                        placeholder="e.g. 50" className="input-base"/>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Action</label>
                      <select value={txType}
                        onChange={e => handleTxTypeChange(e.target.value as 'add' | 'dispense')}
                        className="input-base bg-white">
                        <option value="dispense">Dispense</option>
                        <option value="add">Top up</option>
                      </select>
                    </div>
                  </div>

                  {/* ── Dispense-only fields ── */}
                  {txType === 'dispense' && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            DA number
                            <span className="text-gray-400 font-normal ml-1">(optional)</span>
                          </label>
                          <input type="text" value={txDaNo} onChange={e => setTxDaNo(e.target.value)}
                            placeholder="e.g. DA-2024-001" className="input-base font-mono text-xs"/>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Slip number
                            <span className="text-gray-400 font-normal ml-1">(optional)</span>
                          </label>
                          <input type="text" value={txSlipNo} onChange={e => setTxSlipNo(e.target.value)}
                            placeholder="e.g. GS-0042" className="input-base font-mono text-xs"/>
                        </div>
                      </div>

                      <GasSlipUploader
                        urls={txDocUrls}
                        onAdd={url => setTxDocUrls(prev => [...prev, url])}
                        onRemove={idx => setTxDocUrls(prev => prev.filter((_, i) => i !== idx))}
                        required={txType === 'dispense'}
                      />
                    </>
                  )}

                  {/* Note */}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Note <span className="text-gray-400 font-normal">(optional)</span>
                    </label>
                    <textarea value={txNote} onChange={e => setTxNote(e.target.value)} rows={2}
                      placeholder={txType === 'dispense'
                        ? 'e.g. Mission to Davao, routine patrol…'
                        : 'e.g. Q2 2024 government allocation — Petron Buhangin'}
                      className="input-base resize-none"/>
                  </div>

                  <button onClick={handleTransaction}
                    disabled={txBusy || !txFuel || !txLiters}
                    className="btn-primary w-full py-2.5">
                    {txBusy ? <><Spinner sm/> Saving…</> : 'Confirm'}
                  </button>
                </div>
              )}
            </div>

            {/* ── Manage fuel types ── */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-gray-800 mb-1">Manage fuel types</h3>
              <p className="text-xs text-gray-400 mb-4">
                Add or remove fuel types from the <strong>organisation's shared pool</strong>. Changes apply to all vehicles.
              </p>

              {fuelKeys.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {fuelKeys.map(k => (
                    <span key={k} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-medium">
                      {k}
                      <button onClick={() => setDelFuelName(k)}
                        className="hover:text-red-600 transition" title={`Remove ${k}`}>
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
                  Fuel type added to org pool.
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Fuel name <span className="text-red-500">*</span>
                  </label>
                  <input type="text" value={newFuelName} maxLength={30}
                    onChange={e => { setNewFuelName(e.target.value); setAddFuelErr(null); }}
                    placeholder="e.g. Diesel, Octane, LPG…" className="input-base"/>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Starting allocation (litres) <span className="text-red-500">*</span>
                  </label>
                  <input type="number" min={1} value={newFuelLiters}
                    onChange={e => setNewFuelLiters(e.target.value)}
                    placeholder="e.g. 300" className="input-base"/>
                </div>
                <button onClick={handleAddFuel}
                  disabled={addFuelBusy || !newFuelName.trim() || !newFuelLiters}
                  className="btn-secondary w-full py-2.5">
                  {addFuelBusy ? <><Spinner sm/> Adding…</> : '+ Add fuel type'}
                </button>
              </div>
            </div>
          </div>

          {/* ── Transaction history ── */}
          {/* Shows only the selected vehicle's dispense history, not the full org history. */}
          {history.length > 0 && (
            <div className="card overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-800">
                  {selectedVehicle?.name ?? 'Vehicle'} — Transaction History
                  <span className="ml-2 text-xs text-gray-400 font-normal">{history.length} records</span>
                </h3>
                <button
                  onClick={() => exportPOLTransactions(history, selectedVehicle?.name)}
                  className="btn-secondary flex items-center gap-2 text-sm"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
                  </svg>
                  Export XLSX
                </button>
              </div>
              <div className="divide-y divide-gray-50">
                {history.map(h => (
                  <HistoryEntry key={h.id} h={h}/>
                ))}
              </div>
            </div>
          )}

          {/* Empty history state */}
          {history.length === 0 && fuelKeys.length > 0 && selectedVehicle && (
            <div className="card px-6 py-8 text-center">
              <p className="text-sm text-gray-400">
                No dispense history for <strong>{selectedVehicle.name}</strong> yet.
              </p>
              <p className="text-xs text-gray-300 mt-1">Dispenses made for this vehicle will appear here.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}