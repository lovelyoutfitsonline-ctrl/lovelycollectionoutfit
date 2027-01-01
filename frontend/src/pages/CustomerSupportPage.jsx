import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiChevronLeft,
  FiChevronRight,
  FiArrowUpRight,
  FiPhone,
  FiMail,
  FiCopy,
  FiCheck,
  FiHeadphones
} from 'react-icons/fi';
import { FaWhatsapp, FaInstagram } from 'react-icons/fa';

const SUPPORT_PHONE_RAW = '9095000200';
const SUPPORT_PHONE_DISPLAY = '90950 00200';
const SUPPORT_EMAIL = 'lovelyoutfitsonline@gmail.com';
const INSTAGRAM_URL =
  'https://www.instagram.com/lovelyonline.in?utm_source=qr&evlk=dWxrenNldWIyYXI1';

const CustomerSupportPage = () => {
  const navigate = useNavigate();
  const [copiedField, setCopiedField] = useState('');

  const handleCopy = async (value, field) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      // Clipboard API unavailable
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
            <h1 className="text-[15px] font-bold tracking-wide gold-text">
              Customer Support
            </h1>
          </div>
          <span className="text-[11px] font-medium text-[#8E9BB5] tracking-wide">
            𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
          </span>
        </div>
      </header>

      {/* Full-Page Editorial Layout */}
      <main className="max-w-2xl mx-auto px-5 sm:px-6 pt-7">
        {/* Intro */}
        <section className="pb-6 border-b border-[#D4AF63]/20">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8AD72] mb-2">
            <FiHeadphones className="text-sm text-[#E3C070]" />
            <span>Direct Seller Support</span>
          </div>
          <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[#F6F2E9] leading-snug">
            How can we help you?
          </h2>
          <p className="text-[13.5px] text-[#A8B4CA] leading-relaxed mt-2">
            Reach out to our team directly via WhatsApp chat, phone call, or email for order
            tracking, size exchanges, or product questions.
          </p>

          {/* Primary Actions */}
          <div className="grid grid-cols-2 gap-2.5 mt-5">
            <a
              href={`https://wa.me/91${SUPPORT_PHONE_RAW}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 rounded-xl gold-btn text-[13px] font-bold flex items-center justify-center gap-2 transition-all"
            >
              <FaWhatsapp className="text-base" />
              <span>WhatsApp Chat</span>
            </a>
            <a
              href={`tel:${SUPPORT_PHONE_RAW}`}
              className="h-11 rounded-xl border border-[#D4AF63]/50 hover:border-[#E3C070] hover:bg-[#142342] text-[#F3D998] text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <FiPhone className="text-sm text-[#E3C070]" />
              <span>Call Seller</span>
            </a>
          </div>
        </section>

        {/* Direct Contact Details — Hairline Rows */}
        <section className="divide-y divide-[#D4AF63]/15">
          {/* Seller Phone Number */}
          <div className="py-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E9BB5]">
                Seller Phone Number
              </p>
              <a
                href={`tel:${SUPPORT_PHONE_RAW}`}
                className="inline-flex items-center gap-2 text-[15.5px] font-bold text-[#F3D998] hover:text-[#E3C070] tabular-nums tracking-tight mt-1 transition-colors"
              >
                <FiPhone className="text-sm text-[#E3C070] shrink-0" />
                <span>+91 {SUPPORT_PHONE_DISPLAY}</span>
              </a>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(SUPPORT_PHONE_RAW, 'phone')}
              className="h-8 px-3 rounded-lg border border-[#D4AF63]/40 hover:border-[#E3C070] text-[12px] font-semibold text-[#F3D998] flex items-center gap-1.5 transition-colors shrink-0"
              aria-label="Copy seller phone number"
            >
              {copiedField === 'phone' ? (
                <>
                  <FiCheck className="text-xs text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <FiCopy className="text-xs text-[#E3C070]" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {/* WhatsApp Chat */}
          <div className="py-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E9BB5]">
                WhatsApp Chat
              </p>
              <a
                href={`https://wa.me/91${SUPPORT_PHONE_RAW}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[15.5px] font-bold text-[#F3D998] hover:text-[#E3C070] tabular-nums tracking-tight mt-1 transition-colors"
              >
                <FaWhatsapp className="text-base text-emerald-400 shrink-0" />
                <span>+91 {SUPPORT_PHONE_DISPLAY}</span>
              </a>
            </div>
            <a
              href={`https://wa.me/91${SUPPORT_PHONE_RAW}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-lg border border-[#D4AF63]/40 hover:border-[#E3C070] text-[12px] font-semibold text-[#F3D998] flex items-center gap-1 transition-colors shrink-0"
            >
              <span>Chat</span>
              <FiArrowUpRight className="text-xs text-[#E3C070]" />
            </a>
          </div>

          {/* Seller Email */}
          <div className="py-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8E9BB5]">
                Seller Email
              </p>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-[#F3D998] hover:text-[#E3C070] mt-1 break-all transition-colors"
              >
                <FiMail className="text-sm text-[#E3C070] shrink-0" />
                <span>{SUPPORT_EMAIL}</span>
              </a>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(SUPPORT_EMAIL, 'email')}
              className="h-8 px-3 rounded-lg border border-[#D4AF63]/40 hover:border-[#E3C070] text-[12px] font-semibold text-[#F3D998] flex items-center gap-1.5 transition-colors shrink-0"
              aria-label="Copy seller email"
            >
              {copiedField === 'email' ? (
                <>
                  <FiCheck className="text-xs text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <FiCopy className="text-xs text-[#E3C070]" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Helpful Links */}
        <section className="border-t border-[#D4AF63]/20 mt-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C8AD72] pt-6 pb-2">
            Store Info & Policies
          </p>
          <div className="divide-y divide-[#D4AF63]/15">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="py-3.5 flex items-center justify-between hover:text-[#F3D998] transition-colors"
            >
              <div className="flex items-center gap-3">
                <FaInstagram className="text-[20px] text-pink-400 shrink-0" />
                <div className="flex items-baseline gap-2">
                  <span className="text-[14px] font-semibold text-[#F6F2E9]">Instagram</span>
                  <span className="text-[12px] text-[#8E9BB5]">@lovelyonline.in</span>
                </div>
              </div>
              <FiArrowUpRight className="text-[#C8AD72] text-base" />
            </a>

            <button
              onClick={() => navigate('/about')}
              className="w-full py-3.5 flex items-center justify-between text-left hover:text-[#F3D998] transition-colors"
            >
              <span className="text-[14px] font-semibold text-[#F6F2E9]">About Us</span>
              <FiChevronRight className="text-[#C8AD72] text-base" />
            </button>

            <button
              onClick={() => navigate('/terms')}
              className="w-full py-3.5 flex items-center justify-between text-left hover:text-[#F3D998] transition-colors"
            >
              <span className="text-[14px] font-semibold text-[#F6F2E9]">Terms & Conditions</span>
              <FiChevronRight className="text-[#C8AD72] text-base" />
            </button>

            <button
              onClick={() => navigate('/policy')}
              className="w-full py-3.5 flex items-center justify-between text-left hover:text-[#F3D998] transition-colors"
            >
              <span className="text-[14px] font-semibold text-[#F6F2E9]">
                Return & Exchange Policy
              </span>
              <FiChevronRight className="text-[#C8AD72] text-base" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default CustomerSupportPage;
