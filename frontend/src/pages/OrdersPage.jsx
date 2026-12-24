import React, { useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopContext } from '../context/ShopContext';
import { AuthContext } from '../context/AuthContext';
import { FiChevronLeft, FiBox, FiRefreshCw, FiExternalLink } from 'react-icons/fi';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import MediaImage from '../components/MediaImage';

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
      navigate('/login?redirect=/orders');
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
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#0B152B]/95 backdrop-blur-md border-b border-[#D4AF63]/45">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[16px] font-bold gold-text tracking-wide">My Orders</h1>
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

      <div className="max-w-2xl mx-auto px-4 pt-5">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center pt-24">
            <div className="w-8 h-8 border-2 border-[#E3C070] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs text-[#9FAAC0]">Loading your orders...</p>
          </div>
        ) : userOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-20 text-center">
            <div className="w-14 h-14 rounded-full bg-[#111E38] border border-[#D4AF63]/40 flex items-center justify-center mb-4">
              <FiBox className="text-2xl text-[#E3C070]" />
            </div>
            <h2 className="text-base font-bold text-[#F6F2E9] mb-1">No orders yet</h2>
            <p className="text-sm text-[#9FAAC0] max-w-xs mb-6">
              Orders you place will appear here with live status updates.
            </p>
            <button
              onClick={() => navigate('/products')}
              className="gold-btn px-6 py-3 rounded-lg text-sm font-bold transition-all"
            >
              Browse Collection
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {userOrders.map((order) => {
              const currentStatus = order.orderStatus || order.status || 'Confirmed';
              const isDelivered = String(currentStatus).toUpperCase() === 'DELIVERED';
              const isShipped = String(currentStatus).toUpperCase() === 'SHIPPED';

              return (
                <article
                  key={order._id || order.id || order.orderId}
                  className="gold-card rounded-2xl p-5"
                >
                  {/* Order Top Row */}
                  <div className="flex justify-between items-start pb-4 border-b border-[#D4AF63]/20">
                    <div>
                      <p className="text-[11px] text-[#9FAAC0]">Order ID</p>
                      <p className="text-sm font-bold text-[#F6F2E9] mt-0.5">
                        {order.orderId || order.id}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          isDelivered
                            ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                            : 'bg-[#0B152B] text-[#E3C070] border-[#D4AF63]/45'
                        }`}
                      >
                        {currentStatus}
                      </span>
                      <p className="text-[11px] text-[#9FAAC0] mt-1">
                        {order.orderDate
                          ? new Date(order.orderDate).toLocaleDateString()
                          : order.createdAt
                            ? new Date(order.createdAt).toLocaleDateString()
                            : ''}
                      </p>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-[#D4AF63]/15 my-3">
                    {(order.items || []).map((item, idx) => (
                      <div key={idx} className="flex items-center gap-3.5 py-2.5 first:pt-1 last:pb-1">
                        <div className="w-12 h-14 rounded-lg bg-[#0D1830] border border-[#D4AF63]/25 overflow-hidden shrink-0">
                          <MediaImage
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-grow min-w-0">
                          <p className="text-sm font-semibold text-[#F6F2E9] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#9FAAC0] mt-0.5">
                            Qty {item.quantity} · Size {item.size || 'M'} · <span className="text-[#E3C070] font-semibold">₹{item.price}</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Status Progress */}
                  <div className="bg-[#0B152B]/80 rounded-xl p-3.5 border border-[#D4AF63]/25 mt-3">
                    <div className="flex justify-between items-center text-xs mb-2">
                      <span className="text-[#9FAAC0]">Order Progress</span>
                      <span className="font-semibold text-[#F3D998]">{currentStatus}</span>
                    </div>
                    <div className="w-full bg-[#1C2E52] h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-700 ${
                          isDelivered
                            ? 'bg-emerald-400'
                            : 'bg-gradient-to-r from-[#C89F49] to-[#F3D998]'
                        }`}
                        style={{ width: getStatusWidth(currentStatus) }}
                      />
                    </div>

                    {order.trackingLink && (
                      <div className="mt-3 pt-2.5 border-t border-[#D4AF63]/20">
                        <a
                          href={order.trackingLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E3C070] underline underline-offset-2"
                        >
                          <span>Track Package</span>
                          <FiExternalLink className="text-xs" />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Total & Actions */}
                  <div className="flex justify-between items-center mt-4 pt-3 border-t border-[#D4AF63]/20">
                    <span className="text-xs text-[#9FAAC0]">Total Paid</span>
                    <span className="text-base font-bold text-[#E3C070]">₹{order.total}</span>
                  </div>

                  <div className="mt-3.5 flex gap-2.5">
                    <button
                      onClick={() => navigate(`/chat/${order.orderId || order._id || order.id}`)}
                      className="flex-1 bg-[#0B152B] border border-[#D4AF63]/55 hover:border-[#E3C070] hover:bg-[#162647] text-[#F3D998] font-semibold text-xs py-2.5 rounded-lg transition-colors"
                    >
                      Message Seller
                    </button>
                    {isShipped && (
                      <button
                        onClick={() => confirmDelivery(order._id || order.id)}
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
      </div>
    </div>
  );
};

export default OrdersPage;
