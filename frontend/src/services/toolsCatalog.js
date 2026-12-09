export const TOOL_CATEGORIES = [
  { id: 'all', label: 'All Tools' },
  { id: 'organize', label: 'Organize PDF' },
  { id: 'optimize', label: 'Optimize PDF' },
  { id: 'convert', label: 'Convert PDF' },
  { id: 'edit', label: 'Edit & Security' },
];

export const PHASE_1_TOOLS = [
  {
    id: 'merge-pdf',
    slug: '/merge-pdf',
    name: 'Merge PDF',
    shortDescription: 'Combine multiple PDF documents into a single unified file in any order you choose.',
    longDescription:
      'Upload two or more PDF files, arrange their sequence with drag-and-drop or quick controls, and merge them into one clean document in seconds.',
    category: 'organize',
    icon: 'Files',
    accentBg: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    accentSolid: 'bg-indigo-600 hover:bg-indigo-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: true,
    steps: [
      'Select or drag and drop two or more PDF files into the upload box.',
      'Drag file cards up or down to arrange the exact page sequence you want.',
      'Click "Merge PDF Files" to combine all pages losslessly into one document.',
      'Download your merged PDF immediately—no watermarks or account required.',
    ],
    faqs: [
      {
        question: 'Does merging PDFs reduce document or image quality?',
        answer:
          'No. Easy PDF Tools Online copies the original vector text, fonts, and embedded images directly into the combined PDF without re-encoding them.',
      },
      {
        question: 'How many PDF files can I combine at once?',
        answer:
          'You can combine up to 20 PDF files in a single merge session, and you can freely reorder or add more files before generating the final PDF.',
      },
      {
        question: 'Are my confidential PDFs uploaded to an external server?',
        answer:
          'Merging runs directly inside your web browser using local memory, so your documents never need to leave your device.',
      },
    ],
    relatedIds: ['split-pdf', 'delete-pdf-pages', 'compress-pdf'],
  },
  {
    id: 'split-pdf',
    slug: '/split-pdf',
    name: 'Split PDF',
    shortDescription: 'Extract specific page ranges or split every page into separate PDF documents.',
    longDescription:
      'Preview pages of your PDF, enter custom page ranges like 1-3, 5, 8-10, and either merge extracted ranges into one PDF or download individual split files as a ZIP.',
    category: 'organize',
    icon: 'Scissors',
    accentBg: 'bg-rose-50 text-rose-600 border-rose-100',
    accentSolid: 'bg-rose-600 hover:bg-rose-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the PDF file you want to split or extract pages from.',
      'Choose between extracting custom page ranges (e.g., 1-3, 6) or splitting every single page.',
      'Decide whether to combine selected ranges into one PDF or export separate PDFs in a ZIP archive.',
      'Click "Split PDF" and download your extracted document(s).',
    ],
    faqs: [
      {
        question: 'How do I format custom page ranges when splitting?',
        answer:
          'Separate ranges and single page numbers with commas—for example, "1-4, 7, 10-12" extracts pages 1 through 4, page 7, and pages 10 through 12.',
      },
      {
        question: 'Can I split each range into its own separate PDF file?',
        answer:
          'Yes. Toggle off "Merge extracted ranges into one PDF" and the tool will package each range as an individual PDF inside a single downloadable ZIP archive.',
      },
      {
        question: 'Will hyperlinks and text formatting stay intact?',
        answer:
          'Yes. All selectable text, vector graphics, and page dimensions are preserved from the source pages.',
      },
    ],
    relatedIds: ['merge-pdf', 'delete-pdf-pages', 'rotate-pdf'],
  },
  {
    id: 'compress-pdf',
    slug: '/compress-pdf',
    name: 'Compress PDF',
    shortDescription: 'Reduce PDF file size while keeping text crisp and visuals clear.',
    longDescription:
      'Choose lossless structure optimization or balanced/strong visual compression. Compare exact before-and-after byte sizes transparently before downloading.',
    category: 'optimize',
    icon: 'Minimize2',
    accentBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    accentSolid: 'bg-emerald-600 hover:bg-emerald-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the PDF document whose file size you want to optimize.',
      'Select a compression mode: Lossless Structure Cleanup, Balanced Quality, or Strong Compression.',
      'Click "Compress PDF" to optimize streams or recompress high-resolution page imagery.',
      'Review the honest original vs. resulting file size comparison and download your file.',
    ],
    faqs: [
      {
        question: 'What happens if my PDF is already heavily compressed?',
        answer:
          'We never fake savings. If your PDF cannot be made smaller with the chosen mode, we clearly show the exact byte comparison and keep your original file intact rather than inflating it.',
      },
      {
        question: 'What is the difference between Lossless and Balanced compression?',
        answer:
          'Lossless optimization strips redundant metadata and packs PDF object streams while keeping selectable text 100% untouched. Balanced and Strong modes rasterize heavy image-laden pages at controlled DPI and JPEG quality for maximum size reduction.',
      },
      {
        question: 'Which compression level is best for email attachments?',
        answer:
          'Start with Balanced Compression for scan-heavy or image-rich PDFs, or Lossless Optimization for text-only contracts and reports.',
      },
    ],
    relatedIds: ['merge-pdf', 'pdf-to-jpg', 'split-pdf'],
  },
  {
    id: 'jpg-to-pdf',
    slug: '/jpg-to-pdf',
    name: 'JPG to PDF',
    shortDescription: 'Convert JPG and PNG images into a clean, multi-page PDF document.',
    longDescription:
      'Upload one or multiple photos, scans, or screenshots, drag to order them, pick page size (A4, US Letter, or Fit to Image), orientation, and margins, and export to PDF.',
    category: 'convert',
    icon: 'ImagePlus',
    accentBg: 'bg-amber-50 text-amber-600 border-amber-100',
    accentSolid: 'bg-amber-600 hover:bg-amber-700',
    popular: true,
    status: 'active',
    accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
    multiple: true,
    steps: [
      'Drop one or multiple JPG, PNG, or WebP images into the uploader.',
      'Drag thumbnails to set the exact page order of your new PDF.',
      'Choose page size (A4, Letter, or Fit Image), orientation, and page margins.',
      'Click "Convert to PDF" and download your ready-to-share document.',
    ],
    faqs: [
      {
        question: 'Can I mix PNG and JPG images in the same PDF?',
        answer:
          'Yes. You can upload JPG, JPEG, PNG, and WebP images together and combine them seamlessly into one PDF file.',
      },
      {
        question: 'Will my images get stretched or distorted?',
        answer:
          'Never. Every image is proportionally scaled to fit within your selected page dimensions and margins while preserving its exact aspect ratio.',
      },
      {
        question: 'What does the "Fit to Image" page size option do?',
        answer:
          'It sizes each individual PDF page to match the exact width and height of that image with zero extra whitespace.',
      },
    ],
    relatedIds: ['pdf-to-jpg', 'compress-pdf', 'merge-pdf'],
  },
  {
    id: 'pdf-to-jpg',
    slug: '/pdf-to-jpg',
    name: 'PDF to JPG',
    shortDescription: 'Render every PDF page into crisp, high-resolution JPG images.',
    longDescription:
      'Convert PDF slides, flyers, and documents into downloadable JPG pictures. Preview rendered pages instantly and save individual images or a complete ZIP archive.',
    category: 'convert',
    icon: 'FileImage',
    accentBg: 'bg-sky-50 text-sky-600 border-sky-100',
    accentSolid: 'bg-sky-600 hover:bg-sky-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the PDF document you want to turn into JPG images.',
      'Choose output resolution (Standard 150 DPI, High 220 DPI, or Print 300 DPI) and JPEG quality.',
      'Click "Convert PDF to JPG" and watch each page render in real time.',
      'Download individual page JPGs or click "Download All (ZIP)" for the complete set.',
    ],
    faqs: [
      {
        question: 'Can I download just one page instead of the whole PDF?',
        answer:
          'Yes! After conversion, every rendered page has its own "Download JPG" button alongside the bulk ZIP download option.',
      },
      {
        question: 'Which resolution setting should I select?',
        answer:
          'Standard (150 DPI) is fast and light for web sharing, High (220 DPI) is great for presentations, and Print (300 DPI) delivers ultra-sharp text details.',
      },
      {
        question: 'Does PDF to JPG work on multi-page documents?',
        answer:
          'Yes. Multi-page PDFs are converted sequentially with a live progress bar so your browser stays responsive.',
      },
    ],
    relatedIds: ['jpg-to-pdf', 'split-pdf', 'compress-pdf'],
  },
  {
    id: 'rotate-pdf',
    slug: '/rotate-pdf',
    name: 'Rotate PDF',
    shortDescription: 'Rotate upside-down or sideways PDF pages permanently—individually or all at once.',
    longDescription:
      'See live page thumbnails, rotate specific pages 90° left or right, or rotate the entire document in one click, then save the permanently updated PDF.',
    category: 'edit',
    icon: 'RotateCw',
    accentBg: 'bg-violet-50 text-violet-600 border-violet-100',
    accentSolid: 'bg-violet-600 hover:bg-violet-700',
    popular: false,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload your PDF to generate interactive thumbnails of every page.',
      'Hover or click the Left / Right 90° buttons on individual pages, or use "Rotate All" controls.',
      'Verify the visual orientation of your pages in the live grid.',
      'Click "Apply Rotation & Download" to save the permanently rotated PDF.',
    ],
    faqs: [
      {
        question: 'Is the rotation permanent when opened in other PDF viewers?',
        answer:
          'Yes. Unlike temporary viewer rotation, this tool writes the updated rotation metadata directly into each PDF page object.',
      },
      {
        question: 'Can I rotate only one scanned sideways page in a 20-page PDF?',
        answer:
          'Absolutely. Each page card has independent 90° counter-clockwise and clockwise buttons.',
      },
      {
        question: 'Does rotating a PDF degrade text or image quality?',
        answer:
          'Not at all. Rotating pages updates the PDF coordinate orientation losslessly without recompressing page contents.',
      },
    ],
    relatedIds: ['delete-pdf-pages', 'split-pdf', 'merge-pdf'],
  },
  {
    id: 'delete-pdf-pages',
    slug: '/delete-pdf-pages',
    name: 'Delete PDF Pages',
    shortDescription: 'Visually select and remove unwanted pages from any PDF file.',
    longDescription:
      'Inspect thumbnails of every page in your document, click or type page numbers to remove blank or unnecessary pages, and export a clean PDF.',
    category: 'organize',
    icon: 'FileMinus2',
    accentBg: 'bg-orange-50 text-orange-600 border-orange-100',
    accentSolid: 'bg-orange-600 hover:bg-orange-700',
    popular: false,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload your PDF file to load visual thumbnails of all pages.',
      'Click any page thumbnail (or enter a range like 2, 5-7) to mark unwanted pages for removal.',
      'Check the summary counter to confirm how many pages will be kept.',
      'Click "Delete Selected Pages" and download your trimmed PDF.',
    ],
    faqs: [
      {
        question: 'What if I accidentally select the wrong page to delete?',
        answer:
          'Simply click the page thumbnail again to unmark it, or click "Clear Selection" before generating the output file. Your original file on disk is never modified.',
      },
      {
        question: 'Can I delete pages using a typed page range?',
        answer:
          'Yes. Type numbers or ranges like "1, 4-6" into the quick range input to select multiple pages immediately.',
      },
      {
        question: 'Are the remaining pages automatically renumbered cleanly?',
        answer:
          'Yes, the resulting PDF contains a continuous sequence of only the kept pages.',
      },
    ],
    relatedIds: ['split-pdf', 'rotate-pdf', 'merge-pdf'],
  },
  {
    id: 'watermark-pdf',
    slug: '/watermark-pdf',
    name: 'Watermark PDF',
    shortDescription: 'Stamp customizable text watermarks across your PDF pages with live preview.',
    longDescription:
      'Protect drafts and confidential files by stamping custom text like "CONFIDENTIAL" or "DRAFT" with full control over font size, color, opacity, rotation, and placement.',
    category: 'edit',
    icon: 'Stamp',
    accentBg: 'bg-teal-50 text-teal-600 border-teal-100',
    accentSolid: 'bg-teal-600 hover:bg-teal-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the PDF document you wish to watermark.',
      'Enter your watermark text and customize font size, color, opacity, angle, and position (including tiled grid).',
      'Check the real-time visual preview overlaid directly on your first PDF page.',
      'Click "Apply Watermark" and download your stamped PDF.',
    ],
    faqs: [
      {
        question: 'Can I preview how the watermark looks before downloading?',
        answer:
          'Yes. As you adjust text, color, opacity, angle, or position, the live page preview updates immediately.',
      },
      {
        question: 'What placement options are supported?',
        answer:
          'You can place a watermark in the Center, Top-Left, Top-Right, Bottom-Left, Bottom-Right, or repeat it across the entire page in a Tiled Grid.',
      },
      {
        question: 'Can I apply the watermark to specific pages only?',
        answer:
          'Yes. You can apply your watermark to all pages or enter custom page ranges such as "1" or "2-5".',
      },
    ],
    relatedIds: ['rotate-pdf', 'compress-pdf', 'merge-pdf'],
  },
];

