import React from 'react';
import { Link } from 'react-router-dom';
import { FileQuestion, ArrowLeft } from 'lucide-react';
import SeoHead from '../components/SeoHead';

export default function NotFoundPage() {
  return (
    <>
      <SeoHead title="Page Not Found" description="The page you requested could not be found." path="/404" />
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <FileQuestion className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-3xl font-extrabold text-slate-900">Page Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">
          The page or PDF tool URL you visited doesn’t exist. Explore our free PDF tools below.
        </p>
        <div className="mt-6 flex gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
          <Link
            to="/tools"
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            All PDF Tools
          </Link>
        </div>
      </div>
    </>
  );
}
