import React, { useState } from 'react';
import { Search } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import ToolCard from '../components/ToolCard';
import {
  PHASE_1_TOOLS,
  PHASE_2_ROADMAP_TOOLS,
  TOOL_CATEGORIES,
} from '../services/toolsCatalog';

export default function AllToolsPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');

  const filteredActive = PHASE_1_TOOLS.filter((tool) => {
    const matchesCat = category === 'all' || tool.category === category;
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      tool.name.toLowerCase().includes(q) ||
      tool.shortDescription.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  return (
    <>
      <SeoHead
        title="All Online PDF Tools"
        description="Browse the complete directory of free online PDF utilities on Easy PDF Tools Online: merge, split, compress, convert JPG and PDF, rotate, delete pages, and watermark."
        path="/tools"
      />

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            All PDF Tools
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Every active tool below runs with genuine PDF generation and zero added watermarks.
          </p>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter PDF tools..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-200/70 p-1">
            {TOOL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  category === cat.id
                    ? 'bg-white text-indigo-600 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filteredActive.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>

        <div className="mt-16 border-t border-slate-200 pt-10">
          <h2 className="text-xl font-bold text-slate-900">Phase 2 Roadmap (Upcoming)</h2>
          <p className="mt-1 text-sm text-slate-500">
            Additional server-powered document conversions and encryption tools planned for Phase 2.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PHASE_2_ROADMAP_TOOLS.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
