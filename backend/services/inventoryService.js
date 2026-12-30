const mongoose = require('mongoose');
const Product = require('../models/Product');
const { triggerProductDriveSync } = require('./driveDataSyncService');
const { invalidateProductsCache } = require('./catalogCache');

function normalizeSizeKey(value) {
  return String(value || '').trim().toLowerCase();
}

/**
 * Finds the matching size entry in a Product document's `sizes` array.
 * Returns null if the product manages sizes and no matching size exists.
 */
function findMatchingSizeEntry(product, requestedSize) {
  if (!product || !Array.isArray(product.sizes) || product.sizes.length === 0) {
    return null;
  }

  const trimmed = String(requestedSize || '').trim();
  if (trimmed) {
    const exact = product.sizes.find((s) => s && s.size === trimmed);
    if (exact) return exact;

    const lower = trimmed.toLowerCase();
    const ci = product.sizes.find((s) => s && normalizeSizeKey(s.size) === lower);
    if (ci) return ci;
  }

  // Fallback only if product has a single size and caller omitted size
  if (!trimmed && product.sizes.length === 1) {
    return product.sizes[0];
  }

  return null;
}

/**
 * Aggregates duplicate (productId, size) lines in a cart/order so callers cannot
 * bypass a stock limit by splitting the same SKU across multiple array entries.
 */
function aggregateRequestedItems(rawItems) {
  const map = new Map();
  const list = Array.isArray(rawItems) ? rawItems : [];

  for (const raw of list) {
    const productId = String(raw?.productId || raw?._id || raw?.id || '').trim();
    const size = String(raw?.selectedSize || raw?.size || '').trim();
    const qty = Math.max(1, Math.floor(Number(raw?.quantity) || 1));
    const name = String(raw?.name || 'Product').trim();

    const key = `${productId}::${normalizeSizeKey(size)}`;
    if (map.has(key)) {
      map.get(key).quantity += qty;
    } else {
      map.set(key, {
        productId,
        name,
        size,
        quantity: qty,
      });
    }
  }

  return Array.from(map.values());
}

/**
 * Validates that every item in a cart/order has sufficient live MongoDB stock.
 * Also resolves canonical size labels from the DB product documents.
 */
async function validateCartStock(rawItems) {
  const aggregated = aggregateRequestedItems(rawItems);
  if (aggregated.length === 0) {
    return {
      ok: false,
      shortages: [],
      resolvedItems: [],
      message: 'Your shopping bag is empty.',
    };
  }

  const validIds = [
    ...new Set(
      aggregated
        .map((item) => item.productId)
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
    ),
  ];

  const dbProducts = validIds.length > 0 ? await Product.find({ _id: { $in: validIds } }).lean() : [];
  const productMap = new Map(dbProducts.map((p) => [String(p._id), p]));

  const shortages = [];
  const resolvedItems = [];

  for (const item of aggregated) {
    if (!mongoose.Types.ObjectId.isValid(item.productId)) {
      continue;
    }

    const dbProd = productMap.get(item.productId);
    if (!dbProd) {
      shortages.push({
        productId: item.productId,
        name: item.name,
        size: item.size,
        requestedQty: item.quantity,
        availableStock: 0,
        reason: 'PRODUCT_NOT_FOUND',
        message: `"${item.name}" is no longer available.`,
      });
      continue;
    }

    const sizes = Array.isArray(dbProd.sizes) ? dbProd.sizes : [];
    if (sizes.length === 0) {
      resolvedItems.push({
        productId: item.productId,
        name: dbProd.name || item.name,
        size: item.size || 'Free Size',
        quantity: item.quantity,
        managed: false,
      });
      continue;
    }

    const sizeEntry = findMatchingSizeEntry(dbProd, item.size);
    const availableStock = sizeEntry ? Math.max(0, Number(sizeEntry.stock) || 0) : 0;
    const canonicalSize = sizeEntry ? sizeEntry.size : item.size;

    if (availableStock <= 0) {
      shortages.push({
        productId: item.productId,
        name: dbProd.name || item.name,
        size: canonicalSize || item.size || 'Selected size',
        requestedQty: item.quantity,
        availableStock: 0,
        reason: 'OUT_OF_STOCK',
        message: `"${dbProd.name || item.name}"${canonicalSize ? ` (${canonicalSize})` : ''} is out of stock.`,
      });
      continue;
    }

    if (item.quantity > availableStock) {
      shortages.push({
        productId: item.productId,
        name: dbProd.name || item.name,
        size: canonicalSize,
        requestedQty: item.quantity,
        availableStock,
        reason: 'INSUFFICIENT_STOCK',
        message: `Only ${availableStock} left in stock for "${dbProd.name || item.name}" (${canonicalSize}).`,
      });
      continue;
    }

    resolvedItems.push({
      productId: item.productId,
      name: dbProd.name || item.name,
      size: canonicalSize,
      quantity: item.quantity,
      managed: true,
    });
  }

  if (shortages.length > 0) {
    return {
      ok: false,
      shortages,
      resolvedItems,
      message: shortages.map((s) => s.message).join(' '),
    };
  }

  return {
    ok: true,
    shortages: [],
    resolvedItems,
    message: '',
  };
}

