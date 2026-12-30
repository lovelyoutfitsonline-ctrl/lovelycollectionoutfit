import React, { useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiChevronLeft, FiBell, FiPackage, FiTag, FiInfo } from 'react-icons/fi';
import { ShopContext } from '../context/ShopContext';

const NotificationsPage = () => {
  const navigate = useNavigate();
  const { notifications, markNotificationsAsRead, loading } = useContext(ShopContext);

  useEffect(() => {
    markNotificationsAsRead();
  }, []);

  const getIcon = (type) => {
    switch (type) {
      case 'order':
        return <FiPackage className="text-[16px] text-[#E3C070]" />;
      case 'offer':
        return <FiTag className="text-[16px] text-[#E3C070]" />;
      default:
        return <FiInfo className="text-[16px] text-[#E3C070]" />;
    }
  };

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
            <h1 className="text-[15px] font-bold gold-text tracking-wide">Notifications</h1>
          </div>
          {notifications.length > 0 && (
            <span className="text-xs font-medium text-[#8E9BB5] tabular-nums">
              {notifications.length} {notifications.length === 1 ? 'update' : 'updates'}
            </span>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 sm:px-6">
        {loading ? (
          <div className="py-16 text-center text-xs text-[#9FAAC0]">Loading updates...</div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-24 text-center">
            <FiBell className="text-3xl text-[#C8AD72] mb-3" />
            <h2 className="text-[15px] font-semibold text-[#F6F2E9] mb-1">All caught up</h2>
            <p className="text-[13px] text-[#9FAAC0] max-w-xs leading-relaxed">
              Order updates and store announcements will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#D4AF63]/15">
            {notifications.map((notif) => (
              <li key={notif._id} className="py-5 flex items-start gap-3.5">
                <div className="mt-0.5 shrink-0">{getIcon(notif.type)}</div>
                <div className="flex-grow min-w-0">
                  <div className="flex justify-between items-baseline gap-3">
                    <h3 className="text-[14px] font-semibold text-[#F3D998] leading-snug">
                      {notif.title}
                    </h3>
                    <span className="text-[11px] text-[#8E9BB5] shrink-0 tabular-nums">
                      {new Date(notif.date).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#C8D0E0] leading-relaxed mt-1">
                    {notif.message}
                  </p>
                </div>
                {!notif.read && (
                  <span className="w-2 h-2 rounded-full bg-red-500 shrink-0 mt-2" />
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
};

export default NotificationsPage;
