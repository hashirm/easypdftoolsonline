import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import HomePage from './pages/HomePage';

// Lazy-load tool workspaces and secondary pages for fast initial page load
const AllToolsPage = lazy(() => import('./pages/AllToolsPage'));
const AiToolsPage = lazy(() => import('./pages/AiToolsPage'));
const GuidesPage = lazy(() => import('./pages/GuidesPage'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const AboutPage = lazy(() =>
  import('./pages/StaticPages').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/StaticPages').then((m) => ({ default: m.ContactPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/StaticPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/StaticPages').then((m) => ({ default: m.TermsPage }))
);

// Phase 1 PDF Tools
const MergePdfTool = lazy(() => import('./tools/MergePdfTool'));
const SplitPdfTool = lazy(() => import('./tools/SplitPdfTool'));
const CompressPdfTool = lazy(() => import('./tools/CompressPdfTool'));
const JpgToPdfTool = lazy(() => import('./tools/JpgToPdfTool'));
const PdfToJpgTool = lazy(() => import('./tools/PdfToJpgTool'));
const RotatePdfTool = lazy(() => import('./tools/RotatePdfTool'));
const DeletePdfPagesTool = lazy(() => import('./tools/DeletePdfPagesTool'));
const WatermarkPdfTool = lazy(() => import('./tools/WatermarkPdfTool'));

// Phase 2 PDF Tools
const WordToPdfTool = lazy(() => import('./tools/WordToPdfTool'));
const PdfToWordTool = lazy(() => import('./tools/PdfToWordTool'));
const ProtectPdfTool = lazy(() => import('./tools/ProtectPdfTool'));
const UnlockPdfTool = lazy(() => import('./tools/UnlockPdfTool'));
const OrganizePdfTool = lazy(() => import('./tools/OrganizePdfTool'));
const PdfPageNumbersTool = lazy(() => import('./tools/PdfPageNumbersTool'));
const PdfToTextTool = lazy(() => import('./tools/PdfToTextTool'));

// AI Powered PDF Tools
const AiPdfSummarizerTool = lazy(() => import('./tools/AiPdfSummarizerTool'));
const ChatWithPdfTool = lazy(() => import('./tools/ChatWithPdfTool'));
const PdfTranslatorTool = lazy(() => import('./tools/PdfTranslatorTool'));
const AiOcrTool = lazy(() => import('./tools/AiOcrTool'));
const PdfToExcelTool = lazy(() => import('./tools/PdfToExcelTool'));

function RouteLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/tools" element={<AllToolsPage />} />
          <Route path="/ai-tools" element={<AiToolsPage />} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />

          {/* Phase 1 Dedicated PDF Tool Routes */}
          <Route path="/merge-pdf" element={<MergePdfTool />} />
          <Route path="/split-pdf" element={<SplitPdfTool />} />
          <Route path="/compress-pdf" element={<CompressPdfTool />} />
          <Route path="/jpg-to-pdf" element={<JpgToPdfTool />} />
          <Route path="/pdf-to-jpg" element={<PdfToJpgTool />} />
          <Route path="/rotate-pdf" element={<RotatePdfTool />} />
          <Route path="/delete-pdf-pages" element={<DeletePdfPagesTool />} />
          <Route path="/watermark-pdf" element={<WatermarkPdfTool />} />

          {/* Phase 2 Dedicated PDF Tool Routes */}
          <Route path="/word-to-pdf" element={<WordToPdfTool />} />
          <Route path="/pdf-to-word" element={<PdfToWordTool />} />
          <Route path="/protect-pdf" element={<ProtectPdfTool />} />
          <Route path="/unlock-pdf" element={<UnlockPdfTool />} />
          <Route path="/organize-pdf" element={<OrganizePdfTool />} />
          <Route path="/pdf-page-numbers" element={<PdfPageNumbersTool />} />
          <Route path="/pdf-to-text" element={<PdfToTextTool />} />

          {/* AI Powered PDF Tool Routes */}
          <Route path="/ai-pdf-summarizer" element={<AiPdfSummarizerTool />} />
          <Route path="/chat-with-pdf" element={<ChatWithPdfTool />} />
          <Route path="/pdf-translator" element={<PdfTranslatorTool />} />
          <Route path="/ai-ocr" element={<AiOcrTool />} />
          <Route path="/pdf-to-excel" element={<PdfToExcelTool />} />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
