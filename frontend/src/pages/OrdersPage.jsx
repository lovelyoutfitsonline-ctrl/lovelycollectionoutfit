import React, { useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';
import { FiChevronLeft, FiBox, FiRefreshCw, FiExternalLink } from 'react-icons/fi';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import MediaImage from '../components/MediaImage';

function isSafeTrackingUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  return /^https?:\/\//i.test(raw.trim());
}

const OrdersPage = () => {
  const navigate = useNavigate();
  const { user, token, isAuthenticated, loading: authLoading } = useContext(AuthContext);
  const { orders: contextOrders, confirmDelivery, refetchOrders } = useContext(ShopContext);
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadOrders = async () => {
    if (!token) return;
    try {
      setIsLoading(true);
      const response = await axios.get(`${API_BASE_URL}/auth/my-orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders(Array.isArray(response.data) ? response.data : []);
      if (refetchOrders) refetchOrders();
    } catch (error) {
      console.error('Error fetching orders:', error);
      if (contextOrders && contextOrders.length > 0) {
        setOrders(contextOrders);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      navigate('/login?redirect=/orders', { replace: true });
    } else {
      loadOrders();
    }
  }, [authLoading, isAuthenticated, token, navigate]);

  const userOrders = orders;

  const getStatusWidth = (status) => {
    const s = String(status || '').toUpperCase();
    if (s === 'DELIVERED') return '100%';
    if (s === 'SHIPPED') return '80%';
    if (s === 'PACKED') return '55%';
    if (s === 'CONFIRMED' || s === 'PROCESSING') return '35%';
    return '25%';
  };

  if (authLoading || !isAuthenticated || !user) return null;

  return (
    <div className="w-full min-h-screen bg-transparent pb-24 text-[#F6F2E9]">
      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0A1326]/95 backdrop-blur-md border-b border-[#D4AF63]/30">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[15px] font-bold gold-text tracking-wide">My Orders</h1>
          </div>
          <button
            onClick={loadOrders}
            disabled={isLoading}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
            title="Refresh Orders"
            aria-label="Refresh Orders"
          >
            <FiRefreshCw className={`text-base ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 sm:px-6 pt-2">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center pt-24">
            <div className="w-7 h-7 border-2 border-[#E3C070] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs text-[#9FAAC0]">Loading your orders...</p>
          </div>
        ) : userOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-24 text-center">
            <FiBox className="text-3xl text-[#C8AD72] mb-3" />
            <h2 className="text-[16px] font-semibold text-[#F6F2E9] mb-1">No orders yet</h2>
            <p className="text-[13px] text-[#9FAAC0] max-w-xs leading-relaxed mb-6">
              Orders you place will appear here with live status updates.
            </p>
            <button
              onClick={() => navigate('/products')}
              className="gold-btn px-6 py-3 rounded-xl text-sm font-bold transition-all"
            >
              Browse Collection
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#D4AF63]/20">
            {userOrders.map((order) => {
              const currentStatus = order.orderStatus || order.status || 'Confirmed';
              const isDelivered = String(currentStatus).toUpperCase() === 'DELIVERED';
              const isShipped = String(currentStatus).toUpperCase() === 'SHIPPED';

              return (
                <article
                  key={order._id || order.id || order.orderId}
                  className="py-6"
                >
                  {/* Order Top Row */}
                  <div className="flex justify-between items-start gap-3 pb-4">
                    <div>
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#8E9BB5]">
                        Order ID
                      </p>
                      <p className="text-[14.5px] font-bold text-[#F6F2E9] mt-0.5 tabular-nums">
                        {order.orderId || order.id}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11.5px] font-semibold ${isDelivered ? 'text-emerald-400' : 'text-[#E3C070]'
                          }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${isDelivered ? 'bg-emerald-400' : 'bg-[#E3C070]'
                            }`}
                        />
                        {currentStatus}
                      </span>
                      <p className="text-[11px] text-[#8E9BB5] mt-0.5 tabular-nums">
                        {order.orderDate
                          ? new Date(order.orderDate).toLocaleDateString()
                          : order.createdAt
                            ? new Date(order.createdAt).toLocaleDateString()
                            : ''}
                      </p>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-[#D4AF63]/10 border-y border-[#D4AF63]/15">
                    {(order.items || []).map((item, idx) => (
                      <div key={idx} className="flex items-center gap-3.5 py-3">
                        <div className="w-12 h-14 rounded-lg bg-[#0D1830] overflow-hidden shrink-0">
                          <MediaImage
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-grow min-w-0">
                          <p className="text-[14px] font-semibold text-[#F6F2E9] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#9FAAC0] mt-0.5">
                            Qty {item.quantity} · Size {item.size || 'M'} ·{' '}
                            <span className="text-[#E3C070] font-semibold tabular-nums">
                              ₹{item.price}
                            </span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Clean Full-Width Progress Line (No Inner Box) */}
                  <div className="pt-4">
                    <div className="flex justify-between items-center text-xs mb-2">
                      <span className="text-[#9FAAC0]">Order Progress</span>
                      <span className="font-semibold text-[#F3D998]">{currentStatus}</span>
                    </div>
                    <div className="w-full bg-[#182848] h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-700 ${isDelivered
                          ? 'bg-emerald-400'
                          : 'bg-gradient-to-r from-[#C89F49] to-[#F3D998]'
                          }`}
                        style={{ width: getStatusWidth(currentStatus) }}
                      />
                    </div>

                    {order.trackingLink && (
                      <div className="mt-3">
                        {isSafeTrackingUrl(order.trackingLink) ? (
                          <a
                            href={order.trackingLink.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E3C070] underline underline-offset-2"
                          >
                            <span>Track Package</span>
                            <FiExternalLink className="text-xs" />
                          </a>
                        ) : (
                          <p className="text-xs font-medium text-[#E3C070] break-all">
                            Tracking: {order.trackingLink}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Total & Actions */}
                  <div className="flex justify-between items-center mt-4 pt-3 border-t border-[#D4AF63]/15">
                    <span className="text-xs text-[#9FAAC0]">Total Paid</span>
                    <span className="text-[16px] font-bold text-[#E3C070] tabular-nums">
                      ₹{order.total}
                    </span>
                  </div>

                  <div className="mt-3.5 flex gap-2.5">
                    <button
                      onClick={() => navigate(`/chat/${order.orderId || order._id || order.id}`)}
                      className="flex-1 border border-[#D4AF63]/45 hover:border-[#E3C070] hover:bg-[#142342] text-[#F3D998] font-semibold text-xs py-2.5 rounded-lg transition-colors"
                    >
                      Message Seller
                    </button>
                    {isShipped && (
                      <button
                        onClick={async () => {
                          await confirmDelivery(order._id || order.id);
                          loadOrders();
                        }}
                        className="flex-1 gold-btn font-bold text-xs py-2.5 px-4 rounded-lg transition-all"
                      >
                        Confirm Delivery
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default OrdersPage;