export const PHASE_2_ROADMAP_TOOLS = [
  {
    id: 'word-to-pdf',
    name: 'Word to PDF',
    shortDescription: 'Convert DOC and DOCX files into print-ready PDFs via server-side LibreOffice.',
    category: 'convert',
    icon: 'FileText',
    status: 'coming_soon',
  },
  {
    id: 'pdf-to-word',
    name: 'PDF to Word',
    shortDescription: 'Turn selectable PDF documents into editable DOCX files.',
    category: 'convert',
    icon: 'FileType2',
    status: 'coming_soon',
  },
  {
    id: 'protect-pdf',
    name: 'Protect PDF',
    shortDescription: 'Encrypt PDF files with strong user and owner password protection.',
    category: 'edit',
    icon: 'Lock',
    status: 'coming_soon',
  },
  {
    id: 'unlock-pdf',
    name: 'Unlock PDF',
    shortDescription: 'Remove password restrictions from PDFs when you provide authorized credentials.',
    category: 'edit',
    icon: 'Unlock',
    status: 'coming_soon',
  },
  {
    id: 'organize-pdf',
    name: 'Organize PDF',
    shortDescription: 'All-in-one workspace to reorder, rotate, insert, and delete pages.',
    category: 'organize',
    icon: 'LayoutGrid',
    status: 'coming_soon',
  },
  {
    id: 'pdf-page-numbers',
    name: 'PDF Page Numbers',
    shortDescription: 'Insert customizable header or footer page numbering into existing PDFs.',
    category: 'edit',
    icon: 'Hash',
    status: 'coming_soon',
  },
  {
    id: 'pdf-to-text',
    name: 'PDF to Text',
    shortDescription: 'Extract clean selectable plain text from PDF reports and articles.',
    category: 'convert',
    icon: 'AlignLeft',
    status: 'coming_soon',
  },
];

export function getToolById(id) {
  return PHASE_1_TOOLS.find((tool) => tool.id === id) || null;
}

export function getRelatedTools(tool) {
  if (!tool?.relatedIds) return PHASE_1_TOOLS.slice(0, 3);
  return tool.relatedIds
    .map((id) => getToolById(id))
    .filter(Boolean);
}
