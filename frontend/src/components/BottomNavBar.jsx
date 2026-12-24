import React, { useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiHome, FiHeart, FiShoppingBag, FiPackage, FiTag } from 'react-icons/fi';
import { ShopContext } from '../context/ShopContext';

const BottomNavBar = () => {
  const location = useLocation();
  const { cart, wishlist } = useContext(ShopContext);

  const navItems = [
    { name: 'Orders', path: '/orders', icon: FiPackage },
    { name: 'Wishlist', path: '/wishlist', icon: FiHeart, count: wishlist.length },
    { name: 'Shop', path: '/products', icon: FiHome },
    { name: 'Bag', path: '/cart', icon: FiShoppingBag, count: cart.length },
    { name: 'Offers', path: '/offers', icon: FiTag },
  ];

  return (
    <nav className="fixed bottom-0 left-0 w-full bg-[#091224]/95 backdrop-blur-xl border-t border-[#D4AF63]/55 shadow-[0_-8px_28px_rgba(0,0,0,0.45)] z-50">
      <div className="max-w-lg mx-auto grid grid-cols-5 h-16 px-1">
        {navItems.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (item.path === '/products' && location.pathname === '/');
          const Icon = item.icon;

          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center justify-center gap-1 relative transition-all ${
                isActive
                  ? 'bg-gradient-to-b from-[#D4AF63]/28 via-[#D4AF63]/10 to-transparent'
                  : 'hover:bg-[#132240]/60'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 inset-x-2 h-[2px] bg-[#E3C070] shadow-[0_0_10px_rgba(227,192,112,0.9)]" />
              )}
              <span className="relative flex items-center justify-center">
                <Icon
                  className={`text-[21px] transition-colors ${
                    isActive
                      ? 'text-[#F3D998] stroke-[2.4] drop-shadow-[0_0_8px_rgba(227,192,112,0.5)]'
                      : 'text-[#D4AF63] stroke-[2]'
                  }`}
                />
                {item.count > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 bg-[#E3C070] text-[#0A1326] text-[10px] font-extrabold rounded-full flex items-center justify-center leading-none shadow-[0_0_8px_rgba(227,192,112,0.6)]">
                    {item.count}
                  </span>
                )}
              </span>
              <span
                className={`text-[10.5px] tracking-wide ${
                  isActive ? 'text-[#F3D998] font-bold' : 'text-[#C8AD72] font-semibold'
                }`}
              >
                {item.name}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNavBar;
