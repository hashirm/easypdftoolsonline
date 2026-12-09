import React from 'react';

/**
 * Policy-compliant Google AdSense slot container.
 * Renders nothing by default in production unless VITE_ADSENSE_ENABLED=true,
 * preventing fake advertisements or deceptive UI placements.
 * Set showDevPreview=true only if inspecting layout spacing during development.
 */
export default function AdSlot({ slotId = 'auto', format = 'horizontal', className = '' }) {
  const adsEnabled = import.meta.env.VITE_ADSENSE_ENABLED === 'true';

  if (!adsEnabled) {
    return null;
  }

  const minHeightClass =
    format === 'rectangle'
      ? 'min-h-[250px]'
      : format === 'vertical'
      ? 'min-h-[600px]'
      : 'min-h-[90px]';

  return (
    <aside
      aria-label="Sponsored Advertisement"
      className={`my-8 mx-auto max-w-5xl rounded-xl border border-slate-200/80 bg-slate-100/60 p-3 text-center ${className}`}
    >
      <p className="mb-1 text-[10px] font-medium uppercase tracking-widest text-slate-400">
        Advertisement
      </p>
      <div
        data-ad-slot={slotId}
        data-ad-format={format}
        className={`flex w-full items-center justify-center rounded-lg bg-white/60 ${minHeightClass}`}
      />
    </aside>
  );
}
