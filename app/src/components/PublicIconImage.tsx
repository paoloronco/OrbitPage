import { useState, type CSSProperties } from 'react';
import { visibleIconBounds } from '@/lib/icon-image';

/** Fit the visible artwork, including icons with transparent padding. */
export function PublicIconImage({ src, className = '', onError }: { src: string; className?: string; onError?: () => void }) {
  const [fit, setFit] = useState<{ src: string; style: CSSProperties } | null>(null);
  return <img src={src} alt="" decoding="async" className={`public-icon-image object-contain ${className}`}
    style={fit?.src === src ? fit.style : undefined} onError={onError}
    onLoad={event => {
      const image = event.currentTarget;
      // Preserve the full frame of animations; never flatten an animated icon.
      if (/\.gif(?:[?#]|$)/i.test(src)) return;
      try {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
        const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return;
        context.drawImage(image, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;
        const bounds = visibleIconBounds(pixels, width, height);
        const extent = Math.max(bounds.width, bounds.height);
        setFit({ src, style: {
          width: `${width / extent * 100}%`, height: `${height / extent * 100}%`,
          left: `${50 - (bounds.x + bounds.width / 2) / extent * 100}%`,
          top: `${50 - (bounds.y + bounds.height / 2) / extent * 100}%`,
        } });
      } catch {
        // Cross-origin artwork without CORS remains a normally fitted image.
      }
    }} />;
}
