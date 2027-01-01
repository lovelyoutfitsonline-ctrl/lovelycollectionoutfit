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

const PHONE_RAW = '9150446886';
const PHONE_DISPLAY = '91504 46886';
const SUPPORT_PHONE_RAW = '9095000200';
const SUPPORT_PHONE_DISPLAY = '90950 00200';
const EMAIL_ADDRESS = 'lovelyoutfitsonline@gmail.com';
const INSTAGRAM_URL =
  'https://www.instagram.com/lovelyonline.in?utm_source=qr&evlk=dWxrenNldWIyYXI1';
const logo = '/lovely-eagle.png';

const AboutPage = () => {
  const navigate = useNavigate();
  const [copiedField, setCopiedField] = useState('');

  const handleCopy = async (text, field) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(''), 1800);
    } catch {
      // Fallback ignored on non-clipboard contexts
    }
  };

  return (
    <div className="w-full min-h-screen bg-transparent pb-24 text-[#F6F2E9]">
      {/* Minimal Sticky Top Bar */}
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
              About Us
            </h1>
          </div>
          <span className="text-[11px] font-medium text-[#8E9BB5] tracking-wide">
            𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
          </span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto min-h-[calc(100vh-3.5rem)]">
        {/* Editorial Brand Masthead */}
        <section className="px-5 pt-8 pb-7 text-center">
          <img
            src={logo}
            alt="𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒"
            className="w-28 h-22 object-contain mx-auto select-none drop-shadow-[0_0_10px_rgba(227,192,112,0.4)]"
          />
          <p className="text-[9px] font-semibold tracking-[0.26em] text-[#C8AD72] uppercase mt-2">
            EST. 2026
          </p>
          <h2 className="text-[26px] gold-text tracking-wide mt-1 leading-tight">
            𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒
          </h2>
          <p className="text-[11px] text-[#C8AD72] tracking-[0.16em] uppercase mt-1">
            STYLE · COMFORT · CONFIDENCE
          </p>
        </section>

        {/* 3-Column Architectural Fact Strip */}
        <section className="grid grid-cols-3 divide-x divide-[#D4AF63]/25 border-y border-[#D4AF63]/30 bg-[#0D1A33]/75">
          <div className="px-3 py-3.5 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#C8AD72]">
              Founder
            </p>
            <p className="text-[13.5px] font-bold text-[#F3D998] mt-0.5">Dharun</p>
          </div>
          <div className="px-3 py-3.5 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#C8AD72]">
              Since
            </p>
            <p className="text-[13.5px] font-bold text-[#F3D998] tabular-nums mt-0.5">
              2024
            </p>
          </div>
          <div className="px-3 py-3.5 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#C8AD72]">
              Hand Delivery
            </p>
            <p className="text-[13.5px] font-bold text-[#F3D998] mt-0.5 truncate">
              Rayarpalayam
            </p>
          </div>
        </section>

        {/* Business Information — Clean Specification Table */}
        <section className="px-5 pt-7 pb-6">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#E3C070] mb-3">
            Address & Business Information
          </h3>
          <dl className="divide-y divide-[#D4AF63]/20 border-t border-b border-[#D4AF63]/25">
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
              <dt className="text-[12px] font-semibold text-[#C8AD72] sm:w-32 shrink-0">
                Store Type
              </dt>
              <dd className="text-[14px] text-[#E8E3D8] leading-relaxed">
                We are currently operating as an online store.
              </dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
              <dt className="text-[12px] font-semibold text-[#C8AD72] sm:w-32 shrink-0">
                Local Access
              </dt>
              <dd className="text-[14px] text-[#E8E3D8] leading-relaxed">
                Direct purchases and hand delivery are available in{' '}
                <span className="font-bold text-[#F3D998]">Rayarpalayam</span>.
              </dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
              <dt className="text-[12px] font-semibold text-[#C8AD72] sm:w-32 shrink-0">
                Track Record
              </dt>
              <dd className="text-[14px] text-[#E8E3D8] leading-relaxed">
                Successfully serving customers since{' '}
                <span className="font-bold text-[#F3D998]">2024</span>.
              </dd>
            </div>
          </dl>
        </section>

        {/* Customer Support & Direct Contact */}
        <section className="px-5 pt-2 pb-7">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#E3C070] mb-3">
            Customer Support & Contact
          </h3>
          <p className="text-[14px] text-[#C8D0E0] leading-relaxed">
            If you have any questions, issues, or concerns regarding your order, please feel free
            to contact us through WhatsApp. We are always happy to help.
          </p>

          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <a
              href={`https://wa.me/91${SUPPORT_PHONE_RAW}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 rounded-xl gold-btn text-[13px] font-bold flex items-center justify-center gap-2 transition-all"
            >
              <FaWhatsapp className="text-base" />
              <span>WhatsApp</span>
            </a>
            <a
              href={`tel:${SUPPORT_PHONE_RAW}`}
              className="h-11 rounded-xl bg-[#111E38] border border-[#D4AF63]/55 hover:border-[#E3C070] text-[#F3D998] text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <FiPhone className="text-sm text-[#E3C070]" />
              <span>Call Support</span>
            </a>
          </div>

          {/* Direct Phone & Email Rows with Copy Actions */}
          <div className="mt-4 divide-y divide-[#D4AF63]/20 border-t border-[#D4AF63]/20">
            <div className="py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-[#9FAAC0]">Customer Support & WhatsApp Chat</p>
                <p className="text-[15px] font-bold text-[#F3D998] tabular-nums tracking-tight mt-0.5">
                  +91 {SUPPORT_PHONE_DISPLAY}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(SUPPORT_PHONE_RAW, 'support')}
                className="h-8 px-3 rounded-lg bg-[#111E38] border border-[#D4AF63]/45 hover:border-[#E3C070] text-[12px] font-semibold text-[#F3D998] flex items-center gap-1.5 transition-colors shrink-0"
                aria-label="Copy support number"
              >
                {copiedField === 'support' ? (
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

            <div className="py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-[#9FAAC0]">Store Contact Number</p>
                <p className="text-[15px] font-bold text-[#F3D998] tabular-nums tracking-tight mt-0.5">
                  +91 {PHONE_DISPLAY}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(PHONE_RAW, 'phone')}
                className="h-8 px-3 rounded-lg bg-[#111E38] border border-[#D4AF63]/45 hover:border-[#E3C070] text-[12px] font-semibold text-[#F3D998] flex items-center gap-1.5 transition-colors shrink-0"
                aria-label="Copy phone number"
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

            <div className="py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-[#9FAAC0]">Email Support</p>
                <a
                  href={`mailto:${EMAIL_ADDRESS}`}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#F3D998] hover:text-[#E3C070] transition-colors mt-0.5 break-all"
                >
                  <FiMail className="text-sm text-[#E3C070] shrink-0" />
                  <span>{EMAIL_ADDRESS}</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(EMAIL_ADDRESS, 'email')}
                className="h-8 px-3 rounded-lg bg-[#111E38] border border-[#D4AF63]/45 hover:border-[#E3C070] text-[12px] font-semibold text-[#F3D998] flex items-center gap-1.5 transition-colors shrink-0"
                aria-label="Copy email address"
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
          </div>
        </section>

        {/* Social & Policies — Flush Hairline Index */}
        <section className="border-t border-[#D4AF63]/25">
          <div className="px-5 pt-5 pb-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#E3C070]">
              Connect & Policies
            </h3>
          </div>

          <div className="divide-y divide-[#D4AF63]/20">
            <a
              href="https://chat.whatsapp.com/CwdrdHZ5XYsK8DMOikyws0"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3.5 flex items-center justify-between hover:bg-[#111E38]/70 transition-colors"
            >
              <div className="flex items-center gap-3">
                <FaWhatsapp className="text-[17px] text-[#E3C070] shrink-0" />
                <span className="text-[14px] font-semibold text-[#F6F2E9]">WhatsApp Group</span>
              </div>
              <FiArrowUpRight className="text-[#C8AD72] text-base" />
            </a>

            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3.5 flex items-center justify-between hover:bg-[#111E38]/70 transition-colors"
            >
              <div className="flex items-center gap-3">
                <FaInstagram className="text-[20px] text-pink-400 shrink-0" />
                <div className="flex items-baseline gap-2">
                  <span className="text-[14px] font-semibold text-[#F6F2E9]">Instagram</span>
                  <span className="text-[12px] text-[#9FAAC0]">@lovelyonline.in</span>
                </div>
              </div>
              <FiArrowUpRight className="text-[#C8AD72] text-base" />
            </a>

            <button
              onClick={() => navigate('/support')}
              className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-[#111E38]/70 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <FiHeadphones className="text-[17px] text-[#E3C070] shrink-0" />
                <span className="text-[14px] font-semibold text-[#F6F2E9]">Customer Support</span>
              </div>
              <FiChevronRight className="text-[#C8AD72] text-base" />
            </button>

            <button
              onClick={() => navigate('/terms')}
              className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-[#111E38]/70 transition-colors text-left"
            >
              <span className="text-[14px] font-semibold text-[#F6F2E9]">Terms & Conditions</span>
              <FiChevronRight className="text-[#C8AD72] text-base" />
            </button>

            <button
              onClick={() => navigate('/policy')}
              className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-[#111E38]/70 transition-colors text-left"
            >
              <span className="text-[14px] font-semibold text-[#F6F2E9]">
                Return & Exchange Policy
              </span>
              <FiChevronRight className="text-[#C8AD72] text-base" />
            </button>
          </div>
        </section>

        {/* Quiet Colophon */}
        <footer className="px-5 py-7 text-center border-t border-[#D4AF63]/20">
          <p className="text-[11px] text-[#C8AD72] tracking-wide">
            𝐋𝐎𝐕𝐄𝐋𝐘 𝐎𝐔𝐓𝐅𝐈𝐓𝐒 · Rayarpalayam · Since 2024
          </p>
        </footer>
      </main>
    </div>
  );
};

export default AboutPage;
