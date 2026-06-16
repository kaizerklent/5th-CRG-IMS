'use client';
import { useState, useMemo } from 'react';
import { BorrowRequest } from '@/lib/types/inventory';
import { useSystemSettings } from '@/lib/hooks/useSystemSettings';

// ─── FIX 14 ── shared verification classifier ─────────────────────────────────
// Previously the same logic was copy-pasted inside both VerifiedBadge and
// ReturnDetailModal. Now it lives here once and both components call it.
//
// FIX 13 ── 'legacy' type added for records that pre-date the verification
// feature. Heuristic: if verifiedSerialNumbers is null/undefined AND
// verificationChecklist is null/undefined (not false — false is a valid
// post-feature value meaning checklist was not applicable or quick-returned),
// we treat the record as a legacy record rather than showing "Quick Return".

export type VerificationType =
  | 'serial'       // all items verified by serial number
  | 'checklist'    // all items verified by checklist (no serial)
  | 'mixed'        // some serial + some checklist
  | 'quick'        // quick return — step 1 skipped deliberately
  | 'legacy';      // record pre-dates the verification feature

export function getVerificationType(r: BorrowRequest): VerificationType {
  const hasSerials    = Array.isArray(r.verifiedSerialNumbers) && r.verifiedSerialNumbers.length > 0;
  const hasChecklist  = r.verificationChecklist === true;
  const fieldsPresent = Array.isArray(r.verifiedSerialNumbers) || r.verificationChecklist != null;

  // FIX 13 ── if neither field is present at all on the document, it was saved
  // before the verification feature existed — show a neutral "Legacy Record"
  // badge rather than "Quick Return" which implies a deliberate choice.
  if (!fieldsPresent) return 'legacy';

  if (hasSerials && hasChecklist) return 'mixed';
  if (hasSerials)                 return 'serial';
  if (hasChecklist)               return 'checklist';
  return 'quick';
}

// ─── VerifiedBadge ────────────────────────────────────────────────────────────

function VerifiedBadge({ r }: { r: BorrowRequest }) {
  // FIX 14 ── uses shared helper instead of inline duplicated logic
  const type = getVerificationType(r);

  switch (type) {
    case 'serial':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 px-2.5 py-1 rounded-full">
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
          </svg>
          Serial Verified
        </span>
      );
    case 'checklist':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 bg-blue-100 px-2.5 py-1 rounded-full">
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
          </svg>
          Checklist Verified
        </span>
      );
    case 'mixed':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700 bg-purple-100 px-2.5 py-1 rounded-full">
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
          </svg>
          Serial + Checklist
        </span>
      );
    case 'legacy':
      // FIX 13 ── old records before verification feature was added
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          Legacy Record
        </span>
      );
    case 'quick':
    default:
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z"/>
          </svg>
          Quick Return
        </span>
      );
  }
}

// ─── Return Detail Modal ──────────────────────────────────────────────────────

