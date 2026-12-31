import React, { useState, useRef, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../config';
import MediaImage, { extractDriveFileId } from './MediaImage';

const MIN_SCALE = 1;
const MAX_SCALE = 4;

function getTouchDistance(t1, t2) {
  const dx = t2.clientX - t1.clientX;
  const dy = t2.clientY - t1.clientY;
  return Math.hypot(dx, dy);
}

function getTouchMidpoint(t1, t2) {
  return {
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2,
  };
}

function clampOffset(x, y, scale, containerEl) {
  if (!containerEl || scale <= 1) return { x: 0, y: 0 };
  const rect = containerEl.getBoundingClientRect();
  const maxX = ((scale - 1) * rect.width) / 2;
  const maxY = ((scale - 1) * rect.height) / 2;
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

/**
 * Computes the normalized [0..1] crop region of the actual displayed product image
 * currently visible inside the zoomed container viewport.
 */
function computeVisibleImageRegion(containerEl, imgEl, scale, offset) {
  if (!containerEl || !imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight || scale <= 1.05) {
    return null;
  }

  const cRect = containerEl.getBoundingClientRect();
  const cW = cRect.width;
  const cH = cRect.height;
  if (cW <= 0 || cH <= 0) return null;

  const style = window.getComputedStyle(imgEl);
  const fit = style.objectFit || 'contain';
  const natRatio = imgEl.naturalWidth / imgEl.naturalHeight;
  const boxRatio = cW / cH;

  // Displayed unscaled image dimensions inside the container
  let baseW = cW;
  let baseH = cH;
  if (fit === 'cover') {
    if (natRatio > boxRatio) {
      baseH = cH;
      baseW = cH * natRatio;
    } else {
      baseW = cW;
      baseH = cW / natRatio;
    }
  } else {
    if (natRatio > boxRatio) {
      baseW = cW;
      baseH = cW / natRatio;
    } else {
      baseH = cH;
      baseW = cH * natRatio;
    }
  }

  const scaledW = baseW * scale;
  const scaledH = baseH * scale;
  const imgLeft = (cW - scaledW) / 2 + offset.x;
  const imgTop = (cH - scaledH) / 2 + offset.y;

  // Intersection of container [0..cW, 0..cH] with scaled image rect
  const visLeft = Math.max(0, imgLeft);
  const visTop = Math.max(0, imgTop);
  const visRight = Math.min(cW, imgLeft + scaledW);
  const visBottom = Math.min(cH, imgTop + scaledH);
  if (visRight - visLeft < 8 || visBottom - visTop < 8) return null;

  const nx = Math.max(0, Math.min(0.95, (visLeft - imgLeft) / scaledW));
  const ny = Math.max(0, Math.min(0.95, (visTop - imgTop) / scaledH));
  const nw = Math.max(0.08, Math.min(1 - nx, (visRight - visLeft) / scaledW));
  const nh = Math.max(0.08, Math.min(1 - ny, (visBottom - visTop) / scaledH));

  return {
    nx,
    ny,
    nw,
    nh,
    boxLeft: visLeft,
    boxTop: visTop,
    boxWidth: visRight - visLeft,
    boxHeight: visBottom - visTop,
  };
}

/**
 * Pure direct two-finger pinch-to-zoom & pan on the product image only
 * (no zoom icons, no badges, no modal popup).
 *
 * Automatically upgrades to full-resolution Google Drive source (=s0) and
 * seamlessly blends in a Lanczos3 upscaled + texture-enhanced high-res region
 * from /api/media/:id/zoom when zoomed in >= 1.6x without altering color accuracy.
 */
const ZoomableProductImage = ({
  slides = [],
  activeIndex = 0,
  productName = 'Product',
  eager = false,
}) => {
  const currentSlide = slides[activeIndex] || { type: 'image', url: '', mediaId: null };
  const containerRef = useRef(null);
  const imageWrapRef = useRef(null);

  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isInteracting, setIsInteracting] = useState(false);
  const [enhancedTile, setEnhancedTile] = useState(null); // { url, boxLeft, boxTop, boxWidth, boxHeight, ready }

  const scaleRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const enhanceTimerRef = useRef(null);
  const gestureRef = useRef({
    mode: 'idle',
    startDist: 0,
    startScale: 1,
    startX: 0,
    startY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    moved: false,
  });
  const lastTapTimeRef = useRef(0);

  const zoomTargetId = currentSlide.mediaId || extractDriveFileId(currentSlide.url);

  const clearEnhancedTile = useCallback(() => {
    if (enhanceTimerRef.current) {
      clearTimeout(enhanceTimerRef.current);
      enhanceTimerRef.current = null;
    }
    setEnhancedTile(null);
  }, []);

  const scheduleEnhancedZoomRegion = useCallback(
    (nextScale, nextOffset) => {
      clearEnhancedTile();
      if (!zoomTargetId || nextScale < 1.6) return;

      enhanceTimerRef.current = setTimeout(() => {
        const imgEl = imageWrapRef.current?.querySelector('img');
        const region = computeVisibleImageRegion(
          containerRef.current,
          imgEl,
          nextScale,
          nextOffset
        );
        if (!region) return;

        const params = new URLSearchParams({
          x: region.nx.toFixed(4),
          y: region.ny.toFixed(4),
          w: region.nw.toFixed(4),
          h: region.nh.toFixed(4),
          scale: nextScale.toFixed(2),
        });
        const tileUrl = `${API_BASE_URL}/media/${encodeURIComponent(zoomTargetId)}/zoom?${params.toString()}`;

        const preloader = new Image();
        preloader.onload = () => {
          // Only apply if user hasn't moved/zoomed away while loading
          if (
            Math.abs(scaleRef.current - nextScale) < 0.05 &&
            Math.abs(offsetRef.current.x - nextOffset.x) < 4 &&
            Math.abs(offsetRef.current.y - nextOffset.y) < 4
          ) {
            setEnhancedTile({
              url: tileUrl,
              boxLeft: region.boxLeft,
              boxTop: region.boxTop,
              boxWidth: region.boxWidth,
              boxHeight: region.boxHeight,
              ready: true,
            });
          }
        };
        preloader.src = tileUrl;
      }, 240);
    },
    [zoomTargetId, clearEnhancedTile]
  );

  const applyTransform = useCallback(
    (nextScale, nextX, nextY, { settle = false } = {}) => {
      const clampedScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, nextScale));
      const clamped = clampOffset(nextX, nextY, clampedScale, containerRef.current);
      scaleRef.current = clampedScale;
      offsetRef.current = clamped;
      setScale(clampedScale);
      setOffset(clamped);

      if (settle) {
        scheduleEnhancedZoomRegion(clampedScale, clamped);
      } else {
        clearEnhancedTile();
      }
    },
    [scheduleEnhancedZoomRegion, clearEnhancedTile]
  );

  // Reset zoom cleanly whenever slide changes
  useEffect(() => {
    applyTransform(1, 0, 0);
    return () => clearEnhancedTile();
  }, [currentSlide.url, currentSlide.mediaId, activeIndex, applyTransform, clearEnhancedTile]);

  // Non-passive touch listeners so two-finger pinch zooms smoothly on the product image only
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const handleTouchStart = (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        clearEnhancedTile();
        const mid = getTouchMidpoint(e.touches[0], e.touches[1]);
        gestureRef.current = {
          mode: 'pinch',
          startDist: getTouchDistance(e.touches[0], e.touches[1]),
          startScale: scaleRef.current,
          startX: mid.x,
          startY: mid.y,
          startOffsetX: offsetRef.current.x,
          startOffsetY: offsetRef.current.y,
          moved: true,
        };
        setIsInteracting(true);
      } else if (e.touches.length === 1) {
        const t = e.touches[0];
        gestureRef.current = {
          mode: scaleRef.current > 1.02 ? 'pan' : 'tap',
          startDist: 0,
          startScale: scaleRef.current,
          startX: t.clientX,
          startY: t.clientY,
          startOffsetX: offsetRef.current.x,
          startOffsetY: offsetRef.current.y,
          moved: false,
        };
        if (scaleRef.current > 1.02) {
          setIsInteracting(true);
        }
      }
    };

    const handleTouchMove = (e) => {
      const g = gestureRef.current;
      if (e.touches.length === 2) {
        e.preventDefault();
        if (g.mode !== 'pinch') {
          const mid = getTouchMidpoint(e.touches[0], e.touches[1]);
          gestureRef.current = {
            mode: 'pinch',
            startDist: getTouchDistance(e.touches[0], e.touches[1]),
            startScale: scaleRef.current,
            startX: mid.x,
            startY: mid.y,
            startOffsetX: offsetRef.current.x,
            startOffsetY: offsetRef.current.y,
            moved: true,
          };
          setIsInteracting(true);
          return;
        }

        const currentDist = getTouchDistance(e.touches[0], e.touches[1]);
        const currentMid = getTouchMidpoint(e.touches[0], e.touches[1]);
        const ratio = g.startDist > 0 ? currentDist / g.startDist : 1;
        const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, g.startScale * ratio));

        const rect = el.getBoundingClientRect();
        const relX = g.startX - (rect.left + rect.width / 2);
        const relY = g.startY - (rect.top + rect.height / 2);
        const scaleFactor = nextScale / g.startScale;
        const dx = currentMid.x - g.startX;
        const dy = currentMid.y - g.startY;
        const nextX = g.startOffsetX * scaleFactor + relX * (1 - scaleFactor) + dx;
        const nextY = g.startOffsetY * scaleFactor + relY * (1 - scaleFactor) + dy;

        applyTransform(nextScale, nextX, nextY);
      } else if (e.touches.length === 1 && g.mode === 'pan' && scaleRef.current > 1.02) {
        e.preventDefault();
        const t = e.touches[0];
        const dx = t.clientX - g.startX;
        const dy = t.clientY - g.startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) g.moved = true;
        applyTransform(scaleRef.current, g.startOffsetX + dx, g.startOffsetY + dy);
      } else if (e.touches.length === 1 && g.mode === 'tap') {
        const t = e.touches[0];
        if (Math.abs(t.clientX - g.startX) > 10 || Math.abs(t.clientY - g.startY) > 10) {
          g.moved = true;
        }
      }
    };

    const handleTouchEnd = (e) => {
      const g = gestureRef.current;

      if (e.touches.length === 1 && scaleRef.current > 1.02) {
        const t = e.touches[0];
        gestureRef.current = {
          mode: 'pan',
          startDist: 0,
          startScale: scaleRef.current,
          startX: t.clientX,
          startY: t.clientY,
          startOffsetX: offsetRef.current.x,
          startOffsetY: offsetRef.current.y,
          moved: true,
        };
        return;
      }

      if (e.touches.length === 0) {
        setIsInteracting(false);
        if (scaleRef.current < 1.05) {
          applyTransform(1, 0, 0);
        } else if (g.moved) {
          scheduleEnhancedZoomRegion(scaleRef.current, offsetRef.current);
        }

        // Double-tap zooms in/out directly on the product image
        if (!g.moved && (g.mode === 'tap' || g.mode === 'pan')) {
          const now = Date.now();
          const touch = e.changedTouches[0];
          if (now - lastTapTimeRef.current < 280) {
            lastTapTimeRef.current = 0;
            if (scaleRef.current > 1.05) {
              applyTransform(1, 0, 0);
            } else if (touch) {
              const rect = el.getBoundingClientRect();
              const relX = touch.clientX - (rect.left + rect.width / 2);
              const relY = touch.clientY - (rect.top + rect.height / 2);
              const targetScale = 2.5;
              applyTransform(targetScale, -relX * (targetScale - 1), -relY * (targetScale - 1), {
                settle: true,
              });
            }
          } else {
            lastTapTimeRef.current = now;
          }
        }

        gestureRef.current.mode = 'idle';
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [applyTransform, clearEnhancedTile, scheduleEnhancedZoomRegion]);

  // Desktop mouse drag when zoomed + double-click zoom
  const handleMouseDown = (e) => {
    if (scaleRef.current <= 1.02) return;
    e.preventDefault();
    clearEnhancedTile();
    gestureRef.current = {
      mode: 'mouse-pan',
      startX: e.clientX,
      startY: e.clientY,
      startOffsetX: offsetRef.current.x,
      startOffsetY: offsetRef.current.y,
      moved: false,
    };
    setIsInteracting(true);
  };

  const handleMouseMove = (e) => {
    if (gestureRef.current.mode !== 'mouse-pan') return;
    const dx = e.clientX - gestureRef.current.startX;
    const dy = e.clientY - gestureRef.current.startY;
    applyTransform(
      scaleRef.current,
      gestureRef.current.startOffsetX + dx,
      gestureRef.current.startOffsetY + dy
    );
  };

  const handleMouseUp = () => {
    if (gestureRef.current.mode === 'mouse-pan') {
      gestureRef.current.mode = 'idle';
      setIsInteracting(false);
      scheduleEnhancedZoomRegion(scaleRef.current, offsetRef.current);
    }
  };

  const handleDoubleClick = (e) => {
    const el = containerRef.current;
    if (!el) return;
    if (scaleRef.current > 1.05) {
      applyTransform(1, 0, 0);
    } else {
      const rect = el.getBoundingClientRect();
      const relX = e.clientX - (rect.left + rect.width / 2);
      const relY = e.clientY - (rect.top + rect.height / 2);
      const targetScale = 2.5;
      applyTransform(targetScale, -relX * (targetScale - 1), -relY * (targetScale - 1), {
        settle: true,
      });
    }
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDoubleClick={handleDoubleClick}
      className={`w-full h-full relative overflow-hidden flex items-center justify-center select-none ${
        scale > 1.02 ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
      style={{
        touchAction: scale > 1.02 ? 'none' : 'pan-y',
      }}
    >
      <div
        ref={imageWrapRef}
        className={`w-full h-full flex items-center justify-center will-change-transform ${
          isInteracting ? 'transition-none' : 'transition-transform duration-200 ease-out'
        }`}
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
        }}
      >
        <MediaImage
          src={currentSlide.url}
          mediaId={currentSlide.mediaId}
          alt={`${productName} - View ${activeIndex + 1}`}
          eager={eager}
          highRes={true}
          className="w-full h-full object-contain md:object-cover pointer-events-none select-none"
        />
      </div>

      {/* Seamless high-resolution upscaled & detail-enhanced tile overlay for the zoomed region */}
      {enhancedTile?.ready && !isInteracting && scale >= 1.6 && (
        <img
          src={enhancedTile.url}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute object-fill transition-opacity duration-200 opacity-100"
          style={{
            left: `${enhancedTile.boxLeft}px`,
            top: `${enhancedTile.boxTop}px`,
            width: `${enhancedTile.boxWidth}px`,
            height: `${enhancedTile.boxHeight}px`,
          }}
        />
      )}
    </div>
  );
};

export default ZoomableProductImage;