/**
 * Restores previously reserved stock (used for rollback if a multi-item order fails
 * partway through atomic reservation or fails to persist).
 */
async function releaseReservedStock(reservedItems) {
  if (!Array.isArray(reservedItems) || reservedItems.length === 0) return;

  for (const item of reservedItems) {
    if (!item.managed || !mongoose.Types.ObjectId.isValid(item.productId)) continue;
    try {
      await Product.updateOne(
        { _id: item.productId, 'sizes.size': item.size },
        { $inc: { 'sizes.$.stock': item.quantity } }
      );
      invalidateProductsCache();
    } catch (rollbackErr) {
      console.error(
        `[INVENTORY ROLLBACK ERROR] Failed to restore ${item.quantity}x ${item.productId} (${item.size}):`,
        rollbackErr.message
      );
    }
  }
}

/**
 * Atomically decrements stock in MongoDB for all items in a paid/submitted order.
 * Uses conditional `$elemMatch: { size, stock: { $gte: qty } }` + `$inc` so concurrent
 * buyers racing for the last 1 piece are serialized by MongoDB: ONLY the first buyer wins,
 * and every other concurrent buyer gets `{ ok: false, reason: 'OUT_OF_STOCK' }`.
 */
async function reserveStockAtomically(rawItems) {
  const preCheck = await validateCartStock(rawItems);
  if (!preCheck.ok) {
    return {
      ok: false,
      shortages: preCheck.shortages,
      reserved: [],
      updatedProducts: [],
      message: preCheck.message,
    };
  }

  const reserved = [];
  const updatedProductsMap = new Map();

  for (const item of preCheck.resolvedItems) {
    if (!item.managed) {
      reserved.push(item);
      continue;
    }

    const updatedDoc = await Product.findOneAndUpdate(
      {
        _id: item.productId,
        sizes: {
          $elemMatch: {
            size: item.size,
            stock: { $gte: item.quantity },
          },
        },
      },
      {
        $inc: { 'sizes.$.stock': -item.quantity },
      },
      { new: true }
    );

    if (!updatedDoc) {
      // Another customer claimed the last piece milliseconds earlier!
      await releaseReservedStock(reserved);

      const latestProd = await Product.findById(item.productId).lean();
      const latestSize = latestProd ? findMatchingSizeEntry(latestProd, item.size) : null;
      const remaining = latestSize ? Math.max(0, Number(latestSize.stock) || 0) : 0;

      const msg =
        remaining <= 0
          ? `"${item.name}" (${item.size}) is now out of stock.`
          : `Only ${remaining} left in stock for "${item.name}" (${item.size}).`;

      return {
        ok: false,
        shortages: [
          {
            productId: item.productId,
            name: item.name,
            size: item.size,
            requestedQty: item.quantity,
            availableStock: remaining,
            reason: remaining <= 0 ? 'OUT_OF_STOCK' : 'INSUFFICIENT_STOCK',
            message: msg,
          },
        ],
        reserved: [],
        updatedProducts: [],
        message: msg,
      };
    }

    reserved.push(item);
    updatedProductsMap.set(String(updatedDoc._id), updatedDoc);
    invalidateProductsCache();
  }

  return {
    ok: true,
    shortages: [],
    reserved,
    updatedProducts: Array.from(updatedProductsMap.values()),
    message: '',
  };
}

/**
 * Broadcasts live stock changes to all connected browsers via Socket.IO
 * and syncs updated product inventory to Google Drive.
 */
function broadcastStockUpdate(io, updatedProducts) {
  if (!Array.isArray(updatedProducts) || updatedProducts.length === 0) return;

  for (const prod of updatedProducts) {
    triggerProductDriveSync(prod);
  }

  if (io) {
    io.emit('products-updated', {
      productIds: updatedProducts.map((p) => String(p._id)),
      products: updatedProducts.map((p) => (typeof p.toObject === 'function' ? p.toObject() : p)),
    });
  }
}

module.exports = {
  findMatchingSizeEntry,
  aggregateRequestedItems,
  validateCartStock,
  reserveStockAtomically,
  releaseReservedStock,
  broadcastStockUpdate,
};
