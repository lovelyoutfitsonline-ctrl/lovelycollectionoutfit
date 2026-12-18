import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiChevronLeft,
  FiChevronRight,
  FiArrowUpRight,
  FiPhone,
  FiCopy,
  FiCheck
} from 'react-icons/fi';
import { FaWhatsapp, FaInstagram } from 'react-icons/fa';

const PHONE_RAW = '9150446886';
const PHONE_DISPLAY = '91504 46886';

const AboutPage = () => {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(PHONE_RAW);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored on non-clipboard contexts
    }
  };

  return (
    <div className="w-full min-h-screen bg-white pb-24">
      {/* Minimal Sticky Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200/80">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-2">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
            aria-label="Go Back"
          >
            <FiChevronLeft className="text-xl" />
          </button>
          <h1 className="text-[15px] font-semibold tracking-[-0.01em] text-neutral-950">
            About Us
          </h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto sm:border-x sm:border-neutral-100 min-h-[calc(100vh-3.5rem)]">
        {/* Editorial Brand Masthead */}
        <section className="px-5 pt-8 pb-7 text-center">
          <img
            src="/icon-192.png"
            alt="Lovelyoutfits"
            className="w-24 h-20 object-contain mx-auto select-none"
          />
          <h2 className="text-[26px] text-neutral-950 tracking-wide mt-2 leading-tight">
            𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭
          </h2>
          <p className="text-[13px] text-neutral-500 mt-1">
            Lovelyoutfits · Online Apparel Store
          </p>
        </section>

        {/* 3-Column Architectural Fact Strip */}
        <section className="grid grid-cols-3 divide-x divide-neutral-200/80 border-y border-neutral-200/80">
          <div className="px-3 py-3.5 text-center">
            <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-neutral-400">
              Founder
            </p>
            <p className="text-[13.5px] font-semibold text-neutral-950 mt-0.5">Dharun</p>
          </div>
          <div className="px-3 py-3.5 text-center">
            <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-neutral-400">
              Since
            </p>
            <p className="text-[13.5px] font-semibold text-neutral-950 tabular-nums mt-0.5">
              2026
            </p>
          </div>
          <div className="px-3 py-3.5 text-center">
            <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-neutral-400">
              Hand Delivery
            </p>
            <p className="text-[13.5px] font-semibold text-neutral-950 mt-0.5 truncate">
              Rayarpalayam
            </p>
          </div>
        </section>

        {/* Business Information — Clean Specification Table */}
        <section className="px-5 pt-7 pb-6">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-neutral-400 mb-3">
            Address & Business Information
          </h3>
          <dl className="divide-y divide-neutral-100 border-t border-b border-neutral-100">
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
              <dt className="text-[12px] font-medium text-neutral-400 sm:w-32 shrink-0">
                Store Type
              </dt>
              <dd className="text-[14px] text-neutral-800 leading-relaxed">
                We are currently operating as an online store.
              </dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
              <dt className="text-[12px] font-medium text-neutral-400 sm:w-32 shrink-0">
                Local Access
              </dt>
              <dd className="text-[14px] text-neutral-800 leading-relaxed">
                Direct purchases and hand delivery are available in{' '}
                <span className="font-semibold text-neutral-950">Rayarpalayam</span>.
              </dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
              <dt className="text-[12px] font-medium text-neutral-400 sm:w-32 shrink-0">
                Track Record
              </dt>
              <dd className="text-[14px] text-neutral-800 leading-relaxed">
                Successfully serving customers since{' '}
                <span className="font-semibold text-neutral-950">2026</span>.
              </dd>
            </div>
          </dl>
        </section>

        {/* Customer Support & Direct Contact */}
        <section className="px-5 pt-2 pb-7">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-neutral-400 mb-3">
            Customer Support & Contact
          </h3>
          <p className="text-[14px] text-neutral-600 leading-relaxed">
            If you have any questions, issues, or concerns regarding your order, please feel free
            to contact us through WhatsApp. We are always happy to help.
          </p>

          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <a
              href={`https://wa.me/91${PHONE_RAW}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-[13px] font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <FaWhatsapp className="text-base text-emerald-400" />
              <span>WhatsApp</span>
            </a>
            <a
              href={`tel:${PHONE_RAW}`}
              className="h-11 rounded-lg bg-white border border-neutral-300 hover:border-neutral-950 text-neutral-950 text-[13px] font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <FiPhone className="text-sm" />
              <span>Call Store</span>
            </a>
          </div>

          {/* Direct Phone Number Row with Copy Action */}
          <div className="mt-4 pt-3.5 border-t border-neutral-100 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-neutral-400">Contact & WhatsApp Number</p>
              <p className="text-[15px] font-semibold text-neutral-950 tabular-nums tracking-tight mt-0.5">
                +91 {PHONE_DISPLAY}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyPhone}
              className="h-8 px-3 rounded-md border border-neutral-200 hover:border-neutral-400 text-[12px] font-medium text-neutral-700 flex items-center gap-1.5 transition-colors"
              aria-label="Copy phone number"
            >
              {copied ? (
                <>
                  <FiCheck className="text-xs text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <FiCopy className="text-xs text-neutral-500" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Social & Policies — Flush Hairline Index */}
        <section className="border-t border-neutral-200/80">
          <div className="px-5 pt-5 pb-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-neutral-400">
              Connect & Policies
            </h3>
          </div>

          <div className="divide-y divide-neutral-100">
            <a
              href="https://chat.whatsapp.com/CwdrdHZ5XYsK8DMOikyws0"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3.5 flex items-center justify-between hover:bg-neutral-50/80 transition-colors"
            >
              <div className="flex items-center gap-3">
                <FaWhatsapp className="text-[17px] text-emerald-600 shrink-0" />
                <span className="text-[14px] font-medium text-neutral-900">WhatsApp Group</span>
              </div>
              <FiArrowUpRight className="text-neutral-400 text-base" />
            </a>

            <a
              href="https://www.instagram.com/lovely_mens_collection?igsh=MWpoMnVlczRyOHE2Nw=="
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3.5 flex items-center justify-between hover:bg-neutral-50/80 transition-colors"
            >
              <div className="flex items-center gap-3">
                <FaInstagram className="text-[17px] text-neutral-800 shrink-0" />
                <div className="flex items-baseline gap-2">
                  <span className="text-[14px] font-medium text-neutral-900">Instagram</span>
                  <span className="text-[12px] text-neutral-400">@lovely_mens_collection</span>
                </div>
              </div>
              <FiArrowUpRight className="text-neutral-400 text-base" />
            </a>

            <button
              onClick={() => navigate('/terms')}
              className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-neutral-50/80 transition-colors text-left"
            >
              <span className="text-[14px] font-medium text-neutral-900">Terms & Conditions</span>
              <FiChevronRight className="text-neutral-400 text-base" />
            </button>

            <button
              onClick={() => navigate('/policy')}
              className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-neutral-50/80 transition-colors text-left"
            >
              <span className="text-[14px] font-medium text-neutral-900">
                Return & Exchange Policy
              </span>
              <FiChevronRight className="text-neutral-400 text-base" />
            </button>
          </div>
        </section>

        {/* Quiet Colophon */}
        <footer className="px-5 py-7 text-center border-t border-neutral-100">
          <p className="text-[11px] text-neutral-400 tracking-wide">
            Lovelyoutfits · Rayarpalayam · Est. 2026
          </p>
        </footer>
      </main>
    </div>
  );
};

export default AboutPage;
