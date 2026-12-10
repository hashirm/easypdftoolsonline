import React, { useEffect, useRef } from 'react';

export function isValidAdSenseClientId(clientId = '') {
  return /^ca-pub-\d{10,20}$/.test(String(clientId || '').trim());
}

/**
 * Injects the official Google AdSense verification meta tag and async adsbygoogle.js script
 * into <head> ONLY when a valid VITE_ADSENSE_CLIENT_ID (ca-pub-...) is configured.
 * Respects user cookie consent for personalized vs. non-personalized ad requests.
 */
export function AdSenseScriptLoader({ consentMode = 'undecided' }) {
  const clientId = (import.meta.env?.VITE_ADSENSE_CLIENT_ID || '').trim();

  useEffect(() => {
    if (!isValidAdSenseClientId(clientId) || typeof document === 'undefined') {
      return;
    }

    // Apply non-personalized ads flag if visitor chose "Essential Only" cookies
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = consentMode === 'essential' ? 1 : 0;

    // 1. Official Google AdSense site verification <meta name="google-adsense-account">
    let metaTag = document.head.querySelector('meta[name="google-adsense-account"]');
    if (!metaTag) {
      metaTag = document.createElement('meta');
      metaTag.setAttribute('name', 'google-adsense-account');
      document.head.appendChild(metaTag);
    }
    metaTag.setAttribute('content', clientId);

    // 2. Official async adsbygoogle.js publisher script (skip if already present in index.html)
    const existingScript = document.head.querySelector(
      'script[data-epdf-adsense="true"], script[src*="adsbygoogle.js"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        clientId
      )}`;
      script.crossOrigin = 'anonymous';
      script.setAttribute('data-epdf-adsense', 'true');
      document.head.appendChild(script);
    }
  }, [clientId, consentMode]);

  return null;
}

/**
 * Policy-compliant Google AdSense manual ad unit container.
 * - Renders nothing until VITE_ADSENSE_ENABLED=true AND a valid publisher ID & numeric ad unit slot are configured.
 * - Never renders fake ads, blank placeholder boxes, or deceptive button-like placements.
 * - Keeps clear separation ("Advertisement" label + generous vertical margins) away from download/upload buttons.
 */
export default function AdSlot({
  slotId = '',
  adUnitSlot = '',
  format = 'horizontal',
  className = '',
}) {
  const insRef = useRef(null);
  const adsEnabled = import.meta.env?.VITE_ADSENSE_ENABLED === 'true';
  const clientId = (import.meta.env?.VITE_ADSENSE_CLIENT_ID || '').trim();
  const defaultUnitSlot = (import.meta.env?.VITE_ADSENSE_DEFAULT_SLOT || '').trim();

  const candidateSlot = String(adUnitSlot || (/^\d{6,20}$/.test(slotId) ? slotId : defaultUnitSlot)).trim();
  const hasValidUnit = /^\d{6,20}$/.test(candidateSlot);
  const canRenderLiveAd = adsEnabled && isValidAdSenseClientId(clientId) && hasValidUnit;

  useEffect(() => {
    if (!canRenderLiveAd || !insRef.current) return;
    // Guard against React StrictMode double invocation on already-populated ad slots
    if (insRef.current.getAttribute('data-adsbygoogle-status')) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blocker or script still loading; fail silently without breaking PDF tools
    }
  }, [canRenderLiveAd, candidateSlot]);

  if (!canRenderLiveAd) {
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
      className={`my-10 mx-auto max-w-5xl rounded-2xl border border-slate-200/70 bg-slate-50/80 px-4 py-3 text-center ${className}`}
    >
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
        Advertisement
      </p>
      <div className={`flex w-full items-center justify-center overflow-hidden ${minHeightClass}`}>
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: 'block', width: '100%' }}
          data-ad-client={clientId}
          data-ad-slot={candidateSlot}
          data-ad-format={format === 'rectangle' ? 'rectangle' : 'auto'}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
