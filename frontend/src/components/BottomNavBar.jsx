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
    <nav className="fixed bottom-0 left-0 w-full bg-white/95 backdrop-blur-md border-t border-neutral-200/80 z-50">
      <div className="max-w-lg mx-auto grid grid-cols-5 h-16 px-2">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;

          return (
            <Link
              key={item.path}
              to={item.path}
              className="flex flex-col items-center justify-center gap-1 relative transition-colors"
            >
              <span className="relative flex items-center justify-center">
                <Icon
                  className={`text-[21px] transition-colors ${
                    isActive ? 'text-neutral-950 stroke-[2.3]' : 'text-neutral-400 stroke-[1.7]'
                  }`}
                />
                {item.count > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 bg-neutral-900 text-white text-[10px] font-semibold rounded-full flex items-center justify-center leading-none">
                    {item.count}
                  </span>
                )}
              </span>
              <span
                className={`text-[10px] tracking-wide ${
                  isActive ? 'text-neutral-950 font-semibold' : 'text-neutral-400 font-medium'
                }`}
              >
                {item.name}
              </span>
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[2px] bg-neutral-950 rounded-full" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNavBar;
