import React, { useContext, useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShopContext } from '../context/ShopContext';
import { FiChevronLeft, FiSend, FiMessageSquare } from 'react-icons/fi';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import MediaImage from '../components/MediaImage';

const ChatPage = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { orders, submitFeedback } = useContext(ShopContext);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [messageText, setMessageText] = useState('');
  const [messagesList, setMessagesList] = useState([]);
  const [isSending, setIsSending] = useState(false);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (orders && orders.length > 0) {
      const found = orders.find(
        (o) => o.orderId === orderId || o._id === orderId || o.id === orderId
      );
      if (found) {
        setOrder(found);
        setLoading(false);
      }
    }
  }, [orders, orderId]);

  useEffect(() => {
    if (order) {
      const fetchFeedbacks = async () => {
        try {
          const response = await axios.get(`${API_BASE_URL}/feedback`);
          const customerNameFilter = order.customerName || 'Customer';
          const filtered = response.data.filter(
            (m) => m.customerName === customerNameFilter
          );
          setMessagesList(filtered);
        } catch (error) {
          console.error('Error loading chat messages:', error);
        }
      };

      fetchFeedbacks();
      const interval = setInterval(fetchFeedbacks, 4000);
      return () => clearInterval(interval);
    }
  }, [order]);

  useEffect(() => {
    scrollToBottom();
  }, [messagesList]);

  const handleSendMessage = async () => {
    if (!messageText.trim() || !order) return;
    setIsSending(true);

    const feedbackData = {
      customerName: order.customerName || 'Customer',
      rating: 5,
      comment: messageText.trim(),
      productId: order.items[0]?.productId || null,
    };

    try {
      const response = await submitFeedback(feedbackData);
      if (response) {
        setMessagesList((prev) => [...prev, response]);
        setMessageText('');
        setTimeout(scrollToBottom, 50);
      }
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsSending(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full min-h-screen bg-transparent flex flex-col items-center justify-center p-6 text-[#F6F2E9]">
        <div className="w-8 h-8 border-2 border-[#E3C070] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs text-[#9FAAC0]">Loading conversation...</p>
      </div>
    );
  }

  const firstItem = order?.items?.[0];

  return (
    <div className="w-full h-screen bg-transparent flex flex-col overflow-hidden text-[#F6F2E9]">
      {/* Header */}
      <header className="bg-[#0B152B]/95 backdrop-blur-md border-b border-[#D4AF63]/45 px-4 h-14 flex items-center justify-between flex-shrink-0 z-10">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => navigate('/orders')}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors shrink-0"
            aria-label="Back to orders"
          >
            <FiChevronLeft className="text-xl" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm font-bold gold-text truncate">Message Seller</h1>
            <p className="text-[11px] text-[#C8AD72] truncate">
              Order #{order.orderId || order.id}
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-2.5 py-0.5 rounded-full shrink-0">
          Support
        </span>
      </header>

      {/* Order Context Strip */}
      <div className="bg-[#0D1A33]/90 border-b border-[#D4AF63]/25 px-4 py-2.5 flex items-center gap-3 flex-shrink-0">
        {firstItem?.image && (
          <div className="w-10 h-12 rounded-md bg-[#091224] border border-[#D4AF63]/30 overflow-hidden shrink-0">
            <MediaImage
              src={firstItem.image}
              alt={firstItem.name}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="flex-grow min-w-0">
          <p className="text-xs font-semibold text-[#F6F2E9] truncate">
            {firstItem?.name || 'Order Item'}
          </p>
          <p className="text-[11px] text-[#9FAAC0] mt-0.5">
            <span className="text-[#E3C070] font-semibold">₹{order.total}</span> · Size {firstItem?.size || 'M'} · Qty {firstItem?.quantity || 1}
          </p>
        </div>
        <span className="text-[11px] font-semibold text-[#F3D998] bg-[#162647] border border-[#D4AF63]/35 px-2.5 py-0.5 rounded-full shrink-0">
          {order.status || 'Processing'}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-grow overflow-y-auto px-4 py-5 space-y-3 max-w-2xl w-full mx-auto">
        {messagesList.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-full bg-[#111E38] border border-[#D4AF63]/40 text-[#E3C070] flex items-center justify-center mb-3">
              <FiMessageSquare className="text-xl" />
            </div>
            <h3 className="text-sm font-bold text-[#F6F2E9]">Start a conversation</h3>
            <p className="text-xs text-[#9FAAC0] max-w-xs mt-1">
              Have a question about sizing, delivery, or this order? Send us a message below.
            </p>
          </div>
        ) : (
          messagesList.map((msg) => (
            <div key={msg._id} className="space-y-2.5">
              {/* Customer Message */}
              <div className="flex justify-end">
                <div className="bg-[#192D56] border border-[#E3C070]/60 text-[#F6F2E9] rounded-2xl rounded-br-sm px-4 py-2.5 max-w-[80%]">
                  <p className="text-sm leading-relaxed break-words">{msg.comment}</p>
                  <span className="text-[10px] text-[#C8AD72] block mt-1 text-right">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>

              {/* Seller Reply */}
              {msg.reply && (
                <div className="flex justify-start">
                  <div className="bg-[#111E38] text-[#F6F2E9] rounded-2xl rounded-bl-sm px-4 py-2.5 max-w-[80%] border border-[#D4AF63]/35">
                    <span className="text-[10px] font-bold text-[#E3C070] block mb-0.5">
                      𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
                    </span>
                    <p className="text-sm leading-relaxed break-words text-[#E8E3D8]">
                      {msg.reply}
                    </p>
                    <span className="text-[10px] text-[#9FAAC0] block mt-1">
                      {new Date(msg.updatedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <div className="bg-[#0B152B]/95 border-t border-[#D4AF63]/40 px-4 py-3 flex-shrink-0">
        <div className="max-w-2xl mx-auto flex gap-2 items-center">
          <input
            type="text"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSendMessage();
            }}
            placeholder="Write a message..."
            className="flex-grow h-11 px-4 bg-[#111E38] border border-[#D4AF63]/35 focus:border-[#E3C070] rounded-xl text-sm text-[#F6F2E9] placeholder-[#7B8AA8] outline-none transition-colors"
          />
          <button
            disabled={isSending || !messageText.trim()}
            onClick={handleSendMessage}
            className="w-11 h-11 gold-btn disabled:opacity-40 rounded-xl transition-all flex items-center justify-center shrink-0"
            aria-label="Send message"
          >
            <FiSend className="text-base" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
