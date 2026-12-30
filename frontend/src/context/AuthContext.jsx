import React, { createContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { API_BASE_URL, BACKEND_URL } from '../config';

export const AuthContext = createContext();

const USER_STORAGE_KEY = 'lovely_user';
const TOKEN_STORAGE_KEY = 'lovely_token';
const GUEST_WISHLIST_KEY = 'lovely_guest_wishlist';
const GUEST_BAG_KEY = 'lovely_guest_bag';

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readGuestWishlist() {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readGuestBag() {
  try {
    const raw = localStorage.getItem(GUEST_BAG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => readStoredUser());
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [loading, setLoading] = useState(true);
  const [hasAcceptedPolicies, setHasAcceptedPolicies] = useState(false);

  const persistSession = useCallback((nextUser, nextToken) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }

    if (nextToken !== undefined) {
      setToken(nextToken || '');
      if (nextToken) {
        localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  }, []);

  const logout = useCallback(() => {
    persistSession(null, '');
    setHasAcceptedPolicies(false);
  }, [persistSession]);

  // Verify stored JWT session on mount & pull latest profile + liked items
  useEffect(() => {
    let active = true;
    const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);

    if (!savedToken) {
      // Clear legacy non-account local profile so users sign in with their real username & password
      const legacy = readStoredUser();
      if (legacy && !legacy.username) {
        localStorage.removeItem(USER_STORAGE_KEY);
        setUser(null);
      }
      setLoading(false);
      return;
    }

    axios
      .get(`${API_BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
      .then((res) => {
        if (!active) return;
        if (res.data?.user) {
          persistSession(res.data.user, savedToken);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status === 401) {
          logout();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [persistSession, logout]);

  // Listen for real-time account deletion by seller
  useEffect(() => {
    if (!user?._id || !token) return undefined;
    const socket = io(BACKEND_URL, { auth: { token } });
    socket.emit('join-room', String(user._id));
    socket.on('account-deleted', (payload) => {
      if (!payload?.userId || String(payload.userId) === String(user._id)) {
        logout();
      }
    });
    return () => socket.disconnect();
  }, [user?._id, token, logout]);

  const registerAccount = async ({ username, password, name = '', phone = '' }) => {
    const guestLikedItems = readGuestWishlist();
    const guestBagItems = readGuestBag();
    const res = await axios.post(`${API_BASE_URL}/auth/register`, {
      username,
      password,
      name,
      phone,
      guestLikedItems,
      guestBagItems,
    });
    const { token: newToken, user: newUser } = res.data;
    localStorage.removeItem(GUEST_WISHLIST_KEY);
    localStorage.removeItem(GUEST_BAG_KEY);
    persistSession(newUser, newToken);
    return newUser;
  };

  const loginWithPassword = async ({ username, password }) => {
    const guestLikedItems = readGuestWishlist();
    const guestBagItems = readGuestBag();
    const res = await axios.post(`${API_BASE_URL}/auth/login`, {
      username,
      password,
      guestLikedItems,
      guestBagItems,
    });
    const { token: newToken, user: loggedInUser } = res.data;
    localStorage.removeItem(GUEST_WISHLIST_KEY);
    localStorage.removeItem(GUEST_BAG_KEY);
    persistSession(loggedInUser, newToken);
    return loggedInUser;
  };

  const updateProfile = async (profileDetails) => {
    const mergedLocal = { ...(user || {}), ...(profileDetails || {}) };
    persistSession(mergedLocal);

    if (!token) return mergedLocal;

    try {
      const res = await axios.put(`${API_BASE_URL}/auth/profile`, profileDetails, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.user) {
        persistSession(res.data.user);
        return res.data.user;
      }
    } catch (err) {
      console.error('Error syncing profile details:', err);
    }
    return mergedLocal;
  };

  // Backward-compatible helper used by CheckoutPage to update shipping details
  const login = (profileData) => {
    updateProfile(profileData);
  };

  const updateUserLikedItems = useCallback((nextLikedItems) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, likedItems: nextLikedItems };
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const updateUserBagItems = useCallback((nextBagItems) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, bagItems: nextBagItems };
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const acceptPolicies = () => setHasAcceptedPolicies(true);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        loginWithPassword,
        registerAccount,
        updateProfile,
        updateUserLikedItems,
        updateUserBagItems,
        logout,
        isAuthenticated: Boolean(user && token),
        loading,
        hasAcceptedPolicies,
        acceptPolicies,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
