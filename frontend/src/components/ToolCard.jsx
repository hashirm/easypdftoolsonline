import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Sparkles } from 'lucide-react';
import ToolIcon from './ToolIcon';

export default function ToolCard({ tool }) {
  const isComingSoon = tool.status === 'coming_soon';

  if (isComingSoon) {
    return (
      <div
        className="relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 opacity-80"
        aria-disabled="true"
      >
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400">
              <ToolIcon name={tool.icon} className="h-6 w-6" />
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-1 text-xs font-semibold text-slate-600">
              <Clock className="h-3 w-3" />
              Phase 2 Roadmap
            </span>
          </div>
          <h3 className="text-lg font-bold text-slate-700">{tool.name}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">{tool.shortDescription}</p>
        </div>
      </div>
    );
  }

  return (
    <Link
      to={tool.slug}
      className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-950/5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
    >
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105 ${tool.accentBg}`}
          >
            <ToolIcon name={tool.icon} className="h-6 w-6" />
          </div>
          {tool.isAi ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
              <Sparkles className="h-3 w-3" />
              AI Powered
            </span>
          ) : tool.popular ? (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              Popular
            </span>
          ) : null}
        </div>
        <h3 className="text-lg font-bold text-slate-900 transition-colors group-hover:text-indigo-600">
          {tool.name}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{tool.shortDescription}</p>
      </div>

      <div className="mt-5 flex items-center text-sm font-semibold text-indigo-600">
        <span>Open tool</span>
        <ArrowRight className="ml-1.5 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
      </div>
    </Link>
  );
}
