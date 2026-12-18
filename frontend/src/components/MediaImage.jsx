import React, { useState, useEffect } from 'react';
import { BACKEND_URL, API_BASE_URL } from '../config';

const FALLBACK_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" fill="none">' +
      '<rect width="400" height="400" fill="#EFF6FF"/>' +
      '<rect x="135" y="135" width="130" height="100" rx="16" stroke="#93C5FD" stroke-width="8"/>' +
      '<circle cx="170" cy="170" r="10" fill="#93C5FD"/>' +
      '<path d="M148 220L185 186L215 212L236 194L255 220" stroke="#60A5FA" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<text x="200" y="275" text-anchor="middle" fill="#64748B" font-family="sans-serif" font-size="16" font-weight="600">Image Unavailable</text>' +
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
