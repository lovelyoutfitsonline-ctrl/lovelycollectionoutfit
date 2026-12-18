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
        return <FiPackage className="text-base text-neutral-700" />;
      case 'offer':
        return <FiTag className="text-base text-neutral-700" />;
      default:
        return <FiInfo className="text-base text-neutral-700" />;
    }
  };

  return (
    <div className="w-full min-h-screen bg-white pb-24">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-2">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
            aria-label="Go Back"
          >
            <FiChevronLeft className="text-xl" />
          </button>
          <h1 className="text-[16px] font-semibold text-neutral-950">Notifications</h1>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4">
        {loading ? (
          <div className="py-12 text-center text-xs text-neutral-400">Loading updates...</div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-24 text-center">
            <div className="w-14 h-14 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
              <FiBell className="text-2xl text-neutral-400" />
            </div>
            <h2 className="text-base font-semibold text-neutral-900 mb-1">All caught up</h2>
            <p className="text-sm text-neutral-500 max-w-xs">
              Order updates and store announcements will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {notifications.map((notif) => (
              <div
                key={notif._id}
                className={`py-4 flex items-start gap-3.5 ${notif.read ? '' : 'bg-neutral-50/70 -mx-4 px-4'}`}
              >
                <div className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center shrink-0 mt-0.5">
                  {getIcon(notif.type)}
                </div>
                <div className="flex-grow min-w-0">
                  <div className="flex justify-between items-baseline gap-2">
                    <h3 className="text-sm font-semibold text-neutral-900">{notif.title}</h3>
                    <span className="text-[11px] text-neutral-400 shrink-0">
                      {new Date(notif.date).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed mt-1">{notif.message}</p>
                </div>
                {!notif.read && (
                  <span className="w-2 h-2 rounded-full bg-red-500 shrink-0 mt-2" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationsPage;
