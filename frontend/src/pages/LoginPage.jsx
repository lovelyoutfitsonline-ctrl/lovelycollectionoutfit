import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { ShopContext } from '../context/ShopContext';
import {
  FiChevronLeft,
  FiChevronRight,
  FiEye,
  FiEyeOff,
  FiLogOut,
  FiCheck,
  FiPackage,
  FiHeart,
  FiMapPin
} from 'react-icons/fi';

const logo = '/lovely-eagle.png';

function getSafeRedirectPath(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^\/(?!\/)/.test(trimmed) || trimmed.includes('\\') || trimmed.includes('://')) {
    return null;
  }
  return trimmed;
}

const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const safeRedirect = getSafeRedirectPath(searchParams.get('redirect'));
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';

  const {
    user,
    isAuthenticated,
    loading: authLoading,
    loginWithPassword,
    registerAccount,
    updateProfile,
    logout,
  } = useContext(AuthContext);
  const { wishlist } = useContext(ShopContext);

  const [mode, setMode] = useState(initialMode); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Account view — inline delivery profile editing
  const [editingAddress, setEditingAddress] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
  });

  useEffect(() => {
    if (isAuthenticated && safeRedirect) {
      navigate(safeRedirect, { replace: true });
    }
  }, [isAuthenticated, safeRedirect, navigate]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        address: user.address || '',
        city: user.city || '',
        state: user.state || '',
        pincode: user.pincode || '',
        landmark: user.landmark || '',
      });
    }
  }, [user]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setErrorMsg('Please enter both username and password.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      if (mode === 'register') {
        await registerAccount({
          username: cleanUsername,
          password,
          name: fullName.trim(),
          phone: phone.trim(),
        });
      } else {
        await loginWithPassword({
          username: cleanUsername,
          password,
        });
      }
      navigate(safeRedirect || '/products', { replace: true });
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
        (mode === 'register'
          ? 'Could not create account. Please try again.'
          : 'Invalid username or password.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile(profileForm);
      setEditingAddress(false);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = () => {
    logout();
    setUsername('');
    setPassword('');
    setErrorMsg('');
    navigate('/products');
  };

  const handleBack = () => {
    const historyIdx = window.history?.state?.idx ?? 0;
    if (!isAuthenticated && safeRedirect) {
      if (safeRedirect === '/checkout') {
        navigate('/cart', { replace: true });
        return;
      }
      if (historyIdx > 0) {
        navigate(-1);
        return;
      }
      navigate('/products', { replace: true });
      return;
    }
    if (historyIdx > 0) {
      navigate(-1);
    } else {
      navigate('/products', { replace: true });
    }
  };

  const inputClass =
    'w-full h-11 px-3.5 bg-[#0B152B] border border-[#D4AF63]/35 focus:border-[#E3C070] rounded-lg outline-none text-[14px] text-[#F6F2E9] placeholder-[#7B8AA8] transition-colors';

  if (authLoading) {
    return (
      <div className="w-full min-h-screen bg-transparent flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#E3C070] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Signed-In Account View
  if (isAuthenticated && user) {
    const addressSummary = [user.address, user.city, user.state, user.pincode]
      .filter(Boolean)
      .join(', ');

    return (
      <div className="w-full min-h-screen bg-transparent pb-24 text-[#F6F2E9]">
      <header className="sticky top-0 z-40 bg-[#0A1326]/95 backdrop-blur-md border-b border-[#D4AF63]/30">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={handleBack}
              className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
              aria-label="Go Back"
            >
              <FiChevronLeft className="text-xl" />
            </button>
            <h1 className="text-[15px] font-bold tracking-wide gold-text">
              Account
            </h1>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-400">
              <FiCheck className="text-xs" />
              Saved
            </span>
          )}
        </div>
      </header>

      <main className="max-w-lg mx-auto min-h-[calc(100vh-3.5rem)]">
          {/* Identity Masthead */}
          <section className="px-5 pt-7 pb-6 border-b border-[#D4AF63]/20">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C8AD72]">
              Signed In
            </p>
            <h2 className="text-[22px] font-bold tracking-tight text-[#F3D998] mt-1">
              {user.name || user.username}
            </h2>
            <p className="text-[13px] text-[#9FAAC0] mt-0.5 font-mono">@{user.username}</p>
            {user.phone && (
              <p className="text-[13px] text-[#C8D0E0] mt-1.5 tabular-nums">{user.phone}</p>
            )}
          </section>

          {/* Hairline Navigation Links */}
          <section className="divide-y divide-[#D4AF63]/20 border-b border-[#D4AF63]/20">
            <button
              onClick={() => navigate('/orders')}
              className="w-full px-5 py-4 flex items-center justify-between hover:bg-[#111E38]/70 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <FiPackage className="text-[17px] text-[#E3C070]" />
                <span className="text-[14px] font-semibold text-[#F6F2E9]">My Orders</span>
              </div>
              <FiChevronRight className="text-[#C8AD72] text-base" />
            </button>

            <button
              onClick={() => navigate('/wishlist')}
              className="w-full px-5 py-4 flex items-center justify-between hover:bg-[#111E38]/70 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <FiHeart className="text-[17px] text-[#E3C070]" />
                <span className="text-[14px] font-semibold text-[#F6F2E9]">Liked Items</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-[#E3C070] font-semibold tabular-nums">{wishlist.length}</span>
                <FiChevronRight className="text-[#C8AD72] text-base" />
              </div>
            </button>

            <div className="px-5 py-4">
              <button
                type="button"
                onClick={() => setEditingAddress((prev) => !prev)}
                className="w-full flex items-center justify-between text-left"
              >
                <div className="flex items-start gap-3 min-w-0 pr-3">
                  <FiMapPin className="text-[17px] text-[#E3C070] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[14px] font-semibold text-[#F6F2E9] block">
                      Delivery Details
                    </span>
                    <span className="text-[12px] text-[#9FAAC0] block truncate mt-0.5">
                      {addressSummary || 'Add phone & shipping address'}
                    </span>
                  </div>
                </div>
                <span className="text-[12px] font-semibold text-[#E3C070] underline underline-offset-2 shrink-0">
                  {editingAddress ? 'Close' : 'Edit'}
                </span>
              </button>

              {editingAddress && (
                <form onSubmit={handleSaveProfile} className="mt-4 pt-4 border-t border-[#D4AF63]/20 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#C8AD72] mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        placeholder="Full name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#C8AD72] mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                        placeholder="10-digit mobile"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#C8AD72] mb-1">
                      Street Address
                    </label>
                    <textarea
                      rows="2"
                      value={profileForm.address}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                      placeholder="House no, street, area"
                      className="w-full px-3.5 py-2.5 bg-[#0B152B] border border-[#D4AF63]/35 focus:border-[#E3C070] rounded-lg outline-none text-[14px] text-[#F6F2E9] placeholder-[#7B8AA8] resize-none transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={profileForm.city}
                      onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                      placeholder="City / Town"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={profileForm.state}
                      onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                      placeholder="State"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={profileForm.pincode}
                      onChange={(e) => setProfileForm({ ...profileForm, pincode: e.target.value })}
                      placeholder="Pincode"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={profileForm.landmark}
                      onChange={(e) => setProfileForm({ ...profileForm, landmark: e.target.value })}
                      placeholder="Landmark (optional)"
                      className={inputClass}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full h-11 rounded-xl gold-btn disabled:opacity-50 text-[13px] font-bold transition-all"
                  >
                    {savingProfile ? 'Saving...' : 'Save Delivery Details'}
                  </button>
                </form>
              )}
            </div>
          </section>

          {/* Sign Out */}
          <div className="px-5 py-6">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full h-11 rounded-xl border border-[#D4AF63]/50 bg-[#111E38] hover:border-[#E3C070] text-[#F3D998] text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <FiLogOut className="text-sm text-[#E3C070]" />
              <span>Sign Out</span>
            </button>
          </div>
        </main>
      </div>
    );
  }

  // Sign In / Create Account View
  return (
    <div className="w-full min-h-screen bg-transparent flex flex-col text-[#F6F2E9]">
      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0A1326]/95 backdrop-blur-md border-b border-[#D4AF63]/30">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center gap-2">
          <button
            onClick={handleBack}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#E3C070] hover:bg-[#142342] transition-colors"
            aria-label="Go Back"
          >
            <FiChevronLeft className="text-xl" />
          </button>
          <span className="text-[15px] font-bold tracking-wide gold-text">
            Account
          </span>
        </div>
      </header>

      <main className="w-full max-w-md mx-auto px-5 pt-8 pb-12 flex-grow">
        {/* Clean Brand Masthead */}
        <div className="text-center mb-7">
          <img
            src={logo}
            alt="𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒"
            className="w-24 h-20 object-contain mx-auto select-none drop-shadow-[0_0_10px_rgba(227,192,112,0.4)]"
          />
          <p className="text-[9px] font-semibold tracking-[0.26em] text-[#C8AD72] uppercase mt-2">
            EST. 2026
          </p>
          <h1 className="text-[22px] gold-text tracking-wide mt-1 leading-tight">
            𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
          </h1>
          <p className="text-[13px] text-[#9FAAC0] mt-1">
            {mode === 'login'
              ? 'Sign in to access your orders and liked items.'
              : 'Create your account to save likes and track orders.'}
          </p>
        </div>

        <div>
          {/* Flush 2-Tab Underline Switcher */}
          <div className="grid grid-cols-2 border-b border-[#D4AF63]/25 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`pb-3 text-[13.5px] font-semibold transition-colors relative ${mode === 'login' ? 'text-[#E3C070]' : 'text-[#8E9BB5] hover:text-[#F6F2E9]'
                }`}
            >
              Sign In
              {mode === 'login' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#E3C070] shadow-[0_0_8px_rgba(227,192,112,0.7)]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`pb-3 text-[13.5px] font-semibold transition-colors relative ${mode === 'register' ? 'text-[#E3C070]' : 'text-[#8E9BB5] hover:text-[#F6F2E9]'
                }`}
            >
              Create Account
              {mode === 'register' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#E3C070] shadow-[0_0_8px_rgba(227,192,112,0.7)]" />
              )}
            </button>
          </div>

          {/* Auth Form */}
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {errorMsg && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-950/70 border border-rose-500/45 text-[12.5px] text-rose-200">
                {errorMsg}
              </div>
            )}

            <div>
              <label
                htmlFor="auth-username"
                className="block text-[12px] font-medium text-[#C8AD72] mb-1.5"
              >
                Username
              </label>
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="e.g. dharun_01"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={inputClass}
                required
              />
              {mode === 'register' && (
                <p className="text-[11px] text-[#8E9BB5] mt-1">
                  3–32 characters using letters, numbers, dots, or underscores.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[12px] font-medium text-[#C8AD72] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 6 characters'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputClass} pr-11`}
                  required
                  minLength={mode === 'register' ? 6 : 1}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-[#C8AD72] hover:text-[#F3D998] transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <FiEyeOff className="text-base" /> : <FiEye className="text-base" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-[12px] font-medium text-[#C8AD72] mb-1.5"
                  >
                    Full Name <span className="text-[#8E9BB5] font-normal">(optional)</span>
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-phone"
                    className="block text-[12px] font-medium text-[#C8AD72] mb-1.5"
                  >
                    Phone Number <span className="text-[#8E9BB5] font-normal">(optional)</span>
                  </label>
                  <input
                    id="auth-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="10-digit mobile number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl gold-btn disabled:opacity-50 text-[14px] font-bold transition-all mt-2"
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>
        </div>

        <p className="text-center text-[12px] text-[#9FAAC0] mt-6">
          {mode === 'login' ? (
            <>
              New here?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                }}
                className="text-[#E3C070] font-semibold underline underline-offset-2"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className="text-[#E3C070] font-semibold underline underline-offset-2"
              >
                Sign in
              </button>
            </>
          )}
        </p>
      </main>
    </div>
  );
};

export default LoginPage;
