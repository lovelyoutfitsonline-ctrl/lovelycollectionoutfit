import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiChevronLeft, FiMapPin, FiRefreshCw, FiSearch, FiX } from 'react-icons/fi';
import axios from 'axios';
import { io } from 'socket.io-client';
import { API_BASE_URL, BACKEND_URL } from '../config';

function formatOrderDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatPrice(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

function getStatusDotClass(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'delivered') return 'bg-emerald-600';
  if (s === 'shipped') return 'bg-neutral-900';
  if (s === 'cancelled') return 'bg-red-500';
  return 'bg-neutral-400';
}

const CustomerOrdersFeedPage = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  const fetchPublicOrders = async ({ silent = false } = {}) => {
    try {
      if (silent) setRefreshing(true);
      else setLoading(true);
      const res = await axios.get(`${API_BASE_URL}/orders/public`);
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error loading customer orders:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPublicOrders();
    const socket = io(BACKEND_URL);
    socket.on('new-order', () => {
      fetchPublicOrders({ silent: true });
    });
    socket.on('public-orders-updated', () => {
      fetchPublicOrders({ silent: true });
    });
    return () => socket.disconnect();
  }, []);

  const uniqueLocationsCount = useMemo(() => {
    const places = new Set(
      orders
        .map((o) => String(o.place || '').trim().toLowerCase())
        .filter((p) => p && p !== 'india')
    );
    return places.size || (orders.length > 0 ? 1 : 0);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((order) => {
      const haystack = [order.customerName, order.place, order.pincode, order.status]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, query]);

  return (
    <div className="w-full min-h-screen bg-white pb-24">
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200/80">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[15px] font-semibold tracking-[-0.01em] text-neutral-950">
              Customer Orders
            </h1>
          </div>

          <button
            onClick={() => fetchPublicOrders({ silent: true })}
            disabled={loading || refreshing}
            className="w-9 h-9 -mr-1 rounded-lg flex items-center justify-center text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 transition-colors"
            aria-label="Refresh orders"
            title="Refresh"
          >
            <FiRefreshCw className={`text-[15px] ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto sm:border-x sm:border-neutral-100 min-h-[calc(100vh-3.5rem)]">
        {/* Compact Editorial Summary Bar */}
        {!loading && orders.length > 0 && (
          <section className="grid grid-cols-2 divide-x divide-neutral-100 border-b border-neutral-100">
            <div className="px-4 py-4">
              <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-neutral-400">
                Orders Placed
              </p>
              <p className="text-xl font-semibold tracking-tight text-neutral-950 tabular-nums mt-1">
                {orders.length}
              </p>
            </div>
            <div className="px-4 py-4">
              <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-neutral-400">
                Delivery Locations
              </p>
              <p className="text-xl font-semibold tracking-tight text-neutral-950 tabular-nums mt-1">
                {uniqueLocationsCount}
              </p>
            </div>
          </section>
        )}

        {/* Quiet Search Bar (auto-appears once there are multiple orders) */}
        {!loading && orders.length >= 4 && (
          <div className="px-4 py-3 border-b border-neutral-100">
            <div className="relative flex items-center">
              <FiSearch className="absolute left-3 text-neutral-400 text-sm pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search customer, city, or pincode..."
                className="w-full h-9 pl-9 pr-8 bg-neutral-100/80 focus:bg-white border border-transparent focus:border-neutral-300 rounded-lg text-[13px] text-neutral-900 placeholder-neutral-400 outline-none transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 text-neutral-400 hover:text-neutral-700"
                  aria-label="Clear search"
                >
                  <FiX className="text-sm" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Ledger Column Header */}
        {!loading && orders.length > 0 && (
          <div className="px-4 py-2 bg-neutral-50/70 border-b border-neutral-100 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
              Customer & Delivery
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-neutral-400">
              Amount
            </span>
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="divide-y divide-neutral-100">
            {[0, 1, 2].map((i) => (
              <div key={i} className="px-4 py-4 flex items-start justify-between gap-4 animate-pulse">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-32 bg-neutral-100 rounded" />
                  <div className="h-3 w-48 bg-neutral-100 rounded" />
                  <div className="h-2.5 w-24 bg-neutral-100 rounded" />
                </div>
                <div className="space-y-2 flex flex-col items-end">
                  <div className="h-4 w-14 bg-neutral-100 rounded" />
                  <div className="h-2.5 w-16 bg-neutral-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="px-6 py-24 text-center">
            <p className="text-sm font-medium text-neutral-900">No customer orders yet</p>
            <p className="text-xs text-neutral-500 mt-1">
              Confirmed orders will appear here in real time.
            </p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-neutral-800">No matching orders</p>
            <p className="text-xs text-neutral-500 mt-1">
              Try a different customer name, city, or pincode.
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-neutral-100">
              {filteredOrders.map((order, idx) => {
                const name = String(order.customerName || 'Customer').trim();
                const place = String(order.place || '').trim();
                const pincode = String(order.pincode || '').trim();
                const itemsCount = Number(order.itemsCount) || 0;
                const status = String(order.status || 'Confirmed').trim();
                const formattedDate = formatOrderDate(order.orderDate);

                return (
                  <li
                    key={order._id || order.orderId || idx}
                    className="px-4 py-4 hover:bg-neutral-50/70 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      {/* Left: Name, Place + Pincode, Meta */}
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold tracking-[-0.01em] text-neutral-950 truncate">
                          {name}
                        </p>

                        <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 mt-1 text-[13px] text-neutral-600">
                          <FiMapPin className="text-neutral-400 text-[12px] shrink-0" />
                          <span className="truncate">{place || 'India'}</span>
                          {pincode && (
                            <>
                              <span className="text-neutral-300">·</span>
                              <span className="font-mono text-[12px] text-neutral-500 tracking-tight">
                                {pincode}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2 mt-2 text-[11.5px] text-neutral-400 tabular-nums">
                          <span>
                            {itemsCount > 0
                              ? `${itemsCount} ${itemsCount === 1 ? 'item' : 'items'}`
                              : '1 item'}
                          </span>
                          {formattedDate && (
                            <>
                              <span className="text-neutral-300">·</span>
                              <span>{formattedDate}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Right: Total Price & Quiet Status */}
                      <div className="text-right shrink-0 pt-0.5">
                        <p className="text-[16px] font-semibold tracking-[-0.02em] text-neutral-950 tabular-nums">
                          {formatPrice(order.total)}
                        </p>
                        <div className="inline-flex items-center justify-end gap-1.5 mt-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${getStatusDotClass(status)}`} />
                          <span className="text-[11px] font-medium text-neutral-500">
                            {status}
                          </span>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="px-4 py-6 text-center text-[11px] text-neutral-400">
              Customer contact numbers and street addresses are hidden for privacy.
            </p>
          </>
        )}
      </main>
    </div>
  );
};

export default CustomerOrdersFeedPage;