function ReturnDetailModal({
  r,
  onClose,
}: {
  r: BorrowRequest;
  onClose: () => void;
}) {
  const [lightbox, setLightbox] = useState<string | null>(null);

  // FIX 14 ── uses shared helper instead of inline duplicated logic
  const verType = getVerificationType(r);

  const returnedAt = r.returnedAt
    ? ((r.returnedAt as any)?.toDate?.() ?? new Date(r.returnedAt as any))
        .toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';

  const COND_COLOR: Record<string, string> = {
    Good:    'bg-green-100 text-green-700',
    Fair:    'bg-yellow-100 text-yellow-700',
    Damaged: 'bg-red-100 text-red-700',
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
          <div>
            <h3 className="text-base font-semibold text-gray-800">Return Details</h3>
            <p className="text-xs text-gray-500 mt-0.5">{r.borrowerName} · {returnedAt}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
            <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">

          {/* Summary grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-lg px-3 py-2.5">
              <p className="text-xs text-gray-500 mb-0.5">Borrower</p>
              <p className="text-sm font-medium text-gray-800">{r.borrowerName}</p>
            </div>
            <div className="bg-gray-50 rounded-lg px-3 py-2.5">
              <p className="text-xs text-gray-500 mb-0.5">Department</p>
              <p className="text-sm font-medium text-gray-800">{r.borrowerDepartment}</p>
            </div>
            <div className="bg-gray-50 rounded-lg px-3 py-2.5">
              <p className="text-xs text-gray-500 mb-0.5">Borrow Date</p>
              <p className="text-sm font-medium text-gray-800">{r.borrowDate}</p>
            </div>
            <div className="bg-gray-50 rounded-lg px-3 py-2.5">
              <p className="text-xs text-gray-500 mb-0.5">Returned At</p>
              <p className="text-sm font-medium text-gray-800">{returnedAt}</p>
            </div>
            {r.returnedBy && (
              <div className="bg-gray-50 rounded-lg px-3 py-2.5">
                <p className="text-xs text-gray-500 mb-0.5">Returned By</p>
                <p className="text-sm font-medium text-gray-800">{r.returnedBy}</p>
              </div>
            )}
            {r.returnCondition && (
              <div className="bg-gray-50 rounded-lg px-3 py-2.5">
                <p className="text-xs text-gray-500 mb-0.5">Condition</p>
                <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${COND_COLOR[r.returnCondition] ?? 'bg-gray-100 text-gray-700'}`}>
                  {r.returnCondition}
                </span>
              </div>
            )}
          </div>

          {/* Items */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Items Returned ({r.items.length})
            </p>
            <div className="space-y-2">
              {r.items.map((item, i) => (
                <div key={i} className="flex items-center gap-3 bg-gray-50 rounded-lg px-3 py-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-purple-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{item.itemName}</p>
                    <p className="text-xs text-gray-500">
                      {item.inventoryNumber || 'No inv. no.'}
                      {item.quantity > 1 && ` · Qty: ${item.quantity}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Verification section — FIX 14: uses shared getVerificationType */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Verification</p>
            <div className="bg-gray-50 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-600">Verification method</p>
                <VerifiedBadge r={r}/>
              </div>

              {/* FIX 13 ── legacy badge gets explanatory note */}
              {verType === 'legacy' && (
                <p className="text-xs text-gray-400 italic">
                  This record was created before the item verification feature was added. No verification data is available.
                </p>
              )}

              {verType === 'quick' && (
                <p className="text-xs text-gray-400 italic">
                  This item was returned via quick return — item verification (serial number or checklist) was skipped.
                </p>
              )}

              {/* Serial numbers */}
              {Array.isArray(r.verifiedSerialNumbers) && r.verifiedSerialNumbers.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 mb-1.5">Verified serial number{r.verifiedSerialNumbers.length > 1 ? 's' : ''}</p>
                  <div className="flex flex-wrap gap-2">
                    {r.verifiedSerialNumbers.map((sn, i) => (
                      <span key={i} className="font-mono text-xs bg-green-50 border border-green-200 text-green-800 px-2.5 py-1 rounded-lg">
                        {sn}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Checklist */}
              {r.verificationChecklist && (
                <div className="flex items-center gap-2 text-xs text-blue-700">
                  <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
                  </svg>
                  <span>Admin completed item verification checklist for all no-serial items</span>
                </div>
              )}

              {/* Verification photos */}
              {Array.isArray(r.verificationPhotoUrls) && r.verificationPhotoUrls.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 mb-2">
                    Verification photo{r.verificationPhotoUrls.length > 1 ? 's' : ''} ({r.verificationPhotoUrls.length})
                  </p>
                  <div className="flex gap-2 flex-wrap">
                    {r.verificationPhotoUrls.map((url, i) => (
                      <button key={i} type="button" onClick={() => setLightbox(url)}
                        className="w-16 h-16 rounded-xl overflow-hidden ring-2 ring-blue-200 hover:ring-blue-400 transition flex-shrink-0">
                        <img src={url} alt={`Verification photo ${i + 1}`} className="w-full h-full object-cover"/>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Damage photos */}
          {Array.isArray(r.damagePhotoUrls) && r.damagePhotoUrls.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-red-600 uppercase tracking-wide mb-2">
                Damage Photos ({r.damagePhotoUrls.length})
              </p>
              <div className="grid grid-cols-3 gap-2">
                {r.damagePhotoUrls.map((url, i) => (
                  <button key={i} type="button" onClick={() => setLightbox(url)}
                    className="aspect-square rounded-xl overflow-hidden ring-2 ring-red-200 hover:ring-red-400 transition">
                    <img src={url} alt={`Damage photo ${i + 1}`} className="w-full h-full object-cover"/>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          {r.returnNotes && (
            <div className="bg-gray-50 rounded-xl px-4 py-3">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Notes</p>
              <p className="text-sm text-gray-700">{r.returnNotes}</p>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex-shrink-0">
          <button onClick={onClose} className="btn-secondary w-full">Close</button>
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[60] p-4 cursor-zoom-out"
          onClick={() => setLightbox(null)}>
          <div className="relative max-w-2xl w-full" onClick={e => e.stopPropagation()}>
            <div className="bg-gray-900 text-white px-4 py-3 rounded-t-xl flex items-center justify-between">
              <span className="text-sm font-semibold">Photo Preview</span>
              <button onClick={() => setLightbox(null)}
                className="w-7 h-7 bg-gray-700 hover:bg-gray-600 rounded-lg flex items-center justify-center transition">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>
            <img src={lightbox} alt="Photo preview"
              className="w-full max-h-[75vh] object-contain rounded-b-xl shadow-2xl bg-gray-900"/>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── ReturnedTab ──────────────────────────────────────────────────────────────

interface ReturnedTabProps {
  requests: BorrowRequest[];
  loading:  boolean;
}

export default function ReturnedTab({ requests, loading }: ReturnedTabProps) {
  const settings = useSystemSettings();
  const PER_PAGE = settings.itemsPerPage;

  const [page,     setPage]     = useState(1);
  const [search,   setSearch]   = useState('');
  const [condFilter, setCond]   = useState('All');
  const [verFilter,  setVer]    = useState('All');
  const [selected, setSelected] = useState<BorrowRequest | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return requests.filter(r => {
      const matchSearch =
        r.borrowerName.toLowerCase().includes(q) ||
        r.borrowerDepartment.toLowerCase().includes(q) ||
        r.items.some(i => i.itemName.toLowerCase().includes(q));

      const matchCond =
        condFilter === 'All' || r.returnCondition === condFilter;

      const vType = getVerificationType(r);
      const matchVer =
        verFilter === 'All' ||
        (verFilter === 'verified' && (vType === 'serial' || vType === 'checklist' || vType === 'mixed')) ||
        (verFilter === 'quick'    && vType === 'quick') ||
        (verFilter === 'legacy'   && vType === 'legacy');

      return matchSearch && matchCond && matchVer;
    });
  }, [requests, search, condFilter, verFilter]);

  const totalPages = Math.ceil(filtered.length / PER_PAGE);
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  function formatReturnedAt(r: BorrowRequest): string {
    if (!r.returnedAt) return '—';
    const d = (r.returnedAt as any)?.toDate?.() ?? new Date(r.returnedAt as any);
    return d.toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  const COND_COLOR: Record<string, string> = {
    Good:    'bg-green-100 text-green-700',
    Fair:    'bg-yellow-100 text-yellow-700',
    Damaged: 'bg-red-100 text-red-700',
  };

  return (
    <div className="w-full space-y-4">

      {/* Toolbar */}
      <div className="flex flex-wrap gap-3 items-center">
        <input
          type="text"
          placeholder="Search borrower, department, or item…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="input-base flex-1 min-w-[200px]"
        />
        <select
          value={condFilter}
          onChange={e => { setCond(e.target.value); setPage(1); }}
          aria-label="Filter by condition"
          className="input-base w-auto bg-white"
        >
          <option value="All">All Conditions</option>
          <option value="Good">Good</option>
          <option value="Fair">Fair</option>
          <option value="Damaged">Damaged</option>
        </select>
        <select
          value={verFilter}
          onChange={e => { setVer(e.target.value); setPage(1); }}
          aria-label="Filter by verification"
          className="input-base w-auto bg-white"
        >
          <option value="All">All Verifications</option>
          <option value="verified">Verified (Serial / Checklist)</option>
          <option value="quick">Quick Return</option>
          {/* FIX 13 ── legacy filter option for pre-feature records */}
          <option value="legacy">Legacy Record</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-800">
            Returned Items
            <span className="ml-2 bg-green-100 text-green-700 text-xs font-semibold px-2 py-0.5 rounded-full">
              {filtered.length}
            </span>
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                {['Borrower','Department','Items','Borrow Date','Returned On','Condition','Verification',''].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide px-5 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="py-12 text-center">
                  <div className="flex items-center justify-center gap-2 text-gray-400">
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                    </svg>
                    <span className="text-sm">Loading…</span>
                  </div>
                </td></tr>
              ) : paginated.length === 0 ? (
                <tr><td colSpan={8} className="text-center text-gray-500 py-12 text-sm">
                  No returned items found.
                </td></tr>
              ) : paginated.map(r => (
                <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50 transition">
                  <td className="px-5 py-4 font-medium text-gray-800">{r.borrowerName}</td>
                  <td className="px-5 py-4 text-gray-600">{r.borrowerDepartment}</td>
                  <td className="px-5 py-4 text-gray-600 max-w-[200px]">
                    <p className="truncate">
                      {r.items.map(i => `${i.itemName}${i.quantity > 1 ? ` ×${i.quantity}` : ''}`).join(', ')}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-gray-600 whitespace-nowrap">{r.borrowDate}</td>
                  <td className="px-5 py-4 text-gray-600 whitespace-nowrap">{formatReturnedAt(r)}</td>
                  <td className="px-5 py-4">
                    {r.returnCondition
                      ? <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${COND_COLOR[r.returnCondition] ?? 'bg-gray-100 text-gray-700'}`}>
                          {r.returnCondition}
                        </span>
                      : <span className="text-gray-400 text-xs">—</span>
                    }
                  </td>
                  <td className="px-5 py-4">
                    {/* FIX 14 ── VerifiedBadge uses shared helper internally */}
                    <VerifiedBadge r={r}/>
                  </td>
                  <td className="px-5 py-4">
                    <button
                      onClick={() => setSelected(r)}
                      className="px-3 py-1.5 text-xs font-medium text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-lg border border-purple-200 transition whitespace-nowrap"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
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
                  className={`w-8 h-8 rounded-lg text-xs font-medium transition ${p === page ? 'bg-purple-700 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {selected && (
        <ReturnDetailModal r={selected} onClose={() => setSelected(null)}/>
      )}
    </div>
  );
}