import React, { useState, useEffect } from 'react';
import { BACKEND_URL, API_BASE_URL } from '../config';

const FALLBACK_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" fill="none">' +
      '<rect width="400" height="400" fill="#13213D"/>' +
      '<rect x="140" y="140" width="120" height="92" rx="10" stroke="#D4AF63" stroke-opacity="0.45" stroke-width="4"/>' +
      '<circle cx="174" cy="172" r="8" fill="#D4AF63" fill-opacity="0.5"/>' +
      '<path d="M154 218L188 188L216 212L236 196L252 218" stroke="#E3C070" stroke-opacity="0.55" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<text x="200" y="268" text-anchor="middle" fill="#C8AD72" font-family="sans-serif" font-size="13" font-weight="600">Image Unavailable</text>' +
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
      fetchPriority={eager ? 'high' : 'auto'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={handleError}
      onClick={onClick}
      className={className}
    />
  );
};

export default MediaImage;
