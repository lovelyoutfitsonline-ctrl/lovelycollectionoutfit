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
        return <FiPackage className="text-base text-[#E3C070]" />;
      case 'offer':
        return <FiTag className="text-base text-[#E3C070]" />;
      default:
        return <FiInfo className="text-base text-[#E3C070]" />;
    }
  };

  return (
    <div className="w-full min-h-screen bg-transparent pb-24 text-[#F6F2E9]">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0B152B]/95 backdrop-blur-md border-b border-[#D4AF63]/45">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-2">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
            aria-label="Go Back"
          >
            <FiChevronLeft className="text-xl" />
          </button>
          <h1 className="text-[16px] font-bold gold-text tracking-wide">Notifications</h1>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4">
        {loading ? (
          <div className="py-12 text-center text-xs text-[#9FAAC0]">Loading updates...</div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center pt-24 text-center">
            <div className="w-14 h-14 rounded-full bg-[#111E38] border border-[#D4AF63]/40 flex items-center justify-center mb-4">
              <FiBell className="text-2xl text-[#E3C070]" />
            </div>
            <h2 className="text-base font-bold text-[#F6F2E9] mb-1">All caught up</h2>
            <p className="text-sm text-[#9FAAC0] max-w-xs">
              Order updates and store announcements will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#D4AF63]/20">
            {notifications.map((notif) => (
              <div
                key={notif._id}
                className={`py-4 flex items-start gap-3.5 ${
                  notif.read ? '' : 'bg-[#111E38]/75 -mx-4 px-4'
                }`}
              >
                <div className="w-9 h-9 rounded-full bg-[#111E38] border border-[#D4AF63]/40 flex items-center justify-center shrink-0 mt-0.5">
                  {getIcon(notif.type)}
                </div>
                <div className="flex-grow min-w-0">
                  <div className="flex justify-between items-baseline gap-2">
                    <h3 className="text-sm font-bold text-[#F3D998]">{notif.title}</h3>
                    <span className="text-[11px] text-[#9FAAC0] shrink-0">
                      {new Date(notif.date).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-[#C8D0E0] leading-relaxed mt-1">{notif.message}</p>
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
