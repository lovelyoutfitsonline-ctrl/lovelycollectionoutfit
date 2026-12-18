import React, { useState, useEffect } from 'react';
import { BACKEND_URL, API_BASE_URL } from '../config';

const FALLBACK_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" fill="none">' +
      '<rect width="400" height="400" fill="#F5F5F5"/>' +
      '<rect x="140" y="140" width="120" height="92" rx="10" stroke="#D4D4D4" stroke-width="5"/>' +
      '<circle cx="174" cy="172" r="8" fill="#D4D4D4"/>' +
      '<path d="M154 218L188 188L216 212L236 196L252 218" stroke="#A3A3A3" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<text x="200" y="268" text-anchor="middle" fill="#737373" font-family="sans-serif" font-size="14" font-weight="500">Image Unavailable</text>' +
    '</svg>'
  );

export function normalizeMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('data:')) return url;
  if (url.startsWith('/api/media/')) return `${BACKEND_URL}${url}`;
  return url.replace(/http:\/\/localhost:5000|http:\/\/127\.0\.0\.1:5000/g, BACKEND_URL);
}

const MediaImage = ({
  src,
  mediaId = null,
  alt = 'Product image',
  className = '',
  onClick,
  eager = false,
}) => {
  const normalizedPrimary = normalizeMediaUrl(src);
  const streamFallback = mediaId ? `${API_BASE_URL}/media/${mediaId}/stream` : null;

  const [currentSrc, setCurrentSrc] = useState(normalizedPrimary || streamFallback || FALLBACK_SVG);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setCurrentSrc(normalizedPrimary || streamFallback || FALLBACK_SVG);
    setAttempt(0);
  }, [normalizedPrimary, streamFallback]);

  const handleError = () => {
    if (attempt === 0 && streamFallback && currentSrc !== streamFallback) {
      setAttempt(1);
      setCurrentSrc(streamFallback);
      return;
    }
    if (currentSrc !== FALLBACK_SVG) {
      setAttempt(2);
      setCurrentSrc(FALLBACK_SVG);
    }
  };

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={handleError}
      onClick={onClick}
      className={className}
    />
  );
};

export default MediaImage;
