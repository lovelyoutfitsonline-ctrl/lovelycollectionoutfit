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
  const { user } = useContext(AuthContext);
  const { orders: contextOrders, confirmDelivery, refetchOrders } = useContext(ShopContext);
  const [orders, setOrders] = useState(contextOrders || []);
  const [isLoading, setIsLoading] = useState(true);

  const loadOrders = async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${API_BASE_URL}/orders`);
      setOrders(response.data);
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
    if (!user) {
      navigate('/login');
    } else {
      loadOrders();
    }
  }, [user, navigate]);

  const userDigits = String(user?.phone || '').replace(/\D/g, '');
  const userOrders = orders.filter((order) => {
    if (!user) return false;
    const phoneDigits = String(order.customerPhone || '').replace(/\D/g, '');
    const customerDigits = String(order.customerId || '').replace(/\D/g, '');

    return (
      order.customerPhone === user.phone ||
      order.customerId === user.phone ||
      (userDigits.length >= 7 &&
        phoneDigits.length >= 7 &&
        (userDigits.endsWith(phoneDigits) || phoneDigits.endsWith(userDigits))) ||
      (userDigits.length >= 7 &&
        customerDigits.length >= 7 &&
        (userDigits.endsWith(customerDigits) || customerDigits.endsWith(userDigits)))
    );
  });

  const getStatusWidth = (status) => {
    const s = String(status || '').toUpperCase();
    if (s === 'DELIVERED') return '100%';
    if (s === 'SHIPPED') return '80%';
    if (s === 'PACKED') return '55%';
    if (s === 'CONFIRMED' || s === 'PROCESSING') return '35%';
    return '25%';
  };

  if (!user) return null;

  return (
    <div className="w-full min-h-screen bg-neutral-50 pb-24">
      {/* Sticky Header */}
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
            <h1 className="text-[16px] font-semibold text-neutral-950">My Orders</h1>
          </div>
          <button
            onClick={loadOrders}
            disabled={isLoading}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-700 hover:bg-neutral-100 transition-colors"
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
            <div className="w-8 h-8 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs text-neutral-500">Loading your orders...</p>
          </div>
        ) : userOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-20 text-center">
            <div className="w-14 h-14 rounded-full bg-neutral-200/70 flex items-center justify-center mb-4">
              <FiBox className="text-2xl text-neutral-500" />
            </div>
            <h2 className="text-base font-semibold text-neutral-900 mb-1">No orders yet</h2>
            <p className="text-sm text-neutral-500 max-w-xs mb-6">
              Orders you place will appear here with live status updates.
            </p>
            <button
              onClick={() => navigate('/products')}
              className="bg-neutral-900 hover:bg-neutral-800 text-white px-6 py-3 rounded-lg text-sm font-medium transition-colors"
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
                  className="bg-white border border-neutral-200/80 rounded-xl p-5"
                >
                  {/* Order Top Row */}
                  <div className="flex justify-between items-start pb-4 border-b border-neutral-100">
                    <div>
                      <p className="text-[11px] text-neutral-400">Order ID</p>
                      <p className="text-sm font-semibold text-neutral-950 mt-0.5">
                        {order.orderId || order.id}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                          isDelivered
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-neutral-100 text-neutral-800 border-neutral-200'
                        }`}
                      >
                        {currentStatus}
                      </span>
                      <p className="text-[11px] text-neutral-400 mt-1">
                        {order.orderDate
                          ? new Date(order.orderDate).toLocaleDateString()
                          : order.createdAt
                            ? new Date(order.createdAt).toLocaleDateString()
                            : ''}
                      </p>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="divide-y divide-neutral-100 my-3">
                    {(order.items || []).map((item, idx) => (
                      <div key={idx} className="flex items-center gap-3.5 py-2.5 first:pt-1 last:pb-1">
                        <div className="w-12 h-14 rounded-md bg-neutral-100 overflow-hidden shrink-0">
                          <MediaImage
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-grow min-w-0">
                          <p className="text-sm font-medium text-neutral-900 truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-neutral-500 mt-0.5">
                            Qty {item.quantity} · Size {item.size || 'M'} · ₹{item.price}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Status Progress */}
                  <div className="bg-neutral-50 rounded-lg p-3.5 border border-neutral-100 mt-3">
                    <div className="flex justify-between items-center text-xs mb-2">
                      <span className="text-neutral-500">Order Progress</span>
                      <span className="font-medium text-neutral-900">{currentStatus}</span>
                    </div>
                    <div className="w-full bg-neutral-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-700 ${
                          isDelivered ? 'bg-emerald-600' : 'bg-neutral-900'
                        }`}
                        style={{ width: getStatusWidth(currentStatus) }}
                      />
                    </div>

                    {order.trackingLink && (
                      <div className="mt-3 pt-2.5 border-t border-neutral-200/70">
                        <a
                          href={order.trackingLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-900 underline underline-offset-2"
                        >
                          <span>Track Package</span>
                          <FiExternalLink className="text-xs" />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Total & Actions */}
                  <div className="flex justify-between items-center mt-4 pt-3 border-t border-neutral-100">
                    <span className="text-xs text-neutral-500">Total Paid</span>
                    <span className="text-base font-semibold text-neutral-950">₹{order.total}</span>
                  </div>

                  <div className="mt-3.5 flex gap-2.5">
                    <button
                      onClick={() => navigate(`/chat/${order.orderId || order._id || order.id}`)}
                      className="flex-1 bg-white border border-neutral-300 hover:border-neutral-900 text-neutral-900 font-medium text-xs py-2.5 rounded-lg transition-colors"
                    >
                      Message Seller
                    </button>
                    {isShipped && (
                      <button
                        onClick={() => confirmDelivery(order._id || order.id)}
                        className="flex-1 bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs py-2.5 px-4 rounded-lg transition-colors"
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
