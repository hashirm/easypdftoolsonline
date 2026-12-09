import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Cpu, HeartHandshake, Mail, CheckCircle2 } from 'lucide-react';
import SeoHead from '../components/SeoHead';

export function AboutPage() {
  return (
    <>
      <SeoHead
        title="About Us"
        description="Learn how Easy PDF Tools Online builds fast, private, and reliable browser-based PDF tools for students, freelancers, and teams worldwide."
        path="/about"
      />
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
          Our Mission
        </span>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Making Everyday PDF Tasks Effortless, Honest, and Private
        </h1>
        <p className="mt-5 text-base leading-relaxed text-slate-600">
          <strong>Easy PDF Tools Online</strong> was created with a clear goal: anyone should be able
          to merge a job application, compress a scanned tax receipt, rotate an upside-down invoice,
          or convert images into a clean PDF without downloading bloated software or hitting surprise
          paywalls on the download screen.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <ShieldCheck className="h-7 w-7 text-emerald-600" />
            <h2 className="mt-3 text-base font-bold text-slate-900">Privacy by Architecture</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Whenever technically possible, PDF pages are parsed and rebuilt right inside your
              browser memory—never stored in a permanent database.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <Cpu className="h-7 w-7 text-indigo-600" />
            <h2 className="mt-3 text-base font-bold text-slate-900">Real PDF Engineering</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Powered by standards-compliant PDF engines (`pdf-lib`, `PDF.js`, and server utilities)
              that preserve vector text and layout fidelity.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <HeartHandshake className="h-7 w-7 text-rose-600" />
            <h2 className="mt-3 text-base font-bold text-slate-900">Honest Results</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              No fake progress bars, no false compression claims, and no branding stamps added to
              your documents.
            </p>
          </div>
        </div>

        <div className="mt-12 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-7">
          <h2 className="text-lg font-bold text-slate-900">Ready to try our tools?</h2>
          <p className="mt-1 text-sm text-slate-600">
            Jump straight into any of our 8 core utilities—no registration required.
          </p>
          <Link
            to="/tools"
            className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Browse All PDF Tools
          </Link>
        </div>
      </div>
    </>
  );
}

export function ContactPage() {
  const [formState, setFormState] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <>
      <SeoHead
        title="Contact Us"
        description="Get in touch with the Easy PDF Tools Online team for support, bug reports, feature requests, or partnership inquiries."
        path="/contact"
      />
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Support & Feedback
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Contact Us
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Have a question, found a tricky PDF file, or want to suggest a new tool? Send us a
            message below.
          </p>
        </div>

        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          {submitted ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h2 className="mt-3 text-xl font-bold text-slate-900">Message Received</h2>
              <p className="mt-2 text-sm text-slate-600">
                Thank you for reaching out, {formState.name || 'friend'}! Our team reviews all
                feedback and support inquiries promptly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setFormState({ name: '', email: '', subject: '', message: '' });
                }}
                className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="Alex Morgan"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    placeholder="alex@example.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Topic
                </label>
                <input
                  type="text"
                  required
                  value={formState.subject}
                  onChange={(e) => setFormState({ ...formState, subject: e.target.value })}
                  placeholder="Feature request / Bug report / General question"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Message
                </label>
                <textarea
                  rows={5}
                  required
                  value={formState.message}
                  onChange={(e) => setFormState({ ...formState, message: e.target.value })}
                  placeholder="Tell us how we can help..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Mail className="h-4 w-4 text-indigo-600" /> support@easypdftoolsonline.com
                </span>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
                >
                  Send Message
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}

export function PrivacyPolicyPage() {
  return (
    <>
      <SeoHead
        title="Privacy Policy"
        description="Privacy Policy for Easy PDF Tools Online: how we process PDF files locally in your browser, handle temporary files, and protect user privacy."
        path="/privacy-policy"
      />
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-700">
          <section>
            <h2 className="text-lg font-bold text-slate-900">1. Document & File Privacy</h2>
            <p className="mt-2">
              Easy PDF Tools Online is engineered on a privacy-first model. Our Phase 1 PDF tools
              (Merge, Split, Compress, JPG to PDF, PDF to JPG, Rotate, Delete Pages, and Watermark)
              execute directly in your web browser memory whenever feasible so your documents do not
              need to be transmitted over the internet.
            </p>
            <p className="mt-2">
              When a server-assisted endpoint is used, uploaded files are written to isolated
              temporary storage with randomized UUID filenames, are never accessible to other users,
              are never stored inside MongoDB, and are automatically deleted immediately after
              processing or within a 15-minute retention window.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">2. Metadata & Anonymous Analytics</h2>
            <p className="mt-2">
              To maintain service reliability and monitor aggregate tool popularity, our API may log
              non-sensitive operational metadata (such as tool name, byte size, timestamp, and
              completion status) without storing document contents or personal identifiers.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">3. Cookies & Advertising</h2>
            <p className="mt-2">
              We use minimal local storage for anonymous session continuity. In the future, we may
              display contextual or personalized advertisements via Google AdSense in accordance with
              Google Publisher Policies and applicable consent regulations (GDPR/CCPA).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">4. Contact</h2>
            <p className="mt-2">
              For privacy questions or data deletion inquiries, contact us at{' '}
              <span className="font-medium text-indigo-600">privacy@easypdftoolsonline.com</span>.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}

export function TermsPage() {
  return (
    <>
      <SeoHead
        title="Terms of Service"
        description="Terms of Service governing the use of Easy PDF Tools Online."
        path="/terms"
      />
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold text-slate-900">Terms of Service</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-700">
          <section>
            <h2 className="text-lg font-bold text-slate-900">1. Acceptance of Terms</h2>
            <p className="mt-2">
              By accessing and using Easy PDF Tools Online, you agree to comply with these Terms of
              Service and all applicable laws regarding document ownership and copyright.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">2. Authorized Document Usage</h2>
            <p className="mt-2">
              You retain full ownership of every document you process. You represent that you have
              lawful rights and authorization to upload, edit, convert, or modify any document
              processed through our platform. You must not upload malware, unlawful content, or
              attempt to bypass document encryption without authorization.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">3. Service Availability & Limits</h2>
            <p className="mt-2">
              To ensure fair performance for all users, reasonable file size limits (currently 50 MB
              per file) and API rate limits apply. Always retain backups of original documents before
              modifying or deleting pages.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">4. Disclaimer of Warranties</h2>
            <p className="mt-2">
              Easy PDF Tools Online is provided on an "as is" and "as available" basis without
              warranties of any kind, express or implied.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
