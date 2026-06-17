'use client';
import { useState, useEffect, useMemo } from 'react';
import { InventoryItem, CustomCategory } from '@/lib/types/inventory';
import { submitBorrowRequest, SelectedBorrowItem } from '@/lib/firebase/firestore';
import { useSystemSettings } from '@/lib/hooks/useSystemSettings';
import { resolveImages, resolvePrimaryImage } from '@/lib/utils/Images';
import ImageLightbox from './ImageLightbox';
import PropertySticker, { printPropertySticker } from './PropertySticker';

// ─── Types ────────────────────────────────────────────────────────────────────

interface BorrowTabProps {
  items: InventoryItem[];
  loadingItems: boolean;
  categories: CustomCategory[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Spinner() {
  return (
    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
    </svg>
  );
}

function ImgOrPlaceholder({ url, name }: { url: string | null; name: string }) {
  return url
    ? <img src={url} alt={name} className="w-full h-full object-cover"/>
    : <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
          d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
      </svg>;
}

const COND_COLOR: Record<string, string> = {
  Good:           'bg-green-100 text-green-700',
  Fair:           'bg-yellow-100 text-yellow-700',
  Damaged:        'bg-red-100 text-red-700',
  'Under Repair': 'bg-orange-100 text-orange-700',
};

function DetailField({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-gray-50 rounded-lg px-3 py-2">
      <p className="text-xs text-gray-500 mb-0.5">{label}</p>
      <p className="text-sm font-medium text-gray-800">{String(value) || '—'}</p>
    </div>
  );
}

// ─── Item image carousel (inside expanded row) ────────────────────────────────

function ItemImageCarousel({ urls }: { urls: string[] }) {
  const [idx, setIdx]               = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (urls.length === 0) return null;

  if (urls.length === 1) {
    return (
      <>
        <div
          className="w-full h-40 rounded-xl overflow-hidden bg-gray-100 cursor-pointer hover:opacity-90 transition"
          onClick={() => setLightboxOpen(true)}
          title="Click to enlarge"
        >
          <img src={urls[0]} alt="Item photo" className="w-full h-full object-cover"/>
        </div>
        {lightboxOpen && (
          <ImageLightbox urls={urls} startIndex={0} onClose={() => setLightboxOpen(false)}/>
        )}
      </>
    );
  }

  const prev = (e: React.MouseEvent) => { e.stopPropagation(); setIdx(i => (i - 1 + urls.length) % urls.length); };
  const next = (e: React.MouseEvent) => { e.stopPropagation(); setIdx(i => (i + 1) % urls.length); };

  return (
    <>
      <div className="space-y-2">
        <div
          className="relative w-full h-40 rounded-xl overflow-hidden bg-gray-100 cursor-pointer group"
          onClick={() => setLightboxOpen(true)}
          title="Click to enlarge"
        >
          <img src={urls[idx]} alt={`Item photo ${idx + 1}`} className="w-full h-full object-cover"/>
          {idx === 0 && (
            <div className="absolute top-2 left-2 bg-purple-700 text-white text-xs font-semibold px-1.5 py-0.5 rounded-md pointer-events-none">
              Primary
            </div>
          )}
          <div className="absolute top-2 right-2 bg-black/50 text-white text-xs font-medium px-2 py-0.5 rounded-md pointer-events-none">
            {idx + 1} / {urls.length}
          </div>
          <button onClick={prev} className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 bg-black/50 hover:bg-black/75 rounded-full flex items-center justify-center transition opacity-0 group-hover:opacity-100">
            <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/>
            </svg>
          </button>
          <button onClick={next} className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 bg-black/50 hover:bg-black/75 rounded-full flex items-center justify-center transition opacity-0 group-hover:opacity-100">
            <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7"/>
            </svg>
          </button>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {urls.map((url, i) => (
            <button key={i} type="button" onClick={() => setIdx(i)}
              className={`flex-shrink-0 w-10 h-10 rounded-lg overflow-hidden border-2 transition ${i === idx ? 'border-purple-500' : 'border-transparent hover:border-gray-300'}`}>
              <img src={url} alt={`Thumb ${i + 1}`} className="w-full h-full object-cover"/>
            </button>
          ))}
        </div>
      </div>
      {lightboxOpen && (
        <ImageLightbox urls={urls} startIndex={idx} onClose={() => setLightboxOpen(false)}/>
      )}
    </>
  );
}

// ─── Expandable item row ──────────────────────────────────────────────────────

interface ItemRowProps {
  item:       InventoryItem;
  isSelected: boolean;
  onToggle:   () => void;
  liveItem:   InventoryItem;
}

function ItemRow({ item, isSelected, onToggle, liveItem }: ItemRowProps) {
  const [expanded, setExpanded] = useState(false);
  const imgs       = resolveImages(item);
  const primaryImg = imgs[0] ?? null;

  useEffect(() => {
    if (!isSelected) setExpanded(false);
  }, [isSelected]);

  return (
    <div className={`border-b border-gray-100 transition ${isSelected ? 'bg-purple-50' : 'bg-white'}`}>
      {/* ── Collapsed row ── */}
      <div className="flex items-center gap-3 px-5 py-3.5">
        <button
          type="button"
          onClick={onToggle}
          aria-label={isSelected ? `Deselect ${item.name}` : `Select ${item.name}`}
          className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border transition
            ${isSelected ? 'bg-purple-600 border-purple-600' : 'border-gray-300 hover:border-purple-400 bg-white'}`}
        >
          {isSelected && (
            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
            </svg>
          )}
        </button>

        <div
          className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden cursor-pointer relative"
          onClick={onToggle}
        >
          <ImgOrPlaceholder url={primaryImg} name={item.name}/>
          {imgs.length > 1 && (
            <div className="absolute -bottom-0.5 -right-0.5 bg-purple-600 text-white text-xs font-bold w-4 h-4 rounded-full flex items-center justify-center leading-none pointer-events-none">
              {imgs.length}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 cursor-pointer" onClick={onToggle}>
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-sm font-medium text-gray-800 truncate">{item.name}</p>
            {item.isConsumable && (
              <span className="text-xs bg-amber-100 text-amber-700 font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0">
                Consumable
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500">{item.category}{item.subCategory ? ` › ${item.subCategory}` : ''} • {item.inventoryNumber || 'No inv. no.'}</p>
        </div>

        <div className="text-right flex-shrink-0 mr-1">
          {!item.isUnique && (
            <p className="text-xs text-gray-500 mb-0.5">
              {item.isConsumable ? 'Stock:' : 'Qty:'} {item.quantity}
            </p>
          )}
          <span className="badge-available">Available</span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded(p => !p)}
          aria-label={expanded ? 'Collapse item details' : 'Expand item details'}
          aria-expanded={expanded}
          className="p-1.5 rounded-lg text-gray-400 hover:text-purple-700 hover:bg-purple-50 transition flex-shrink-0"
        >
          <svg className={`w-4 h-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/>
          </svg>
        </button>
      </div>

      {/* ── Expanded detail panel (details only, no qty control here) ── */}
      {expanded && (
        <div className="px-5 pb-5 pt-1 border-t border-gray-100 space-y-4 bg-white">
          {imgs.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Photos ({imgs.length})
              </p>
              <ItemImageCarousel urls={imgs}/>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Item Details</p>
            <div className="grid grid-cols-2 gap-2">
              <DetailField label="Category"       value={item.category}/>
              <DetailField
                label="Asset Type"
                value={item.isConsumable ? 'Consumable' : item.isUnique ? 'Unique Asset' : 'Bulk Item'}
              />
              <DetailField label="Quantity"       value={item.quantity}/>
              <DetailField label="Inventory No."  value={item.inventoryNumber || '—'}/>
              <DetailField label="Serial No."     value={item.serialNumber || '—'}/>
              <DetailField label="Office Owner"   value={item.officeOwner || '—'}/>
              <div className="col-span-2 bg-gray-50 rounded-lg px-3 py-2">
                <p className="text-xs text-gray-500 mb-1">Condition</p>
                <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${COND_COLOR[item.condition] || 'bg-gray-100 text-gray-700'}`}>
                  {item.condition}
                </span>
              </div>
              {item.notes && (
                <div className="col-span-2 bg-gray-50 rounded-lg px-3 py-2">
                  <p className="text-xs text-gray-500 mb-0.5">Notes</p>
                  <p className="text-sm text-gray-800">{item.notes}</p>
                </div>
              )}
              {item.isConsumable && (
                <div className="col-span-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 flex items-start gap-2">
                  <svg className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
                  </svg>
                  <p className="text-xs text-amber-700">
                    <strong>Consumable item</strong> — borrowing will permanently reduce the stock count.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Property Sticker</p>
            <PropertySticker
              officeOwner={item.officeOwner}
              inventoryNumber={item.inventoryNumber}
              dateAcquired={item.dateAcquired}
              inventoryDate={item.inventoryDate}
              showLogo={true}
            />
            <button
              type="button"
              onClick={() => printPropertySticker({
                officeOwner:     item.officeOwner,
                inventoryNumber: item.inventoryNumber,
                dateAcquired:    item.dateAcquired,
                inventoryDate:   item.inventoryDate,
              })}
              className="mt-3 mx-auto flex items-center gap-2 px-4 py-2 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-sm font-medium hover:bg-blue-100 transition"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/>
              </svg>
              Print Sticker
            </button>
          </div>

          <button
            type="button"
            onClick={onToggle}
            className={`w-full py-2 rounded-xl text-sm font-medium transition border
              ${isSelected
                ? 'bg-purple-50 border-purple-300 text-purple-700 hover:bg-purple-100'
                : 'bg-purple-600 border-purple-600 text-white hover:bg-purple-700'}`}
          >
            {isSelected ? 'Remove from selection' : 'Add to borrow list'}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Removed item toast ───────────────────────────────────────────────────────

interface RemovedToast {
  id:   string;
  name: string;
}

function RemovedItemToast({ items, onDismiss }: { items: RemovedToast[]; onDismiss: (id: string) => void }) {
  if (items.length === 0) return null;
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
      {items.map(t => (
        <div key={t.id}
          className="flex items-center gap-3 bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 shadow-lg pointer-events-auto max-w-sm">
          <svg className="w-4 h-4 text-amber-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
          </svg>
          <p className="text-sm text-amber-800 flex-1">
            <strong>"{t.name}"</strong> is no longer available and was removed from your selection.
          </p>
          <button onClick={() => onDismiss(t.id)} className="text-amber-500 hover:text-amber-700 transition flex-shrink-0">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}

// ─── Selected Items + Quantity Panel (inside borrower form) ───────────────────

interface SelectedItemsPanelProps {
  selected:   SelectedBorrowItem[];
  liveItems:  InventoryItem[];
  onSetQty:   (itemId: string, qty: number) => void;
  onRemove:   (item: InventoryItem) => void;
}

function SelectedItemsPanel({ selected, liveItems, onSetQty, onRemove }: SelectedItemsPanelProps) {
  if (selected.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-purple-600 text-white text-xs flex items-center justify-center font-bold">
            {selected.length}
          </span>
          Item{selected.length !== 1 ? 's' : ''} selected
        </p>
        <p className="text-xs text-gray-400">Set quantity below</p>
      </div>

      <div className="border border-purple-100 rounded-xl overflow-hidden bg-white">
        {selected.map((s, idx) => {
          const live        = liveItems.find(i => i.id === s.item.id);
          const maxQty      = live?.quantity ?? s.item.quantity;
          const primaryImg  = resolvePrimaryImage(s.item);
          const isLast      = idx === selected.length - 1;

          return (
            <div
              key={s.item.id}
              className={`flex items-center gap-3 px-4 py-3 ${!isLast ? 'border-b border-purple-50' : ''} bg-purple-50/40`}
            >
              {/* Thumbnail */}
              <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                {primaryImg
                  ? <img src={primaryImg} alt={s.item.name} className="w-full h-full object-cover"/>
                  : <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/>
                    </svg>
                }
              </div>

              {/* Name + badges */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{s.item.name}</p>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  {s.item.isConsumable && (
                    <span className="text-xs bg-amber-100 text-amber-700 font-semibold px-1.5 py-0.5 rounded-full">
                      Consumable
                    </span>
                  )}
                  {!s.item.isUnique && (
                    <span className="text-xs text-gray-400">
                      {maxQty} available
                    </span>
                  )}
                </div>
              </div>

              {/* Quantity control — stepper for bulk/consumable, badge for unique */}
              {s.item.isUnique ? (
                <span className="text-xs font-semibold text-purple-700 bg-purple-100 px-2.5 py-1 rounded-full flex-shrink-0">
                  Unique × 1
                </span>
              ) : (
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => onSetQty(s.item.id, s.quantity - 1)}
                    disabled={s.quantity <= 1}
                    className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-600 flex items-center justify-center hover:bg-gray-50 hover:border-gray-300 transition disabled:opacity-30 disabled:cursor-not-allowed text-base font-medium"
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={maxQty}
                    value={s.quantity}
                    onChange={e => {
                      const v = parseInt(e.target.value);
                      if (!isNaN(v)) onSetQty(s.item.id, v);
                    }}
                    className="w-10 h-7 text-center text-sm font-semibold text-gray-800 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent bg-white"
                    aria-label={`Quantity for ${s.item.name}`}
                  />
                  <button
                    type="button"
                    onClick={() => onSetQty(s.item.id, s.quantity + 1)}
                    disabled={s.quantity >= maxQty}
                    className="w-7 h-7 rounded-lg border border-gray-200 bg-white text-gray-600 flex items-center justify-center hover:bg-gray-50 hover:border-gray-300 transition disabled:opacity-30 disabled:cursor-not-allowed text-base font-medium"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              )}

              {/* Remove */}
              <button
                type="button"
                onClick={() => onRemove(s.item)}
                aria-label={`Remove ${s.item.name}`}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-300 hover:text-red-500 hover:bg-red-50 transition flex-shrink-0"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main BorrowTab ───────────────────────────────────────────────────────────

export default function BorrowTab({ items, loadingItems, categories }: BorrowTabProps) {
  const settings = useSystemSettings();

  const [search, setSearch]         = useState('');
  const [cat, setCat]               = useState('All');
  const [selected, setSelected]     = useState<SelectedBorrowItem[]>([]);
  const [name, setName]             = useState('');
  const [dept, setDept]             = useState('');
  const [contact, setContact]       = useState('');
  const [borrowDate, setBorrowDate] = useState(new Date().toISOString().split('T')[0]);
  const [returnDate, setReturnDate] = useState('');
  const [notes, setNotes]           = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess]       = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [removedToasts, setRemovedToasts] = useState<RemovedToast[]>([]);

  // ── Default return date ───────────────────────────────────────────────────

  const defaultReturn = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + settings.defaultReturnDays);
    return d.toISOString().split('T')[0];
  }, [settings.defaultReturnDays]);

  useEffect(() => {
    setReturnDate(prev => prev || defaultReturn);
  }, [defaultReturn]);

  // ── Remove selections that are no longer available ────────────────────────

  useEffect(() => {
    const liveIds = new Set(items.map(i => i.id));
    setSelected(prev => {
      const next    = prev.filter(s => liveIds.has(s.item.id));
      const dropped = prev.filter(s => !liveIds.has(s.item.id));
      if (dropped.length > 0) {
        setRemovedToasts(t => [...t, ...dropped.map(d => ({ id: d.item.id, name: d.item.name }))]);
      }
      return next;
    });
  }, [items]);

  useEffect(() => {
    if (removedToasts.length === 0) return;
    const timer = setTimeout(() => setRemovedToasts(t => t.slice(1)), 6000);
    return () => clearTimeout(timer);
  }, [removedToasts]);

  // ── Filtering ─────────────────────────────────────────────────────────────

  const catNames = categories.map(c => c.name);

  const filtered = items.filter(item => {
    const q = search.toLowerCase();
    return (
      (cat === 'All' || item.category === cat) &&
      (item.name.toLowerCase().includes(q) ||
       item.inventoryNumber.toLowerCase().includes(q) ||
       item.serialNumber.toLowerCase().includes(q))
    );
  });

  // ── Selection helpers ─────────────────────────────────────────────────────

  const isSelected = (id: string) => selected.some(s => s.item.id === id);

  function toggle(item: InventoryItem) {
    setSelected(prev =>
      isSelected(item.id)
        ? prev.filter(s => s.item.id !== item.id)
        : [...prev, { item, quantity: 1 }]
    );
  }

  function setQty(itemId: string, qty: number) {
    const live = items.find(i => i.id === itemId);
    const max  = live?.quantity ?? 1;
    setSelected(prev => prev.map(s => {
      if (s.item.id !== itemId) return s;
      return { ...s, quantity: Math.min(Math.max(1, qty), max) };
    }));
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected.length) return;
    setSubmitting(true); setError(null);
    try {
      await submitBorrowRequest(name, dept, contact, selected, borrowDate, returnDate || null, notes);
      setSelected([]);
      setName(''); setDept(''); setContact('');
      setNotes('');
      setBorrowDate(new Date().toISOString().split('T')[0]);
      setReturnDate(defaultReturn);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 4000);
    } catch (err: any) {
      setError(err?.message || 'Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="w-full space-y-4">

      {/* Success banner */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
          <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
          </svg>
          <p className="text-sm font-medium text-green-800">Borrow request submitted successfully!</p>
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800">{error}</div>
      )}

      <div className="grid grid-cols-2 gap-6">

        {/* ── LEFT: Item picker ── */}
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800">Select Items</h3>
              {selected.length > 0 && (
                <span className="text-xs font-medium text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                  {selected.length} selected
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400">
              Tap an item to select it. Use ↓ for photos, details & property sticker.
            </p>
            <input
              type="text"
              placeholder="Search by name, inventory no., serial no."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="input-base"
            />
            <select
              value={cat}
              onChange={e => setCat(e.target.value)}
              aria-label="Filter by category"
              className="input-base bg-white"
            >
              <option value="All">All Categories</option>
              {catNames.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="max-h-[540px] overflow-y-auto">
            {loadingItems ? (
              <div className="py-8 flex items-center justify-center gap-2 text-gray-400 text-sm">
                <Spinner/>Loading...
              </div>
            ) : filtered.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">No available items found.</p>
            ) : filtered.map(item => (
              <ItemRow
                key={item.id}
                item={item}
                liveItem={item}
                isSelected={isSelected(item.id)}
                onToggle={() => toggle(item)}
              />
            ))}
          </div>
        </div>

        {/* ── RIGHT: Borrower form + selected items ── */}
        <div className="card p-5 flex flex-col gap-5">

          {/* ── Selected items with quantity controls — always visible at top ── */}
          {selected.length > 0 ? (
            <SelectedItemsPanel
              selected={selected}
              liveItems={items}
              onSetQty={setQty}
              onRemove={toggle}
            />
          ) : (
            /* Empty state placeholder so the form doesn't jump */
            <div className="flex flex-col items-center justify-center py-5 px-4 rounded-xl border-2 border-dashed border-gray-200 text-center gap-2">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>
                </svg>
              </div>
              <p className="text-sm font-medium text-gray-500">No items selected yet</p>
              <p className="text-xs text-gray-400">Pick items from the left to see them here with quantity controls.</p>
            </div>
          )}

          {/* Divider */}
          <div className="h-px bg-gray-100"/>

          {/* ── Borrower information form ── */}
          <div>
            <h3 className="text-sm font-semibold text-gray-800 mb-4">Borrower Information</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input type="text" required value={name} onChange={e => setName(e.target.value)}
                  placeholder="e.g. Juan dela Cruz" className="input-base"/>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Department <span className="text-red-500">*</span>
                </label>
                <input type="text" required value={dept} onChange={e => setDept(e.target.value)}
                  placeholder="e.g. IT Department" className="input-base"/>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Contact Number <span className="text-red-500">*</span>
                </label>
                <input type="text" required value={contact} onChange={e => setContact(e.target.value)}
                  placeholder="e.g. 09171234567" className="input-base"/>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Borrow Date <span className="text-red-500">*</span>
                  </label>
                  <input type="date" required value={borrowDate}
                    onChange={e => setBorrowDate(e.target.value)}
                    className="input-base"/>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Return Date
                    <span className="text-xs text-gray-400 font-normal ml-1">(optional)</span>
                  </label>
                  <input type="date" value={returnDate}
                    onChange={e => setReturnDate(e.target.value)}
                    className="input-base"/>
                  {!returnDate
                    ? <p className="text-xs text-yellow-600 mt-1">⚠️ No date set — will show a yellow flag</p>
                    : <p className="text-xs text-gray-400 mt-1">Pre-filled ({settings.defaultReturnDays}d default)</p>
                  }
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes <span className="text-xs text-gray-400 font-normal">(optional)</span>
                </label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
                  placeholder="Any notes about this borrow..." className="input-base resize-none"/>
              </div>

              <button
                type="submit"
                disabled={submitting || selected.length === 0}
                className="btn-primary w-full py-3"
              >
                {submitting
                  ? <><Spinner/> Submitting...</>
                  : selected.length === 0
                    ? 'Select at least one item'
                    : `Confirm Borrow — ${selected.length} item${selected.length > 1 ? 's' : ''}`
                }
              </button>
            </form>
          </div>
        </div>
      </div>

      <RemovedItemToast
        items={removedToasts}
        onDismiss={id => setRemovedToasts(t => t.filter(x => x.id !== id))}
      />
    </div>
  );
}