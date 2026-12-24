export function normalizeProductSizes(product) {
  if (!product || !Array.isArray(product.sizes)) return [];
  return product.sizes
    .map((s) => {
      if (typeof s === 'string') {
        return { size: s.trim(), stock: 5 };
      }
      if (s && s.size) {
        return {
          size: String(s.size).trim(),
          stock: Math.max(0, Number(s.stock) || 0),
        };
      }
      return null;
    })
    .filter(Boolean);
}

export function findSizeEntry(product, selectedSize) {
  const sizes = normalizeProductSizes(product);
  if (sizes.length === 0) return null;

  const trimmed = String(selectedSize || '').trim();
  if (trimmed) {
    const exact = sizes.find((s) => s.size === trimmed);
    if (exact) return exact;

    const lower = trimmed.toLowerCase();
    const ci = sizes.find((s) => s.size.toLowerCase() === lower);
    if (ci) return ci;
  }

  if (!trimmed && sizes.length === 1) {
    return sizes[0];
  }

  return null;
}

export function getFirstAvailableSize(product) {
  const sizes = normalizeProductSizes(product);
  if (sizes.length === 0) return 'Free Size';
  const inStock = sizes.find((s) => s.stock > 0);
  return inStock ? inStock.size : sizes[0].size;
}

export function getTotalProductStock(product) {
  const sizes = normalizeProductSizes(product);
  if (sizes.length === 0) return null;
  return sizes.reduce((sum, s) => sum + s.stock, 0);
}

export function isProductOutOfStock(product) {
  const total = getTotalProductStock(product);
  return total !== null && total <= 0;
}

export function getAvailableStockForSize(product, selectedSize) {
  if (!product) return null;
  const sizes = normalizeProductSizes(product);
  if (sizes.length === 0) return Infinity;
  const entry = findSizeEntry(product, selectedSize);
  return entry ? entry.stock : 0;
}
