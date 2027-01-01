import React, { useState, useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import ProductsPage from './pages/ProductsPage'
import ProductDetailPage from './pages/ProductDetailPage'
import CartPage from './pages/CartPage'
import WishlistPage from './pages/WishlistPage'
import OrdersPage from './pages/OrdersPage'
import ChatPage from './pages/ChatPage'
import BottomNavBar from './components/BottomNavBar'
import { ShopProvider } from './context/ShopContext'
import { AuthProvider } from './context/AuthContext'
import LoginPage from './pages/LoginPage'
import TermsPage from './pages/TermsPage'
import PolicyPage from './pages/PolicyPage'
import CheckoutPage from './pages/CheckoutPage'
import NotificationsPage from './pages/NotificationsPage'
import OffersPage from './pages/OffersPage'
import AboutPage from './pages/AboutPage'
import CustomerSupportPage from './pages/CustomerSupportPage'
import AdminMediaPage from './pages/AdminMediaPage'
import CustomerFeedbackPage from './pages/CustomerFeedbackPage'
import CustomerOrdersFeedPage from './pages/CustomerOrdersFeedPage'
import SplashEffect from './components/SplashEffect'

function App() {
  const location = useLocation();
  const noNavPages = ['/login', '/terms', '/policy', '/admin'];
  const showBottomNav = !noNavPages.includes(location.pathname) && !location.pathname.startsWith('/chat');
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);

  // Non-blocking 1.5s splash overlay: products load immediately underneath at t=0ms
  useEffect(() => {
    const fadeTimer = setTimeout(() => setSplashFading(true), 1200);
    const hideTimer = setTimeout(() => setShowSplash(false), 1500);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  return (
    <AuthProvider>
      <ShopProvider>
        {showSplash && <SplashEffect fadingOut={splashFading} />}
        <div className="flex flex-col min-h-screen">
          <main className="flex-grow">
            <Routes>
              <Route path="/" element={<ProductsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/policy" element={<PolicyPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/support" element={<CustomerSupportPage />} />
              <Route path="/feedback" element={<CustomerFeedbackPage />} />
              <Route path="/customer-orders" element={<CustomerOrdersFeedPage />} />
              <Route path="/admin" element={<AdminMediaPage />} />
              <Route path="/offers" element={<OffersPage />} />
              <Route path="/product/:id" element={<ProductDetailPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/chat/:orderId" element={<ChatPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/profile" element={<LoginPage />} />
            </Routes>
          </main>
          {showBottomNav && <BottomNavBar />}
        </div>
      </ShopProvider>
    </AuthProvider>
  )
}

export default App
