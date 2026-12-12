import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiChevronLeft,
  FiShield,
  FiTag,
  FiTruck,
  FiMessageCircle,
  FiFileText,
  FiRefreshCw,
  FiExternalLink,
  FiChevronRight
} from 'react-icons/fi';
import { FaWhatsapp, FaInstagram } from 'react-icons/fa';

const logo = '/image_imgupscaler.ai_V1_Fast__2K-removebg-preview-Photoroom.png';

const AboutPage = () => {
  const navigate = useNavigate();

  const highlights = [
    {
      icon: FiShield,
      title: '100% Quality Guaranteed',
      description: 'Every outfit is brand new, authentic, and carefully inspected before dispatch.',
      bg: 'bg-emerald-50',
      color: 'text-emerald-600',
    },
    {
      icon: FiTag,
      title: 'Unbeatable Combo Deals',
      description: 'Shop exclusive budget collections and value combos like 3 pcs for ₹500 and 4 shirts for ₹999.',
      bg: 'bg-blue-50',
      color: 'text-blue-600',
    },
    {
      icon: FiTruck,
      title: 'Reliable Online Delivery',
      description: 'We operate 100% online with fast order processing and reliable doorstep shipping.',
      bg: 'bg-indigo-50',
      color: 'text-indigo-600',
    },
    {
      icon: FiMessageCircle,
      title: 'Direct Customer Support',
      description: 'Reach our team directly via WhatsApp or in-app order chat for quick assistance.',
      bg: 'bg-amber-50',
      color: 'text-amber-600',
    },
  ];

  return (
    <div className="w-full min-h-screen bg-white pb-28 font-sans">
      {/* Header */}
      <div className="flex items-center gap-4 px-6 pt-6 mb-6">
        <button
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center hover:bg-blue-100 active:scale-95 transition-all"
          title="Go Back"
        >
          <FiChevronLeft className="text-blue-600 text-xl" />
        </button>
        <h1 className="text-2xl font-bold text-gray-800">About Us</h1>
      </div>

      <div className="px-6 max-w-2xl mx-auto space-y-6">
        {/* Brand Hero Card */}
        <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 rounded-[30px] p-6 text-white shadow-xl shadow-blue-500/20 relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-36 h-36 bg-white/10 rounded-full blur-2xl"></div>
          <div className="absolute -bottom-10 -left-10 w-36 h-36 bg-cyan-300/20 rounded-full blur-2xl"></div>

          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="w-24 h-24 rounded-full bg-white flex items-center justify-center overflow-hidden shadow-lg mb-4 p-1">
              <img src={logo} alt="Lovely Outfits Logo" className="w-full h-full object-contain scale-[2.0]" />
            </div>
            <h2 className="text-2xl font-black tracking-tight uppercase">
              <span>𝐋𝐨𝐯𝐞𝐥𝐲 </span>
              <span className="text-cyan-200">𝐎𝐮𝐭𝐟𝐢𝐭𝐬</span>
            </h2>
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-blue-100 mt-1">
              Premium Fashion Marketplace
            </p>
            <p className="text-xs text-blue-50/95 leading-relaxed mt-4 max-w-md font-medium">
              Welcome to 𝐋𝐨𝐯𝐞𝐥𝐲 𝐎𝐮𝐭𝐟𝐢𝐭𝐬 — your trusted online destination for stylish, trendy, and affordable fashion. We bring quality-checked outfits directly to your doorstep at unbeatable prices.
            </p>
          </div>
        </div>

        {/* Highlights Grid */}
        <div>
          <h3 className="text-base font-extrabold text-gray-800 mb-3">Why Shop With Us</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {highlights.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-white border border-blue-50 shadow-[0_4px_15px_rgba(59,130,246,0.06)] flex items-start gap-3"
                >
                  <div className={`w-11 h-11 rounded-2xl ${item.bg} flex items-center justify-center flex-shrink-0`}>
                    <Icon className={`${item.color} text-xl`} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-800">{item.title}</h4>
                    <p className="text-xs text-gray-500 leading-relaxed mt-1">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Connect With Us */}
        <div>
          <h3 className="text-base font-extrabold text-gray-800 mb-3">Connect With Us</h3>
          <div className="grid grid-cols-2 gap-3">
            <a
              href="https://chat.whatsapp.com/CwdrdHZ5XYsK8DMOikyws0"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-4 rounded-2xl bg-emerald-50 border border-emerald-100 hover:bg-emerald-100/70 active:scale-95 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                  <FaWhatsapp className="text-xl" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-emerald-950">WhatsApp</p>
                  <p className="text-[10px] font-medium text-emerald-700">Join Group</p>
                </div>
              </div>
              <FiExternalLink className="text-emerald-600 text-sm shrink-0" />
            </a>

            <a
              href="https://www.instagram.com/lovely_mens_collection?igsh=MWpoMnVlczRyOHE2Nw=="
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-4 rounded-2xl bg-pink-50 border border-pink-100 hover:bg-pink-100/70 active:scale-95 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-pink-600 to-purple-600 text-white flex items-center justify-center shadow-sm">
                  <FaInstagram className="text-xl" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-pink-950">Instagram</p>
                  <p className="text-[10px] font-medium text-pink-700">Follow Us</p>
                </div>
              </div>
              <FiExternalLink className="text-pink-600 text-sm shrink-0" />
            </a>
          </div>
        </div>

        {/* Store Policies */}
        <div>
          <h3 className="text-base font-extrabold text-gray-800 mb-3">Store Policies</h3>
          <div className="bg-white border border-blue-50 rounded-2xl shadow-[0_4px_15px_rgba(59,130,246,0.06)] divide-y divide-gray-100 overflow-hidden">
            <button
              onClick={() => navigate('/terms')}
              className="w-full flex items-center justify-between p-4 hover:bg-blue-50/40 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <FiFileText className="text-lg" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-800">Terms & Conditions</p>
                  <p className="text-[11px] text-gray-500">Order rules, damaged product & return terms</p>
                </div>
              </div>
              <FiChevronRight className="text-gray-400 text-lg" />
            </button>

            <button
              onClick={() => navigate('/policy')}
              className="w-full flex items-center justify-between p-4 hover:bg-blue-50/40 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <FiRefreshCw className="text-lg" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-800">Return & Exchange Policy</p>
                  <p className="text-[11px] text-gray-500">Unboxing video & exchange guidelines</p>
                </div>
              </div>
              <FiChevronRight className="text-gray-400 text-lg" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AboutPage;
