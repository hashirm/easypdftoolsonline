import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, ChevronDown, Sparkles, ShieldCheck } from 'lucide-react';
import {
  PHASE_1_TOOLS,
  PHASE_2_TOOLS,
  AI_POWERED_TOOLS,
  ALL_TOOLS,
} from '../services/toolsCatalog';
import ToolIcon from './ToolIcon';

const CORE_PDF_TOOLS = [...PHASE_1_TOOLS, ...PHASE_2_TOOLS];

export default function Header({ onOpenAuthModal }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toolsDropdownOpen, setToolsDropdownOpen] = useState(false);
  const [aiDropdownOpen, setAiDropdownOpen] = useState(false);

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-indigo-600 font-semibold' : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 focus:outline-none">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
              <path d="M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6H6zm7 1.5L18.5 9H13V3.5zM8 12h8v2H8v-2zm0 4h5v2H8v-2z" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="text-base font-extrabold tracking-tight text-slate-900">
              Easy <span className="text-indigo-600">PDF Tools</span>
            </span>
            <span className="-mt-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Online
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>

          {/* All PDF Tools Mega Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setToolsDropdownOpen(true)}
            onMouseLeave={() => setToolsDropdownOpen(false)}
          >
            <Link
              to="/tools"
              className="flex items-center gap-1 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              All PDF Tools
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-150 ${
                  toolsDropdownOpen ? 'rotate-180 text-indigo-600' : ''
                }`}
              />
            </Link>

            {toolsDropdownOpen && (
              <div className="absolute left-1/2 top-full w-[720px] -translate-x-1/2 pt-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/10">
                  <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Core PDF Suite ({CORE_PDF_TOOLS.length} Tools)
                    </span>
                    <Link
                      to="/tools"
                      onClick={() => setToolsDropdownOpen(false)}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      View all {ALL_TOOLS.length} tools →
                    </Link>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CORE_PDF_TOOLS.map((tool) => (
                      <Link
                        key={tool.id}
                        to={tool.slug}
                        onClick={() => setToolsDropdownOpen(false)}
                        className="flex items-start gap-2.5 rounded-xl p-2 transition-colors hover:bg-slate-50"
                      >
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${tool.accentBg}`}
                        >
                          <ToolIcon name={tool.icon} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900">
                            {tool.name}
                          </div>
                          <div className="line-clamp-1 text-[11px] text-slate-500">
                            {tool.shortDescription}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* AI Powered Tools Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setAiDropdownOpen(true)}
            onMouseLeave={() => setAiDropdownOpen(false)}
          >
            <NavLink
              to="/ai-tools"
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition-all ${
                  isActive
                    ? 'border-violet-300 bg-violet-50 text-violet-700'
                    : 'border-violet-200/80 bg-violet-50/50 text-violet-700 hover:border-violet-300 hover:bg-violet-50'
                }`
              }
            >
              <Sparkles className="h-3.5 w-3.5 text-violet-600" />
              <span>AI Powered Tools</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  aiDropdownOpen ? 'rotate-180 text-violet-600' : ''
                }`}
              />
            </NavLink>

            {aiDropdownOpen && (
              <div className="absolute left-1/2 top-full w-[380px] -translate-x-1/2 pt-2">
                <div className="rounded-2xl border border-violet-200/90 bg-white p-3.5 shadow-xl shadow-violet-950/10">
                  <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-violet-700">
                      <Sparkles className="h-3 w-3" />
                      AI Document Intelligence
                    </span>
                    <Link
                      to="/ai-tools"
                      onClick={() => setAiDropdownOpen(false)}
                      className="text-xs font-semibold text-violet-600 hover:text-violet-800"
                    >
                      AI Hub →
                    </Link>
                  </div>

                  <div className="space-y-1">
                    {AI_POWERED_TOOLS.map((tool) => (
                      <Link
                        key={tool.id}
                        to={tool.slug}
                        onClick={() => setAiDropdownOpen(false)}
                        className="flex items-start gap-3 rounded-xl p-2.5 transition-colors hover:bg-violet-50/60"
                      >
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${tool.accentBg}`}
                        >
                          <ToolIcon name={tool.icon} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">{tool.name}</div>
                          <div className="line-clamp-1 text-xs text-slate-500">
                            {tool.shortDescription}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <NavLink to="/guides" className={navLinkClass}>
            Guides
          </NavLink>
          <NavLink to="/pricing" className={navLinkClass}>
            Pricing
          </NavLink>
          <NavLink to="/about" className={navLinkClass}>
            About Us
          </NavLink>
          <NavLink to="/contact" className={navLinkClass}>
            Contact Us
          </NavLink>
        </nav>

        {/* Optional Auth Actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 xl:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            Free
          </span>
          <button
            type="button"
            onClick={() => onOpenAuthModal('login')}
            className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => onOpenAuthModal('signup')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Sign Up
          </button>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="max-h-[85vh] overflow-y-auto border-t border-slate-200 bg-white px-4 pb-6 pt-3 md:hidden">
          <div className="flex flex-col space-y-2">
            <NavLink
              to="/"
              end
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Home
            </NavLink>

            {/* Mobile AI Powered Tools Section */}
            <NavLink
              to="/ai-tools"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-1.5 rounded-lg bg-violet-50/70 px-3 py-2 text-sm font-bold text-violet-700"
            >
              <Sparkles className="h-4 w-4 text-violet-600" />
              AI Powered Tools
            </NavLink>
            <div className="grid grid-cols-2 gap-1.5 pl-2 pt-0.5">
              {AI_POWERED_TOOLS.map((tool) => (
                <Link
                  key={tool.id}
                  to={tool.slug}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50"
                >
                  <ToolIcon name={tool.icon} className="h-3.5 w-3.5 text-violet-600" />
                  {tool.name}
                </Link>
              ))}
            </div>

            <NavLink
              to="/tools"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              All PDF Tools
            </NavLink>
            <div className="grid grid-cols-2 gap-1.5 pl-2 pt-0.5">
              {CORE_PDF_TOOLS.map((tool) => (
                <Link
                  key={tool.id}
                  to={tool.slug}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-indigo-600"
                >
                  <ToolIcon name={tool.icon} className="h-3.5 w-3.5 text-indigo-600" />
                  {tool.name}
                </Link>
              ))}
            </div>

            <NavLink
              to="/guides"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              PDF Guides
            </NavLink>
            <NavLink
              to="/pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Pricing
            </NavLink>
            <NavLink
              to="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              About Us
            </NavLink>
            <NavLink
              to="/contact"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Contact Us
            </NavLink>
          </div>
          <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuthModal('login');
              }}
              className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuthModal('signup');
              }}
              className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white"
            >
              Sign Up
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
