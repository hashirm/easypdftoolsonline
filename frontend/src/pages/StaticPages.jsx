import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Cpu,
  HeartHandshake,
  Mail,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { submitContactInquiry } from '../services/api';

export function AboutPage() {
  return (
    <>
      <SeoHead
        title="About Us"
        description="Learn how Easy PDF Tools Online builds fast, private, and reliable browser-based PDF utilities for students, freelancers, and business teams worldwide."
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
          <strong>Easy PDF Tools Online</strong> was created with a straightforward goal: anyone
          should be able to merge a job application packet, compress a scanned tax receipt, password
          protect a client contract, convert between Word and PDF, or extract plain text without
          downloading bloated desktop software or hitting surprise paywalls on the download screen.
        </p>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Traditional online file converters often force you to upload confidential personal
          records to remote servers even for simple tasks like rotating a page or deleting a blank
          sheet. We engineered our web suite differently—combining modern WebAssembly and
          JavaScript PDF engines directly inside your browser with isolated, self-purging server
          endpoints only where native document engines like headless LibreOffice Writer add
          measurable print fidelity.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <ShieldCheck className="h-7 w-7 text-emerald-600" />
            <h2 className="mt-3 text-base font-bold text-slate-900">Privacy by Architecture</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Whenever technically feasible, PDF pages are parsed, encrypted, and rebuilt right
              inside your browser memory—never stored in a permanent database.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <Cpu className="h-7 w-7 text-indigo-600" />
            <h2 className="mt-3 text-base font-bold text-slate-900">Standards-Compliant Engines</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Powered by ISO 32000-1 PDF engines (`pdf-lib`, `PDF.js`, WebCrypto AES-128, and
              headless LibreOffice) that preserve vector text and layout accuracy.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <HeartHandshake className="h-7 w-7 text-rose-600" />
            <h2 className="mt-3 text-base font-bold text-slate-900">Honest Results</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              No fake progress bars, no false compression claims, and zero branding stamps added to
              your finished documents.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-7">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Ready to try our tools or guides?</h2>
            <p className="mt-1 text-sm text-slate-600">
              Jump straight into any of our 15 PDF utilities or read our step-by-step PDF tutorials.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/guides"
              className="rounded-xl border border-indigo-200 bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              Read PDF Guides
            </Link>
            <Link
              to="/tools"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Browse All 15 Tools
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

export function ContactPage() {
  const [formState, setFormState] = useState({ name: '', email: '', subject: '', message: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const [deliveryMode, setDeliveryMode] = useState('backend');

  const triggerMailto = () => {
    const subjectEnc = encodeURIComponent(`[Easy PDF Tools] ${formState.subject}`);
    const bodyEnc = encodeURIComponent(
      `Name: ${formState.name}\nEmail: ${formState.email}\n\n${formState.message}`
    );
    window.location.href = `mailto:support@easypdftoolsonline.com?subject=${subjectEnc}&body=${bodyEnc}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    try {
      const res = await submitContactInquiry(formState);
      setDeliveryMode(res?.mode || 'backend');
      if (res?.mode === 'mailto-fallback') {
        triggerMailto();
      }
      setSubmitted(true);
    } catch (err) {
      if (!err?.response || [404, 405, 502, 503, 504].includes(err?.response?.status)) {
        setDeliveryMode('mailto-fallback');
        triggerMailto();
        setSubmitted(true);
      } else {
        setErrorMsg(
          err?.response?.data?.error || 'Could not submit your message. Please check your inputs.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Contact Us"
        description="Get in touch with the Easy PDF Tools Online team for support, bug reports, feature requests, privacy inquiries, or advertising questions."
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
            Have a question about a PDF workflow, encountered a tricky document, or want to reach
            our support and privacy team? Send us a message below.
          </p>
        </div>

        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          {errorMsg && (
            <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {submitted ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h2 className="mt-3 text-xl font-bold text-slate-900">
                {deliveryMode === 'mailto-fallback'
                  ? 'Email Draft Prepared!'
                  : 'Message Received'}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                {deliveryMode === 'mailto-fallback' ? (
                  <>
                    We opened your email client addressed to{' '}
                    <a
                      href="mailto:support@easypdftoolsonline.com"
                      className="font-semibold text-indigo-600 underline"
                    >
                      support@easypdftoolsonline.com
                    </a>{' '}
                    with your message pre-filled. Just click Send in your mail app!
                  </>
                ) : (
                  <>
                    Thank you for reaching out, {formState.name || 'friend'}! Our team reviews all
                    feedback, technical reports, and privacy inquiries promptly.
                  </>
                )}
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
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="Alex Morgan"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={180}
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    placeholder="alex@example.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Topic *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={200}
                  value={formState.subject}
                  onChange={(e) => setFormState({ ...formState, subject: e.target.value })}
                  placeholder="Feature request / Bug report / General question"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Message *
                </label>
                <textarea
                  rows={5}
                  required
                  minLength={10}
                  maxLength={4000}
                  value={formState.message}
                  onChange={(e) => setFormState({ ...formState, message: e.target.value })}
                  placeholder="Tell us how we can help..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Mail className="h-4 w-4 text-indigo-600" /> support@easypdftoolsonline.com
                </span>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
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
        description="Privacy Policy for Easy PDF Tools Online: local browser PDF processing, temporary file deletion, Google AdSense advertising cookie disclosures, and GDPR/CCPA opt-out rights."
        path="/privacy-policy"
      />
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: December 2026</p>

        <div className="mt-8 space-y-7 text-sm leading-relaxed text-slate-700">
          <section>
            <h2 className="text-lg font-bold text-slate-900">1. Document & File Privacy</h2>
            <p className="mt-2">
              Easy PDF Tools Online (<code>easypdftoolsonline.com</code>) is engineered on a
              privacy-first architecture. Our browser-powered PDF utilities—including Merge, Split,
              Compress, JPG to PDF, PDF to JPG, Rotate, Delete Pages, Watermark, Organize PDF, PDF
              Page Numbers, Protect PDF, Unlock PDF, PDF to Word, and PDF to Text—execute directly
              inside your web browser memory whenever feasible so your confidential files do not
              need to leave your device.
            </p>
            <p className="mt-2">
              When a server-assisted conversion endpoint is used (such as Word to PDF via headless
              LibreOffice Writer), uploaded files are written to isolated temporary disk or RAM
              storage under randomized UUID filenames, are never readable by other visitors, are
              never stored inside MongoDB, are never inspected or used for advertising profiles, and
              are automatically deleted immediately upon response completion or within a strict
              15-minute retention sweep.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">
              2. Operational Metadata & Anonymous Telemetry
            </h2>
            <p className="mt-2">
              To monitor service health and aggregate tool reliability, our API may record minimal,
              non-content operational metadata (such as tool slug, byte size, processing mode, and
              timestamp) associated with a random anonymous session token. We never log passwords
              entered into Protect PDF or Unlock PDF, nor do we store extracted document text.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">
              3. Cookies, Google AdSense & Personalized Advertising Disclosures
            </h2>
            <p className="mt-2">
              We use essential browser local storage (for example, to remember your cookie consent
              choice). To keep our PDF tools free for everyone without mandatory subscriptions, we
              may display advertisements served by <strong>Google AdSense</strong> and certified
              third-party advertising partners:
            </p>
            <ul className="mt-2.5 list-disc space-y-2 pl-5">
              <li>
                Third-party vendors, including Google, use cookies (such as the Google advertising /
                DoubleClick cookie) to serve ads based on a user&apos;s prior visits to{' '}
                <code>easypdftoolsonline.com</code> or other websites on the internet.
              </li>
              <li>
                Google&apos;s use of advertising cookies enables it and its partners to serve
                relevant ads to visitors based on their visit to our site and/or other sites on the
                internet, subject to your regional consent preferences.
              </li>
              <li>
                You may opt out of personalized advertising at any time by visiting{' '}
                <a
                  href="https://adssettings.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-indigo-600 underline hover:text-indigo-700"
                >
                  Google Ads Settings
                </a>
                . Alternatively, you can opt out of third-party vendor cookies for personalized
                advertising by visiting{' '}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-indigo-600 underline hover:text-indigo-700"
                >
                  www.aboutads.info/choices
                </a>{' '}
                or selecting <strong>&ldquo;Essential Only&rdquo;</strong> via the{' '}
                <em>Cookie Preferences</em> link in our website footer.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">
              4. EEA / UK Privacy Rights (GDPR) & California Privacy Rights (CCPA/CPRA)
            </h2>
            <p className="mt-2">
              Visitors located in the European Economic Area (EEA), the United Kingdom, Switzerland,
              or California have the right to request access to or deletion of personal data
              submitted to us (such as Contact Us inquiries), restrict non-essential cookies, and
              withdraw advertising consent at any time without losing access to our free PDF tools.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">5. Contact Our Privacy Team</h2>
            <p className="mt-2">
              For privacy questions, cookie inquiries, or data deletion requests, contact us via our{' '}
              <Link to="/contact" className="font-semibold text-indigo-600 underline">
                Contact Us
              </Link>{' '}
              page or email{' '}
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
              Service and all applicable laws regarding document ownership, privacy, and copyright.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">2. Authorized Document Usage</h2>
            <p className="mt-2">
              You retain 100% ownership of every document you process. You represent that you have
              lawful rights and authorization to upload, edit, convert, encrypt, or unlock any
              document processed through our platform. You must not upload malware, unlawful
              material, or attempt to bypass document access controls without valid authorization.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">3. Service Availability & Limits</h2>
            <p className="mt-2">
              To ensure fair performance for all visitors, reasonable file size limits (currently 50
              MB per file) and API rate limits apply. Always retain backups of original documents
              before deleting pages or applying permanent encryption.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">4. Disclaimer of Warranties</h2>
            <p className="mt-2">
              Easy PDF Tools Online is provided on an &ldquo;as is&rdquo; and &ldquo;as
              available&rdquo; basis without warranties of any kind, express or implied.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
