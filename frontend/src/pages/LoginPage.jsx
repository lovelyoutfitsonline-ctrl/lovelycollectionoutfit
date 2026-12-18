import React, { useState, useContext } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { FiChevronLeft, FiArrowRight, FiShield } from 'react-icons/fi';

const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect') || '/checkout';
  const { login, user } = useContext(AuthContext);

  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
    city: user?.city || '',
    state: user?.state || '',
    pincode: user?.pincode || '',
    landmark: user?.landmark || '',
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (formData.name && formData.phone && formData.address && formData.pincode) {
      login(formData);
      navigate(redirectTarget);
    } else {
      alert('Please fill in all required details (Name, Phone Number, Address, Pincode)');
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 bg-white border border-neutral-200 focus:border-neutral-900 rounded-lg outline-none text-sm text-neutral-900 placeholder-neutral-400 transition-colors';

  return (
    <div className="w-full min-h-screen bg-white flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center gap-2">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
            aria-label="Go Back"
          >
            <FiChevronLeft className="text-xl" />
          </button>
          <span className="text-[15px] font-semibold text-neutral-950">Delivery Details</span>
        </div>
      </header>

      <div className="w-full max-w-md mx-auto px-5 py-7 flex-grow">
        <div className="mb-6">
          <p className="text-sm text-neutral-500">
            𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭
          </p>
          <h1 className="text-xl font-semibold text-neutral-950 mt-1">
            Where should we deliver?
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Enter your contact and shipping address to place or track orders.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              name="name"
              type="text"
              placeholder="Your full name"
              className={inputClass}
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <input
              name="phone"
              type="tel"
              placeholder="10-digit mobile number"
              className={inputClass}
              value={formData.phone}
              onChange={handleChange}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1.5">
              Shipping Address <span className="text-red-500">*</span>
            </label>
            <textarea
              name="address"
              placeholder="House no, building, street, area"
              rows="2"
              className={`${inputClass} resize-none`}
              value={formData.address}
              onChange={handleChange}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                City / Town
              </label>
              <input
                name="city"
                type="text"
                placeholder="City"
                className={inputClass}
                value={formData.city}
                onChange={handleChange}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">State</label>
              <input
                name="state"
                type="text"
                placeholder="State"
                className={inputClass}
                value={formData.state}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Pincode <span className="text-red-500">*</span>
              </label>
              <input
                name="pincode"
                type="text"
                placeholder="6-digit pincode"
                className={inputClass}
                value={formData.pincode}
                onChange={handleChange}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">Landmark</label>
              <input
                name="landmark"
                type="text"
                placeholder="Optional"
                className={inputClass}
                value={formData.landmark}
                onChange={handleChange}
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-neutral-900 hover:bg-neutral-800 text-white font-medium py-3.5 rounded-lg text-sm flex items-center justify-center gap-2 transition-colors mt-2"
          >
            <span>Continue</span>
            <FiArrowRight className="text-base" />
          </button>
        </form>

        <div className="flex items-center justify-center gap-1.5 text-neutral-400 text-xs mt-6">
          <FiShield className="text-sm" />
          <span>Your address is only used to deliver and track your orders.</span>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
