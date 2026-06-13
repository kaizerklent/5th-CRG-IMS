'use client';
// components/admin/shared/ImageLightbox.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Shared full-screen image lightbox with prev/next navigation and dot indicators.
// Replaces the nearly-identical lightbox implementations in:
//   • BorrowTab.tsx (CarouselLightbox)
//   • InventoryTab.tsx (Lightbox)
//   • Multiimageuploader.tsx (Lightbox)
//
// Props:
//   urls        — array of image URLs to display
//   startIndex  — which index to open at (default: 0)
//   onClose     — called when the user closes the lightbox
//   headerLabel — optional text shown in the header bar (default: 'Photo')
//   primaryBadgeIndex — index that gets a "Primary" badge (default: 0). Pass -1 to hide.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect } from 'react';

interface Props {
  urls: string[];
  startIndex?: number;
  onClose: () => void;
  headerLabel?: string;
  primaryBadgeIndex?: number;
}

export default function ImageLightbox({
  urls,
  startIndex = 0,
  onClose,
  headerLabel = 'Photo',
  primaryBadgeIndex = 0,
}: Props) {
  const [idx, setIdx] = useState(startIndex);

  const prev = () => setIdx(i => (i - 1 + urls.length) % urls.length);
  const next = () => setIdx(i => (i + 1) % urls.length);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape')      onClose();
      if (e.key === 'ArrowLeft')   prev();
      if (e.key === 'ArrowRight')  next();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [urls.length]);

  if (urls.length === 0) return null;

  return (
    <div
      className="fixed inset-0 bg-black/85 flex items-center justify-center z-[60] p-4 cursor-zoom-out"
      onClick={onClose}
    >
      <div
        className="relative max-w-3xl w-full flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gray-900 text-white px-4 py-3 rounded-t-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/>
            </svg>
            <span className="text-sm font-semibold">
              {headerLabel} {idx + 1} of {urls.length}
            </span>
            {primaryBadgeIndex >= 0 && idx === primaryBadgeIndex && (
              <span className="text-xs bg-purple-700 text-white px-2 py-0.5 rounded-full font-medium">
                Primary
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 bg-gray-700 hover:bg-gray-600 rounded-lg flex items-center justify-center transition"
            aria-label="Close lightbox"
          >
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Image */}
        <div className="relative bg-gray-900 rounded-b-xl overflow-hidden">
          <img
            src={urls[idx]}
            alt={`${headerLabel} ${idx + 1}`}
            className="w-full max-h-[75vh] object-contain"
          />
          {urls.length > 1 && (
            <>
              <button
                onClick={prev}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 rounded-full flex items-center justify-center transition"
                aria-label="Previous photo"
              >
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/>
                </svg>
              </button>
              <button
                onClick={next}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 rounded-full flex items-center justify-center transition"
                aria-label="Next photo"
              >
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7"/>
                </svg>
              </button>
            </>
          )}
        </div>

        {/* Dot indicators */}
        {urls.length > 1 && (
          <div className="flex items-center gap-1.5 justify-center mt-3">
            {urls.map((_, i) => (
              <button
                key={i}
                onClick={() => setIdx(i)}
                aria-label={`Go to photo ${i + 1}`}
                className={`rounded-full transition-all duration-200 ${
                  i === idx ? 'w-4 h-2.5 bg-white' : 'w-2.5 h-2.5 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}