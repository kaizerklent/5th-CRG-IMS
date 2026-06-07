'use client';
import * as XLSX from 'xlsx';
import { useState, useEffect } from 'react';
import { BorrowRequest } from '@/lib/types/inventory';
import { useSystemSettings } from '@/lib/hooks/useSystemSettings';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const tsToDate = (ts: any): Date =>
  ts?.toDate ? ts.toDate() : new Date(ts);

const fmtDate = (ts: any) => ts ? tsToDate(ts).toISOString().split('T')[0] : '—';

const monthLabel = (ts: any) => ts
  ? tsToDate(ts).toLocaleString('default', { month: 'long', year: 'numeric' })
  : '';

const condBadge = (c: string | null) => {
  if (!c) return <span className="text-gray-400">—</span>;
  const m: Record<string, string> = {
    Good:    'bg-green-100 text-green-700',
    Fair:    'bg-yellow-100 text-yellow-700',
    Damaged: 'bg-red-100 text-red-700',
  };
  return (
    <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${m[c] || 'bg-gray-100 text-gray-700'}`}>
      {c}
    </span>
  );
};

function Spinner() {
  return (
    <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
    </svg>
  );
}

// ─── Resolve damage photo URLs ────────────────────────────────────────────────

function resolvePhotos(req: BorrowRequest): string[] {
  const multi = (req as any).damagePhotoUrls;
  if (Array.isArray(multi) && multi.length > 0) return multi;
  if (req.damagePhotoUrl) return [req.damagePhotoUrl];
  return [];
}

// ─── Verified Badge ───────────────────────────────────────────────────────────

/**
 * Shows how the return was verified:
 * - Serial verified   → green badge (verifiedSerialNumbers has entries)
 * - Checklist verified → blue badge (verificationChecklist === true)
 * - Not verified      → gray dash  (quick return from dashboard)
 */
function VerifiedBadge({ req }: { req: BorrowRequest }) {
  const hasSerial    = Array.isArray(req.verifiedSerialNumbers) && req.verifiedSerialNumbers.length > 0;
  const hasChecklist = req.verificationChecklist === true;
  const hasPhoto     = Array.isArray(req.verificationPhotoUrls) && req.verificationPhotoUrls.length > 0;

  if (hasSerial) {
    return (
      <div className="flex flex-col gap-1">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700 whitespace-nowrap">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
          </svg>
          Serial Verified
        </span>
        {hasPhoto && (
          <span className="inline-flex items-center gap-1 text-xs text-gray-400">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
            </svg>
            {req.verificationPhotoUrls!.length} photo{req.verificationPhotoUrls!.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>
    );
  }

  if (hasChecklist) {
    return (
      <div className="flex flex-col gap-1">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700 whitespace-nowrap">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
          </svg>
          Checklist Verified
        </span>
        {hasPhoto && (
          <span className="inline-flex items-center gap-1 text-xs text-gray-400">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
            </svg>
            {req.verificationPhotoUrls!.length} photo{req.verificationPhotoUrls!.length !== 1 ? 's' : ''}
          </span>
        )}
      </div>
    );
  }

  // Quick return — no verification
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-400 whitespace-nowrap">
      <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z"/>
      </svg>
      Quick Return
    </span>
  );
}

// ─── Damage Photo Lightbox ────────────────────────────────────────────────────

interface LightboxProps {
  urls: string[];
  startIndex: number;
  itemNames: string;
  onClose: () => void;
}

function DamageLightbox({ urls, startIndex, itemNames, onClose }: LightboxProps) {
  const [idx, setIdx] = useState(startIndex);

  function prev() { setIdx(i => (i - 1 + urls.length) % urls.length); }
  function next() { setIdx(i => (i + 1) % urls.length); }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape')      onClose();
      if (e.key === 'ArrowLeft')   prev();
      if (e.key === 'ArrowRight')  next();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [urls.length]);

  return (
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4"
      onClick={onClose}>
      <div className="relative w-full max-w-2xl flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="bg-red-600 text-white px-4 py-3 rounded-t-xl flex items-center gap-3">
          <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
          </svg>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold">Damage Photo{urls.length > 1 ? 's' : ''}</p>
            <p className="text-xs text-red-200 truncate">{itemNames}</p>
          </div>
          {urls.length > 1 && (
            <span className="text-xs text-red-200 font-medium flex-shrink-0">{idx + 1} / {urls.length}</span>
          )}
          <button onClick={onClose}
            className="w-7 h-7 bg-red-700 hover:bg-red-800 rounded-lg flex items-center justify-center transition flex-shrink-0">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <div className="relative bg-gray-900 rounded-b-xl overflow-hidden">
          <img src={urls[idx]} alt={`Damage photo ${idx + 1}`} className="w-full max-h-[72vh] object-contain"/>
          {urls.length > 1 && (
            <>
              <button onClick={prev} className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 rounded-full flex items-center justify-center transition">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/>
                </svg>
              </button>
              <button onClick={next} className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 rounded-full flex items-center justify-center transition">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7"/>
                </svg>
              </button>
            </>
          )}
        </div>
        {urls.length > 1 && (
          <div className="flex items-center gap-1.5 justify-center mt-3">
            {urls.map((_, i) => (
              <button key={i} onClick={() => setIdx(i)}
                className={`rounded-full transition-all duration-200 ${i === idx ? 'w-4 h-2.5 bg-red-400' : 'w-2.5 h-2.5 bg-white/40 hover:bg-white/70'}`}/>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Inline Damage Photo Carousel Cell ───────────────────────────────────────

function DamagePhotosCell({ req }: { req: BorrowRequest }) {
  const photos    = resolvePhotos(req);
  const itemNames = req.items.map(i => i.itemName).join(', ');
  const [idx, setIdx]               = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (photos.length === 0) return <span className="text-gray-300 text-xs">—</span>;

  const prev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIdx(i => (i - 1 + photos.length) % photos.length);
  };
  const next = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIdx(i => (i + 1) % photos.length);
  };

  return (
    <>
      <div className="flex flex-col items-start gap-1.5" style={{ minWidth: 80 }}>
        <div className="relative group w-16 h-16 flex-shrink-0">
          <button onClick={() => setLightboxOpen(true)}
            className="w-full h-full block rounded-xl overflow-hidden ring-2 ring-red-200 hover:ring-red-400 transition focus:outline-none"
            title="Click to view full size">
            <img src={photos[idx]} alt={`Damage ${idx + 1}`} className="w-full h-full object-cover"/>
          </button>
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center pointer-events-none z-10">
            <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
            </svg>
          </span>
          {photos.length > 1 && (
            <>
              <button onClick={prev}
                className="absolute left-0.5 top-1/2 -translate-y-1/2 w-5 h-5 bg-black/60 hover:bg-black/80 rounded-full flex items-center justify-center transition opacity-0 group-hover:opacity-100 z-10">
                <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7"/>
                </svg>
              </button>
              <button onClick={next}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 w-5 h-5 bg-black/60 hover:bg-black/80 rounded-full flex items-center justify-center transition opacity-0 group-hover:opacity-100 z-10">
                <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7"/>
                </svg>
              </button>
            </>
          )}
        </div>
        {photos.length > 1 && (
          <div className="flex items-center gap-1 justify-center w-16">
            {photos.map((_, i) => (
              <button key={i} onClick={e => { e.stopPropagation(); setIdx(i); }}
                className={`rounded-full transition-all duration-200 flex-shrink-0
                  ${i === idx ? 'w-3 h-2 bg-red-500' : 'w-2 h-2 bg-gray-300 hover:bg-red-300'}`}/>
            ))}
          </div>
        )}
        {photos.length > 1 && (
          <span className="text-xs text-gray-400 leading-none">{idx + 1}/{photos.length} photos</span>
        )}
      </div>
      {lightboxOpen && (
        <DamageLightbox
          urls={photos} startIndex={idx} itemNames={itemNames}
          onClose={() => setLightboxOpen(false)}/>
      )}
    </>
  );
}

function ReturnDetailModal({ req, onClose }: { req: BorrowRequest; onClose: () => void }) {
  const photos = resolvePhotos(req);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const hasSerial    = Array.isArray(req.verifiedSerialNumbers) && req.verifiedSerialNumbers.length > 0;
  const hasChecklist = req.verificationChecklist === true;
  const hasVerifyPhotos = Array.isArray(req.verificationPhotoUrls) && req.verificationPhotoUrls.length > 0;

  const returnedBy = (req as any).returnedBy as string | null;

  function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
    return (
      <div className="bg-gray-50 rounded-lg px-3 py-2.5">
        <p className="text-xs text-gray-500 mb-0.5">{label}</p>
        <p className={`text-sm font-medium text-gray-800 break-all ${mono ? 'font-mono text-xs' : ''}`}>
          {value || '—'}
        </p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h3 className="text-lg font-semibold text-gray-800">Return Details</h3>
            <p className="text-xs text-gray-400 mt-0.5">{req.items.map(i => i.itemName).join(', ')}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
            <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">

          {/* Borrower info */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Borrower</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Borrower Name"  value={req.borrowerName}/>
              <Field label="Department"     value={req.borrowerDepartment}/>
              <Field label="Contact"        value={req.borrowerContact}/>
              <Field label="Returned By"    value={returnedBy || `Same as borrower (${req.borrowerName})`}/>
            </div>
          </div>

          {/* Items */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Items ({req.items.length})
            </p>
            <div className="space-y-2">
              {req.items.map((item, i) => (
                <div key={i} className="bg-gray-50 rounded-lg px-3 py-2.5 flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-purple-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg className="w-3.5 h-3.5 text-purple-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800">{item.itemName}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {item.inventoryNumber ? `Inv: ${item.inventoryNumber}` : 'No inv. no.'}
                      {item.serialNumber ? ` · SN: ${item.serialNumber}` : ''}
                      {item.quantity > 1 ? ` · Qty: ${item.quantity}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dates */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Dates</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Borrow Date"  value={req.borrowDate}/>
              <Field label="Due Date"     value={req.returnDate || 'Not set'}/>
              <Field label="Returned At"  value={fmtDate(req.returnedAt)}/>
              <Field label="Condition"    value={req.returnCondition || '—'}/>
            </div>
          </div>

          {/* Verification */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Verification</p>
            <div className={`rounded-xl border px-4 py-3 flex items-start gap-3
              ${hasSerial ? 'bg-green-50 border-green-200'
                : hasChecklist ? 'bg-blue-50 border-blue-200'
                : 'bg-gray-50 border-gray-200'}`}>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0
                ${hasSerial ? 'bg-green-100' : hasChecklist ? 'bg-blue-100' : 'bg-gray-100'}`}>
                <svg className={`w-4 h-4 ${hasSerial ? 'text-green-600' : hasChecklist ? 'text-blue-600' : 'text-gray-400'}`}
                  fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
                </svg>
              </div>
              <div>
                <p className={`text-sm font-semibold
                  ${hasSerial ? 'text-green-800' : hasChecklist ? 'text-blue-800' : 'text-gray-600'}`}>
                  {hasSerial ? 'Serial Number Verified' : hasChecklist ? 'Checklist Verified' : 'Quick Return (no verification)'}
                </p>
                {hasSerial && req.verifiedSerialNumbers!.length > 0 && (
                  <p className="text-xs text-green-600 mt-0.5 font-mono">
                    {req.verifiedSerialNumbers!.join(', ')}
                  </p>
                )}
                {hasVerifyPhotos && (
                  <p className="text-xs text-gray-500 mt-1">
                    {req.verificationPhotoUrls!.length} verification photo{req.verificationPhotoUrls!.length !== 1 ? 's' : ''} attached
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Return notes */}
          {req.returnNotes && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Return Notes</p>
              <div className="bg-gray-50 rounded-lg px-3 py-2.5">
                <p className="text-sm text-gray-800">{req.returnNotes}</p>
              </div>
            </div>
          )}

          {/* Damage photos */}
          {photos.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Damage Photos ({photos.length})
              </p>
              <div className="grid grid-cols-3 gap-2">
                {photos.map((url, i) => (
                  <div key={i} className="relative group aspect-square rounded-xl overflow-hidden bg-gray-100 ring-2 ring-red-200">
                    <img src={url} alt={`Damage ${i + 1}`} className="w-full h-full object-cover cursor-pointer"
                      onClick={() => { setPhotoIdx(i); setLightboxOpen(true); }}/>
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                      </svg>
                    </div>
                    <div className="absolute bottom-1 left-1 bg-black/50 text-white text-xs px-1.5 py-0.5 rounded-md pointer-events-none">
                      #{i + 1}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex-shrink-0">
          <button onClick={onClose} className="btn-secondary w-full">Close</button>
        </div>
      </div>

      {/* Lightbox */}
      {lightboxOpen && photos.length > 0 && (
        <DamageLightbox
          urls={photos}
          startIndex={photoIdx}
          itemNames={req.items.map(i => i.itemName).join(', ')}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
}


// ─── Main ReturnedTab ─────────────────────────────────────────────────────────

interface ReturnedTabProps {
  requests: BorrowRequest[];
  loading: boolean;
}

export default function ReturnedTab({ requests, loading }: ReturnedTabProps) {
  const settings = useSystemSettings();
  const PER_PAGE = settings.itemsPerPage;

  const [monthFilter, setMonth] = useState('All');
  const [condFilter, setCond]   = useState<'All' | 'Good' | 'Fair' | 'Damaged'>('All');
  const [verifyFilter, setVerifyFilter] = useState<'All' | 'serial' | 'checklist' | 'quick'>('All'); // ← NEW
  const [page, setPage]         = useState(1);
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
  const [detailReq, setDetailReq] = useState<BorrowRequest | null>(null);

  const months = ['All', ...Array.from(new Set(
    requests.filter(r => r.returnedAt).map(r => monthLabel(r.returnedAt))
  ))];

  const filtered = requests.filter(r => {
    const matchMonth = monthFilter === 'All' ||
      (r.returnedAt && monthLabel(r.returnedAt) === monthFilter);
    const matchCond = condFilter === 'All' || r.returnCondition === condFilter;

    // ── Verification filter ── NEW ──────────────────────────────────────────
    let matchVerify = true;
    if (verifyFilter === 'serial') {
      matchVerify = Array.isArray(r.verifiedSerialNumbers) && r.verifiedSerialNumbers.length > 0;
    } else if (verifyFilter === 'checklist') {
      matchVerify = r.verificationChecklist === true;
    } else if (verifyFilter === 'quick') {
      matchVerify = !r.verifiedSerialNumbers?.length && !r.verificationChecklist;
    }

    return matchMonth && matchCond && matchVerify;
  });

  const hasFilters = monthFilter !== 'All' || condFilter !== 'All' || verifyFilter !== 'All';

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const damagedCount = requests.filter(r => r.returnCondition === 'Damaged').length;

  // ── CSV export ────────────────────────────────────────────────────────────

  function buildCSVRows(data: BorrowRequest[]) {
    return data.map(r => {
      const hasSerial    = Array.isArray(r.verifiedSerialNumbers) && r.verifiedSerialNumbers.length > 0;
      const hasChecklist = r.verificationChecklist === true;
      const verifyType   = hasSerial ? 'Serial Verified' : hasChecklist ? 'Checklist Verified' : 'Quick Return';
      return [
        r.id, r.borrowerName, r.borrowerDepartment, r.borrowerContact,
        (r as any).returnedBy || r.borrowerName,
        r.items.map(i => i.itemName).join('|'),
        r.items.map(i => i.inventoryNumber).join('|'),
        r.items.map(i => i.serialNumber).join('|'),
        r.borrowDate, r.returnDate || 'N/A', fmtDate(r.returnedAt),
        r.returnCondition || '', r.returnNotes || '',
        resolvePhotos(r).length,
        verifyType,                                                    // ← NEW column
        (r.verifiedSerialNumbers || []).join('|'),                     // ← NEW column
        (r.verificationPhotoUrls || []).length,                       // ← NEW column
      ];
    });
  }

  function downloadXLSX(rows: any[][], filename: string) {
    const headers = [
      'Ref ID', 'Borrower', 'Department', 'Contact', 'Returned By', 'Items',
      'Inventory No.', 'Serial No.', 'Borrow Date', 'Due Date',
      'Returned At', 'Condition', 'Notes', 'Photo Count',
      'Verification Type',
      'Verified Serial Numbers',
      'Verify Photo Count',
    ];
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = headers.map(() => ({ wch: 22 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Returned Items');
    XLSX.writeFile(wb, filename);
  }

  function exportFiltered() {
    const today = new Date().toISOString().split('T')[0];
    downloadXLSX(buildCSVRows(filtered), `5th-CRG-Returned-Filtered-${today}.xlsx`);
  }

  function exportAll() {
    const today = new Date().toISOString().split('T')[0];
    downloadXLSX(buildCSVRows(requests), `5th-CRG-Returned-ALL-${today}.xlsx`);
  }

  function toggleNotes(id: string) {
    setExpandedNotes(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });
  }

  return (
    <div className="w-full space-y-4">

      {/* Damaged alert banner */}
      {damagedCount > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-red-800">
                {damagedCount} item{damagedCount !== 1 ? 's' : ''} returned damaged
              </p>
              <p className="text-xs text-red-600 mt-0.5">
                These items are marked Unavailable in inventory until reviewed.
              </p>
            </div>
          </div>
          <button onClick={() => { setCond('Damaged'); setPage(1); }}
            className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition flex-shrink-0">
            Show Damaged Only
          </button>
        </div>
      )}

      <div className="card overflow-hidden">
        {/* Toolbar */}
        <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
          <h3 className="text-sm font-semibold text-gray-800 flex-1">
            Returned Items
            <span className="ml-2 bg-green-100 text-green-700 text-xs font-semibold px-2 py-0.5 rounded-full">
              {filtered.length}
            </span>
            {hasFilters && requests.length !== filtered.length && (
              <span className="ml-1 text-xs text-gray-400 font-normal">of {requests.length} total</span>
            )}
          </h3>

          {/* Condition filter */}
          <select value={condFilter}
            onChange={e => { setCond(e.target.value as any); setPage(1); }}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500">
            <option value="All">All Conditions</option>
            <option value="Good">Good</option>
            <option value="Fair">Fair</option>
            <option value="Damaged">Damaged</option>
          </select>

          {/* Month filter */}
          <select value={monthFilter}
            onChange={e => { setMonth(e.target.value); setPage(1); }}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500">
            {months.map(m => <option key={m} value={m}>{m === 'All' ? 'All Months' : m}</option>)}
          </select>

          {/* ── Verification filter ── NEW ── */}
          <select value={verifyFilter}
            onChange={e => { setVerifyFilter(e.target.value as any); setPage(1); }}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500">
            <option value="All">All Verifications</option>
            <option value="serial">Serial Verified</option>
            <option value="checklist">Checklist Verified</option>
            <option value="quick">Quick Return</option>
          </select>

          {/* Export buttons */}
          {hasFilters ? (
            <div className="flex gap-2">
              <button onClick={exportFiltered} className="btn-primary">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
                </svg>
                Export Filtered ({filtered.length})
              </button>
              <button onClick={exportAll} className="btn-secondary flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
                </svg>
                Export All ({requests.length})
              </button>
            </div>
          ) : (
            <button onClick={exportAll} className="btn-primary">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
              </svg>
              Export Excel
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                {['Items', 'Borrower', 'Department', 'Contact', 'Due Date',
                  'Returned At', 'Condition', 'Verified', 'Returned By', 'Notes', 'Details', 'Damage Photos'].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} className="py-12 text-center">
                  <div className="flex items-center justify-center gap-2 text-gray-400">
                    <Spinner/><span className="text-sm">Loading...</span>
                  </div>
                </td></tr>
              ) : paginated.length === 0 ? (
                <tr><td colSpan={10} className="text-center text-gray-500 py-12 text-sm">
                  No returned items found.
                </td></tr>
              ) : paginated.map(req => {
                const expanded  = expandedNotes.has(req.id);
                const isDamaged = req.returnCondition === 'Damaged';
                return (
                  <tr key={req.id}
                    className={`border-b border-gray-50 hover:bg-gray-50 transition ${isDamaged ? 'bg-red-50/30' : ''}`}>
                    <td className="px-5 py-4 font-medium text-gray-800">
                      {req.items.map(i => i.itemName).join(', ')}
                    </td>
                    <td className="px-5 py-4 text-gray-800">{req.borrowerName}</td>
                    <td className="px-5 py-4 text-gray-600">{req.borrowerDepartment}</td>
                    <td className="px-5 py-4 text-gray-600">{req.borrowerContact}</td>
                    <td className="px-5 py-4 text-gray-600">{req.returnDate || '—'}</td>
                    <td className="px-5 py-4 text-gray-600">{fmtDate(req.returnedAt)}</td>
                    <td className="px-5 py-4">{condBadge(req.returnCondition)}</td>
                    {/* ── Verified column ── NEW ── */}
                    <td className="px-5 py-4">
                      <VerifiedBadge req={req}/>
                    </td>
                    <td className="px-5 py-4">
                      {(req as any).returnedBy ? (
                        <div className="flex items-center gap-1.5">
                          <div className="w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                            <span className="text-xs font-semibold text-purple-700">
                              {((req as any).returnedBy as string).charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <span className="text-sm text-gray-700 whitespace-nowrap">
                            {(req as any).returnedBy}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">Same as borrower</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-gray-600 max-w-[180px]">
                      {req.returnNotes ? (
                        <div>
                          <p className={`text-sm ${!expanded ? 'truncate' : ''}`}>{req.returnNotes}</p>
                          {req.returnNotes.length > 60 && (
                            <button onClick={() => toggleNotes(req.id)}
                              className="text-xs text-purple-600 hover:underline mt-0.5">
                              {expanded ? 'Show less' : 'Show more'}
                            </button>
                          )}
                        </div>
                      ) : <span className="text-gray-400">—</span>}
                    </td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => setDetailReq(req)}
                        className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold rounded-lg border border-purple-200 transition whitespace-nowrap flex items-center gap-1.5"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                        </svg>
                        View
                      </button>
                    </td>
                    <td className="px-5 py-4">
                      <DamagePhotosCell req={req}/>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-500">
              Showing {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, filtered.length)} of {filtered.length}
            </p>
            <div className="flex gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button key={p} onClick={() => setPage(p)}
                  className={`w-8 h-8 rounded-lg text-xs font-medium transition
                    ${p === page ? 'bg-purple-700 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {detailReq && (
        <ReturnDetailModal req={detailReq} onClose={() => setDetailReq(null)}/>
      )}
    </div>
  );
}