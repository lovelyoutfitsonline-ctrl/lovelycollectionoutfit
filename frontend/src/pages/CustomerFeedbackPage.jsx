import React, { useState, useEffect, useContext, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiChevronLeft,
  FiMessageCircle,
  FiSend,
  FiX,
  FiStar
} from 'react-icons/fi';
import axios from 'axios';
import { io } from 'socket.io-client';
import { API_BASE_URL, BACKEND_URL } from '../config';
import { AuthContext } from '../context/AuthContext';

const LOCAL_NAME_KEY = 'lovely_feedback_name';
const LOCAL_MY_IDS_KEY = 'lovely_my_feedback_ids';

function formatMessageTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDayLabel(dateStr) {
  if (!dateStr) return 'Recent';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'Recent';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

const CustomerFeedbackPage = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);

  const [feedbackList, setFeedbackList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);

  const [customerName, setCustomerName] = useState(
    () => user?.name || localStorage.getItem(LOCAL_NAME_KEY) || ''
  );
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [myFeedbackIds, setMyFeedbackIds] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_MY_IDS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (user?.name && !customerName) {
      setCustomerName(user.name);
    }
  }, [user?.name]);

  const fetchFeedback = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/feedback`);
      const items = Array.isArray(res.data) ? res.data : [];
      // Chronological chat order: oldest first, latest at bottom (shows cleanly from top down)
      const ordered = [...items].sort((a, b) => {
        const ta = new Date(a.createdAt || a.date || 0).getTime();
        const tb = new Date(b.createdAt || b.date || 0).getTime();
        return ta - tb;
      });
      setFeedbackList(ordered);
    } catch (err) {
      console.error('Error loading feedback:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeedback();
    const socket = io(BACKEND_URL);
    socket.on('feedback-updated', () => {
      fetchFeedback();
    });
    return () => socket.disconnect();
  }, []);

  useEffect(() => {
    if (!composerOpen) return undefined;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 120);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setComposerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [composerOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    const cleanComment = comment.trim();

    if (!cleanName) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (!cleanComment) {
      setErrorMsg('Please type your feedback message.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      localStorage.setItem(LOCAL_NAME_KEY, cleanName);
      const res = await axios.post(`${API_BASE_URL}/feedback`, {
        customerName: cleanName,
        rating,
        comment: cleanComment,
      });

      if (res.data) {
        const newId = res.data._id;
        if (newId) {
          setMyFeedbackIds((prev) => {
            const next = prev.includes(newId) ? prev : [...prev, newId];
            localStorage.setItem(LOCAL_MY_IDS_KEY, JSON.stringify(next));
            return next;
          });
        }
        setFeedbackList((prev) => {
          if (prev.some((f) => f._id === res.data._id)) return prev;
          return [...prev, res.data];
        });
        setComment('');
        setRating(5);
        setComposerOpen(false);
        setTimeout(() => {
          bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to send feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  const isOwnMessage = (item) => {
    if (item._id && myFeedbackIds.includes(item._id)) return true;
    const myName = (user?.name || localStorage.getItem(LOCAL_NAME_KEY) || '').trim().toLowerCase();
    if (myName && String(item.customerName || '').trim().toLowerCase() === myName) return true;
    return false;
  };

  return (
    <div className="w-full min-h-screen bg-[#F5F5F7] pb-28 flex flex-col">
      {/* Clean Sticky Header */}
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
            <div>
              <h1 className="text-[15px] font-semibold text-neutral-950 leading-tight">
                Customer Feedback
              </h1>
              <p className="text-[11px] text-neutral-400 leading-tight">
                {feedbackList.length} {feedbackList.length === 1 ? 'message' : 'messages'}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Feedback Chat Stream (Starts directly at top) */}
      <div className="max-w-2xl mx-auto w-full flex-grow px-4 pt-4 pb-10">
        {loading ? (
          <div className="py-20 flex justify-center">
            <div className="w-6 h-6 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : feedbackList.length === 0 ? (
          <div className="py-24 text-center px-6">
            <div className="w-12 h-12 rounded-full bg-white border border-neutral-200 flex items-center justify-center mx-auto mb-3 text-neutral-400">
              <FiMessageCircle className="text-xl" />
            </div>
            <p className="text-sm font-medium text-neutral-900">No feedback messages yet</p>
            <p className="text-xs text-neutral-500 mt-1">
              Tap the message button below to share your experience.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {feedbackList.map((item, idx) => {
              const mine = isOwnMessage(item);
              const name = item.customerName || 'Customer';
              const initials = name.slice(0, 2).toUpperCase();
              const itemRating = Number(item.rating) || 5;
              const dateVal = item.createdAt || item.date;
              const dayLabel = formatDayLabel(dateVal);
              const prevDayLabel =
                idx > 0 ? formatDayLabel(feedbackList[idx - 1].createdAt || feedbackList[idx - 1].date) : null;
              const showDayDivider = dayLabel !== prevDayLabel;

              return (
                <React.Fragment key={item._id || idx}>
                  {showDayDivider && (
                    <div className="flex justify-center py-2">
                      <span className="text-[11px] font-medium text-neutral-500 bg-neutral-200/70 px-3 py-0.5 rounded-full">
                        {dayLabel}
                      </span>
                    </div>
                  )}

                  <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`flex items-end gap-2 max-w-[85%] ${
                        mine ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      {!mine && (
                        <div className="w-7 h-7 rounded-full bg-white border border-neutral-200 text-neutral-700 text-[10px] font-semibold flex items-center justify-center shrink-0 mb-0.5">
                          {initials}
                        </div>
                      )}

                      <div
                        className={`px-3.5 py-2.5 rounded-2xl ${
                          mine
                            ? 'bg-neutral-900 text-white rounded-br-sm'
                            : 'bg-white text-neutral-900 border border-neutral-200/80 rounded-bl-sm'
                        }`}
                      >
                        {/* Sender Name + Compact Stars */}
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <span
                            className={`text-[11px] font-semibold ${
                              mine ? 'text-neutral-300' : 'text-neutral-600'
                            }`}
                          >
                            {mine ? `${name} (You)` : name}
                          </span>
                          <span className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <FiStar
                                key={s}
                                className={`text-[10px] ${
                                  s <= itemRating
                                    ? 'fill-amber-400 text-amber-400'
                                    : mine
                                      ? 'text-neutral-600'
                                      : 'text-neutral-200'
                                }`}
                              />
                            ))}
                          </span>
                        </div>

                        <p
                          className={`text-[13.5px] leading-relaxed whitespace-pre-line break-words ${
                            mine ? 'text-white' : 'text-neutral-800'
                          }`}
                        >
                          {item.comment}
                        </p>

                        <span
                          className={`block text-[10px] mt-1 text-right ${
                            mine ? 'text-neutral-400' : 'text-neutral-400'
                          }`}
                        >
                          {formatMessageTime(dateVal)}
                        </span>
                      </div>
                    </div>

                    {/* Seller Reply Bubble underneath */}
                    {item.reply && (
                      <div className={`mt-1.5 max-w-[78%] ${mine ? 'mr-1' : 'ml-9'}`}>
                        <div className="bg-white border border-neutral-200/80 border-l-2 border-l-neutral-900 rounded-xl px-3 py-2">
                          <span className="text-[10px] font-semibold text-neutral-500 block">
                            𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭
                          </span>
                          <p className="text-xs text-neutral-700 mt-0.5 leading-relaxed">
                            {item.reply}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Floating Message Button (Bottom-Right above BottomNavBar) */}
      {!composerOpen && (
        <div className="fixed inset-x-0 bottom-20 z-40 pointer-events-none">
          <div className="max-w-2xl mx-auto px-4 flex justify-end">
            <button
              onClick={() => setComposerOpen(true)}
              className="pointer-events-auto w-14 h-14 rounded-full bg-neutral-900 hover:bg-neutral-800 active:scale-95 text-white shadow-[0_10px_28px_rgba(0,0,0,0.22)] flex items-center justify-center transition-all"
              aria-label="Write Feedback"
              title="Write Feedback"
            >
              <FiMessageCircle className="text-[22px]" />
            </button>
          </div>
        </div>
      )}

      {/* Slide-Up Chat Composer Sheet */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[2px] flex items-end justify-center"
          onClick={() => setComposerOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-t-2xl border-t border-neutral-200 px-4 pt-2.5 pb-6 space-y-3 shadow-2xl"
          >
            <div className="w-9 h-1 rounded-full bg-neutral-200 mx-auto" />

            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-950">Write Feedback</span>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-neutral-100 flex items-center justify-center text-neutral-500"
                aria-label="Close"
              >
                <FiX className="text-lg" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your name"
                required
                className="flex-1 h-10 px-3 bg-neutral-100 border border-transparent focus:bg-white focus:border-neutral-300 rounded-lg outline-none text-sm text-neutral-900 placeholder-neutral-400 transition-colors"
              />
              <div className="flex items-center gap-0.5 shrink-0">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-0.5"
                    aria-label={`${star} stars`}
                  >
                    <FiStar
                      className={`text-base ${
                        star <= rating ? 'fill-amber-400 text-amber-500' : 'text-neutral-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows="2"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                placeholder="Message..."
                required
                className="flex-grow px-3.5 py-2.5 bg-neutral-100 border border-transparent focus:bg-white focus:border-neutral-300 rounded-xl outline-none text-sm text-neutral-900 placeholder-neutral-400 resize-none transition-colors"
              />
              <button
                type="submit"
                disabled={submitting || !comment.trim()}
                className="w-11 h-11 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:bg-neutral-200 text-white disabled:text-neutral-400 flex items-center justify-center shrink-0 transition-colors"
                aria-label="Send feedback"
              >
                <FiSend className="text-base" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default CustomerFeedbackPage;
