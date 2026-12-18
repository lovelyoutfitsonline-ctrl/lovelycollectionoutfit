import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiChevronLeft,
  FiPhone,
  FiChevronRight,
  FiExternalLink,
  FiMapPin,
  FiFileText,
  FiRefreshCw
} from 'react-icons/fi';
import { FaWhatsapp, FaInstagram } from 'react-icons/fa';

const logo = '/image_imgupscaler.ai_V1_Fast__2K-removebg-preview-Photoroom.png';

const AboutPage = () => {
  const navigate = useNavigate();

  return (
    <div className="w-full min-h-screen bg-white pb-24">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-2">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-neutral-800 hover:bg-neutral-100 transition-colors"
            aria-label="Go Back"
          >
            <FiChevronLeft className="text-xl" />
          </button>
          <h1 className="text-[16px] font-semibold text-neutral-950">About Us</h1>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-6 space-y-8">
        {/* Clean Brand Intro */}
        <section className="flex items-center gap-4 pb-6 border-b border-neutral-100">
          <div className="w-16 h-16 rounded-xl bg-neutral-50 border border-neutral-200/80 flex items-center justify-center overflow-hidden shrink-0">
            <img
              src={logo}
              alt="Lovelyoutfits"
              className="w-full h-full object-contain scale-[1.8]"
            />
          </div>
          <div>
            <h2 className="text-xl text-neutral-950 tracking-wide">
              𝐋𝐨𝐯𝐞𝐥𝐲𝐨𝐮𝐭𝐟𝐢𝐭
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Name: <span className="text-neutral-800 font-medium">Dharun</span> · Since 2024
            </p>
          </div>
        </section>

        {/* Address & Business Information */}
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-400 mb-3">
            Address & Business Information
          </h3>
          <div className="border border-neutral-200/80 rounded-xl p-4 space-y-3 bg-neutral-50/40">
            <div className="flex items-start gap-2.5 text-sm text-neutral-700 leading-relaxed">
              <span className="w-1.5 h-1.5 rounded-full bg-neutral-900 mt-2 shrink-0" />
              <p>We are currently operating as an online store.</p>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-neutral-700 leading-relaxed">
              <FiMapPin className="text-neutral-500 text-base mt-0.5 shrink-0" />
              <p>
                Direct purchases and hand delivery are available in{' '}
                <span className="font-semibold text-neutral-950">Rayarpalayam</span>.
              </p>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-neutral-700 leading-relaxed">
              <span className="w-1.5 h-1.5 rounded-full bg-neutral-900 mt-2 shrink-0" />
              <p>
                Successfully serving customers since{' '}
                <span className="font-semibold text-neutral-950">2024</span>.
              </p>
            </div>
          </div>
        </section>

        {/* Contact Details */}
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-400 mb-3">
            Contact Details
          </h3>
          <div className="border border-neutral-200/80 rounded-xl divide-y divide-neutral-100 overflow-hidden">
            <a
              href="tel:9150446886"
              className="flex items-center justify-between px-4 py-3.5 hover:bg-neutral-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <FiPhone className="text-lg text-neutral-700" />
                <div>
                  <p className="text-xs text-neutral-400">Contact</p>
                  <p className="text-sm font-semibold text-neutral-950">9150446886</p>
                </div>
              </div>
              <FiChevronRight className="text-neutral-400 text-base" />
            </a>

            <a
              href="https://wa.me/919150446886"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-4 py-3.5 hover:bg-neutral-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <FaWhatsapp className="text-lg text-emerald-600" />
                <div>
                  <p className="text-xs text-neutral-400">WhatsApp</p>
                  <p className="text-sm font-semibold text-neutral-950">9150446886</p>
                </div>
              </div>
              <FiExternalLink className="text-neutral-400 text-sm" />
            </a>
          </div>
        </section>

        {/* Customer Support */}
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-400 mb-3">
            Customer Support
          </h3>
          <div className="border border-neutral-200/80 rounded-xl p-4 space-y-4">
            <p className="text-sm text-neutral-600 leading-relaxed">
              If you have any questions, issues, or concerns regarding your order, please feel free
              to contact us through WhatsApp. We are always happy to help!
            </p>
            <a
              href="https://wa.me/919150446886"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition-colors"
            >
              <FaWhatsapp className="text-base text-emerald-400" />
              <span>Message on WhatsApp</span>
            </a>
          </div>
        </section>

        {/* Community & Social */}
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-400 mb-3">
            Community
          </h3>
          <div className="border border-neutral-200/80 rounded-xl divide-y divide-neutral-100 overflow-hidden">
            <a
              href="https://chat.whatsapp.com/CwdrdHZ5XYsK8DMOikyws0"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-4 py-3.5 hover:bg-neutral-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <FaWhatsapp className="text-lg text-emerald-600" />
                <span className="text-sm font-medium text-neutral-900">WhatsApp Group</span>
              </div>
              <FiExternalLink className="text-neutral-400 text-sm" />
            </a>

            <a
              href="https://www.instagram.com/lovely_mens_collection?igsh=MWpoMnVlczRyOHE2Nw=="
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-4 py-3.5 hover:bg-neutral-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <FaInstagram className="text-lg text-pink-600" />
                <span className="text-sm font-medium text-neutral-900">Instagram</span>
              </div>
              <FiExternalLink className="text-neutral-400 text-sm" />
            </a>
          </div>
        </section>

        {/* Store Policies */}
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-400 mb-3">
            Store Policies
          </h3>
          <div className="border border-neutral-200/80 rounded-xl divide-y divide-neutral-100 overflow-hidden">
            <button
              onClick={() => navigate('/terms')}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-neutral-50 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <FiFileText className="text-base text-neutral-600" />
                <span className="text-sm font-medium text-neutral-900">Terms & Conditions</span>
              </div>
              <FiChevronRight className="text-neutral-400 text-base" />
            </button>

            <button
              onClick={() => navigate('/policy')}
              className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-neutral-50 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <FiRefreshCw className="text-base text-neutral-600" />
                <span className="text-sm font-medium text-neutral-900">
                  Return & Exchange Policy
                </span>
              </div>
              <FiChevronRight className="text-neutral-400 text-base" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AboutPage;
