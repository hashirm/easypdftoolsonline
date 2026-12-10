export const TOOL_CATEGORIES = [
  { id: 'all', label: 'All Tools' },
  { id: 'ai', label: 'AI Powered' },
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
    phase: 1,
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
    relatedIds: ['organize-pdf', 'split-pdf', 'compress-pdf'],
  },
  {
    id: 'split-pdf',
    slug: '/split-pdf',
    name: 'Split PDF',
    shortDescription: 'Extract specific page ranges or split every page into separate PDF documents.',
    longDescription:
      'Preview pages of your PDF, enter custom page ranges like 1-3, 5, 8-10, and either merge extracted ranges into one PDF or download individual split files as a ZIP.',
    category: 'organize',
    phase: 1,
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
    relatedIds: ['organize-pdf', 'delete-pdf-pages', 'merge-pdf'],
  },
  {
    id: 'compress-pdf',
    slug: '/compress-pdf',
    name: 'Compress PDF',
    shortDescription: 'Reduce PDF file size while keeping text crisp and visuals clear.',
    longDescription:
      'Choose lossless structure optimization or balanced/strong visual compression. Compare exact before-and-after byte sizes transparently before downloading.',
    category: 'optimize',
    phase: 1,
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
    phase: 1,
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
    relatedIds: ['pdf-to-jpg', 'word-to-pdf', 'compress-pdf'],
  },
  {
    id: 'pdf-to-jpg',
    slug: '/pdf-to-jpg',
    name: 'PDF to JPG',
    shortDescription: 'Render every PDF page into crisp, high-resolution JPG images.',
    longDescription:
      'Convert PDF slides, flyers, and documents into downloadable JPG pictures. Preview rendered pages instantly and save individual images or a complete ZIP archive.',
    category: 'convert',
    phase: 1,
    icon: 'FileImage',
    accentBg: 'bg-sky-50 text-sky-600 border-sky-100',
    accentSolid: 'bg-sky-600 hover:bg-sky-700',
    popular: false,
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
    relatedIds: ['jpg-to-pdf', 'pdf-to-word', 'pdf-to-text'],
  },
  {
    id: 'rotate-pdf',
    slug: '/rotate-pdf',
    name: 'Rotate PDF',
    shortDescription: 'Rotate upside-down or sideways PDF pages permanently—individually or all at once.',
    longDescription:
      'See live page thumbnails, rotate specific pages 90° left or right, or rotate the entire document in one click, then save the permanently updated PDF.',
    category: 'edit',
    phase: 1,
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
    relatedIds: ['organize-pdf', 'delete-pdf-pages', 'pdf-page-numbers'],
  },
  {
    id: 'delete-pdf-pages',
    slug: '/delete-pdf-pages',
    name: 'Delete PDF Pages',
    shortDescription: 'Visually select and remove unwanted pages from any PDF file.',
    longDescription:
      'Inspect thumbnails of every page in your document, click or type page numbers to remove blank or unnecessary pages, and export a clean PDF.',
    category: 'organize',
    phase: 1,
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
    relatedIds: ['organize-pdf', 'split-pdf', 'rotate-pdf'],
  },
  {
    id: 'watermark-pdf',
    slug: '/watermark-pdf',
    name: 'Watermark PDF',
    shortDescription: 'Stamp customizable text watermarks across your PDF pages with live preview.',
    longDescription:
      'Protect drafts and confidential files by stamping custom text like "CONFIDENTIAL" or "DRAFT" with full control over font size, color, opacity, rotation, and placement.',
    category: 'edit',
    phase: 1,
    icon: 'Stamp',
    accentBg: 'bg-teal-50 text-teal-600 border-teal-100',
    accentSolid: 'bg-teal-600 hover:bg-teal-700',
    popular: false,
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
    relatedIds: ['pdf-page-numbers', 'protect-pdf', 'rotate-pdf'],
  },
];

export const PHASE_2_TOOLS = [
  {
    id: 'word-to-pdf',
    slug: '/word-to-pdf',
    name: 'Word to PDF',
    shortDescription: 'Convert DOC and DOCX Word documents into clean, print-ready PDF files.',
    longDescription:
      'Upload Microsoft Word (.docx or .doc) files and convert them into shareable PDF documents via our headless LibreOffice conversion engine with automatic OOXML layout fallback.',
    category: 'convert',
    phase: 2,
    icon: 'FileText',
    accentBg: 'bg-blue-50 text-blue-600 border-blue-100',
    accentSolid: 'bg-blue-600 hover:bg-blue-700',
    popular: true,
    status: 'active',
    accept:
      '.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword',
    multiple: false,
    steps: [
      'Upload your Microsoft Word (.docx or .doc) document.',
      'Our server-side LibreOffice Writer engine renders your pages, styles, tables, and embedded images into PDF format.',
      'Uploaded temporary files are automatically purged immediately after conversion.',
      'Download your ready-to-print PDF file.',
    ],
    faqs: [
      {
        question: 'Which Word file formats are supported?',
        answer:
          'Both modern Office Open XML (.docx) documents and legacy binary Word (.doc) documents up to 50 MB are supported.',
      },
      {
        question: 'How is my Word document converted to PDF?',
        answer:
          'On our production API server, headless LibreOffice Writer converts your Word file directly to PDF for high layout fidelity. For .docx files, a built-in OOXML renderer also provides an automatic fallback if LibreOffice is unavailable.',
      },
      {
        question: 'Are uploaded Word files deleted after conversion?',
        answer:
          'Yes. Every uploaded Word document is stored under a randomized UUID filename, never saved in MongoDB, and deleted immediately once the PDF response is sent.',
      },
    ],
    relatedIds: ['pdf-to-word', 'merge-pdf', 'protect-pdf'],
  },
  {
    id: 'pdf-to-word',
    slug: '/pdf-to-word',
    name: 'PDF to Word',
    shortDescription: 'Turn selectable PDF documents into editable Microsoft Word (.docx) files.',
    longDescription:
      'Reconstruct paragraphs, headings, font sizes, bold/italic runs, indentation, and page dimensions from selectable PDFs into genuine editable DOCX files—with transparent handling of scanned pages.',
    category: 'convert',
    phase: 2,
    icon: 'FileType2',
    accentBg: 'bg-cyan-50 text-cyan-600 border-cyan-100',
    accentSolid: 'bg-cyan-600 hover:bg-cyan-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload a PDF document containing selectable text.',
      'Choose your layout preference (page breaks per PDF page or continuous flowing text, plus optional snapshot fallback for scanned pages).',
      'Click "Convert to Word (.docx)" to reconstruct headings, paragraphs, and typography.',
      'Download your editable .docx file for Microsoft Word, Google Docs, or LibreOffice.',
    ],
    faqs: [
      {
        question: 'What types of PDFs convert best to editable Word documents?',
        answer:
          'Digitally created PDFs (such as contracts, reports, resumes, and articles with selectable text) convert cleanly into editable paragraphs and headings.',
      },
      {
        question: 'What are the limitations of PDF to Word conversion?',
        answer:
          'Because PDFs store fixed coordinates rather than native Word flow structures, complex multi-column magazine layouts, intricate vector diagrams, or custom embedded fonts may require minor touch-ups in Word. Scanned image-only PDFs do not contain selectable text unless OCR is used.',
      },
      {
        question: 'What happens if my PDF is a scanned image without selectable text?',
        answer:
          'We detect zero-text scanned pages transparently. You can enable "Embed visual page snapshots for scanned pages" to include crisp images of scanned pages inside the DOCX, or use a selectable PDF.',
      },
    ],
    relatedIds: ['word-to-pdf', 'pdf-to-text', 'compress-pdf'],
  },
  {
    id: 'protect-pdf',
    slug: '/protect-pdf',
    name: 'Protect PDF',
    shortDescription: 'Encrypt PDF files with strong AES-128 password protection and permissions.',
    longDescription:
      'Secure confidential PDF documents with an open password, an optional owner permissions password, and granular printing, copying, and editing restrictions right in your browser.',
    category: 'edit',
    phase: 2,
    icon: 'Lock',
    accentBg: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    accentSolid: 'bg-emerald-600 hover:bg-emerald-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the unencrypted PDF file you want to protect.',
      'Set a strong Document Open Password (required for anyone to view the PDF).',
      'Optionally configure an Owner Permissions Password and choose whether printing, copying text, or modifying is allowed.',
      'Click "Encrypt & Protect PDF" and download your AES-encrypted document.',
    ],
    faqs: [
      {
        question: 'What encryption standard is used to protect my PDF?',
        answer:
          'Protect PDF uses the ISO 32000-1 Standard Security Handler with 128-bit AES-CBC (AESV2) encryption, compatible with Adobe Acrobat, macOS Preview, Chrome, Edge, Firefox, and mobile PDF viewers.',
      },
      {
        question: 'Is my password ever sent over the internet or stored?',
        answer:
          'No. Encryption runs locally inside your browser using WebCrypto, so neither your document nor your password is stored.',
      },
      {
        question: 'Can you recover my PDF if I forget the password?',
        answer:
          'No. Because genuine AES cryptographic encryption is applied and we never store your passwords or files, a forgotten password cannot be recovered. Keep a safe copy of your password.',
      },
    ],
    relatedIds: ['unlock-pdf', 'watermark-pdf', 'compress-pdf'],
  },
  {
    id: 'unlock-pdf',
    slug: '/unlock-pdf',
    name: 'Unlock PDF',
    shortDescription: 'Remove password protection from PDFs when you provide the authorized password.',
    longDescription:
      'Provide the valid user or owner password for an encrypted PDF you own or are authorized to modify, verify credentials cryptographically, and save a clean unlocked copy.',
    category: 'edit',
    phase: 2,
    icon: 'Unlock',
    accentBg: 'bg-amber-50 text-amber-700 border-amber-100',
    accentSolid: 'bg-amber-600 hover:bg-amber-700',
    popular: false,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the password-protected PDF document.',
      'Enter the valid User Password or Owner Password for the file and confirm your authorization.',
      'Click "Verify Password & Unlock PDF" to authenticate and decrypt the document streams.',
      'Download your unlocked PDF so you can merge, split, or print it without repeated prompts.',
    ],
    faqs: [
      {
        question: 'Can Unlock PDF crack or bypass an unknown password?',
        answer:
          'No. Easy PDF Tools Online strictly respects document security and access controls. You must enter the valid user or owner password to decrypt and unlock any protected PDF.',
      },
      {
        question: 'Which PDF encryption formats can be unlocked with the valid password?',
        answer:
          'We support standard RC4 (40-bit and 128-bit), AES-128 (AESV2), and modern AES-256 (Revision 5 & Revision 6 / AESV3) password-protected PDFs.',
      },
      {
        question: 'Does unlocking modify the text or images inside my PDF?',
        answer:
          'No. Unlocking decrypts the original PDF streams and removes the encryption trailer losslessly without re-rendering any pages.',
      },
    ],
    relatedIds: ['protect-pdf', 'merge-pdf', 'organize-pdf'],
  },
  {
    id: 'organize-pdf',
    slug: '/organize-pdf',
    name: 'Organize PDF',
    shortDescription: 'All-in-one visual workspace to reorder, rotate, duplicate, insert, and delete pages.',
    longDescription:
      'Drag and drop page thumbnails to rearrange order, rotate individual pages 90°, duplicate pages, insert blank pages or append another PDF, and remove unwanted pages in one unified workspace.',
    category: 'organize',
    phase: 2,
    icon: 'LayoutGrid',
    accentBg: 'bg-fuchsia-50 text-fuchsia-600 border-fuchsia-100',
    accentSolid: 'bg-fuchsia-600 hover:bg-fuchsia-700',
    popular: false,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload a PDF file to view interactive thumbnails of every page.',
      'Drag thumbnails (or use move arrows) to reorder pages, rotate sideways pages, duplicate pages, or insert blank/additional PDF pages.',
      'Delete any unwanted pages from the grid while keeping at least one page.',
      'Click "Save Organized PDF" to export your customized document losslessly.',
    ],
    faqs: [
      {
        question: 'Can I insert pages from a second PDF while organizing?',
        answer:
          'Yes! Use the "Append PDF Pages" button in the workspace toolbar to bring pages from additional PDF files right into your page grid and drag them anywhere.',
      },
      {
        question: 'Can I insert blank separator pages?',
        answer:
          'Yes. You can insert a clean blank page matching your document dimensions at the end or right after any page card.',
      },
      {
        question: 'Is page quality preserved after reorganizing?',
        answer:
          '100%. All original vector text, fonts, hyperlinks, and images are copied losslessly via pdf-lib.',
      },
    ],
    relatedIds: ['merge-pdf', 'split-pdf', 'pdf-page-numbers'],
  },
  {
    id: 'pdf-page-numbers',
    slug: '/pdf-page-numbers',
    name: 'PDF Page Numbers',
    shortDescription: 'Insert customizable header or footer page numbers into any PDF document.',
    longDescription:
      'Stamp clean page numbers in six header or footer positions with customizable numbering formats ("Page 1 of N", "1 / N", "1"), font family, size, color, margins, and cover-page skipping.',
    category: 'edit',
    phase: 2,
    icon: 'Hash',
    accentBg: 'bg-purple-50 text-purple-600 border-purple-100',
    accentSolid: 'bg-purple-600 hover:bg-purple-700',
    popular: false,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the PDF document that needs page numbering.',
      'Select a header or footer position (left, center, or right) and a numbering format such as "Page 1 of N".',
      'Optionally skip the first cover page, set a custom starting number, and adjust font style, size, and margin.',
      'Preview the placement live and click "Add Page Numbers" to download your numbered PDF.',
    ],
    faqs: [
      {
        question: 'Can I skip numbering on my cover or title page?',
        answer:
          'Yes! Select "Skip first page (Cover page)" or enter a custom page range like "2-25", and configure the starting page number to begin at 1 or 2 as needed.',
      },
      {
        question: 'What page number formats are available?',
        answer:
          'Choose from "1", "Page 1", "Page 1 of N", "1 / N", or "- 1 -" across Helvetica, Times Roman, or Courier fonts.',
      },
      {
        question: 'Will adding page numbers overwrite existing document text?',
        answer:
          'Page numbers are placed cleanly inside the top or bottom margin area, and you can adjust the margin offset (Compact, Standard, or Generous) using the live preview.',
      },
    ],
    relatedIds: ['watermark-pdf', 'organize-pdf', 'merge-pdf'],
  },
  {
    id: 'pdf-to-text',
    slug: '/pdf-to-text',
    name: 'PDF to Text',
    shortDescription: 'Extract clean selectable plain text (.txt) from PDF reports, books, and articles.',
    longDescription:
      'Extract selectable text from all pages or specific page ranges with geometric line ordering, inspect word and character counts instantly, copy to clipboard, or download a UTF-8 .txt file.',
    category: 'convert',
    phase: 2,
    icon: 'AlignLeft',
    accentBg: 'bg-slate-100 text-slate-700 border-slate-200',
    accentSolid: 'bg-slate-800 hover:bg-slate-900',
    popular: false,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the PDF file from which you want to extract text.',
      'Choose whether to include page separator headers, preserve column spacing, or extract a specific page range.',
      'Click "Extract Text" to parse the selectable text layer right in your browser.',
      'Review and copy the extracted text directly or click "Download .txt File".',
    ],
    faqs: [
      {
        question: 'Can I copy the extracted text without downloading a file?',
        answer:
          'Yes! The extracted text appears immediately in an interactive preview box with a one-click "Copy Text" button alongside the UTF-8 .txt file download.',
      },
      {
        question: 'Why did my scanned PDF extract zero characters?',
        answer:
          'Scanned paper documents saved as image-only PDFs contain pixel pictures of letters rather than an embedded selectable text layer. PDF to Text extracts existing selectable text and clearly notifies you if a PDF has no text layer.',
      },
      {
        question: 'Are accented characters and international symbols preserved?',
        answer:
          'Yes. Extracted text is encoded as clean UTF-8 plain text, preserving Unicode letters, symbols, and line breaks.',
      },
    ],
    relatedIds: ['pdf-to-word', 'ai-ocr', 'ai-pdf-summarizer'],
  },
];

export const AI_POWERED_TOOLS = [
  {
    id: 'ai-pdf-summarizer',
    slug: '/ai-pdf-summarizer',
    name: 'AI PDF Summarizer',
    shortDescription: 'Summarize long PDF reports, papers, and contracts into clear takeaways with page citations.',
    longDescription:
      'Turn lengthy PDF reports, academic papers, and legal documents into structured executive overviews, bulleted takeaways, or study notes—complete with source page citations and downloadable PDF/DOCX exports.',
    category: 'ai',
    isAi: true,
    phase: 3,
    icon: 'FileSearch',
    accentBg: 'bg-violet-50 text-violet-600 border-violet-200',
    accentSolid: 'bg-violet-600 hover:bg-violet-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the PDF report, research paper, or contract you want summarized.',
      'Select your preferred summary style (Executive Overview, Bullet Takeaways, Section Breakdown, or Study Notes) and length.',
      'Click "Summarize PDF" to analyze the document and generate page-cited takeaways.',
      'Copy your summary instantly or download it as a clean PDF, Word (.docx), or plain text (.txt) file.',
    ],
    faqs: [
      {
        question: 'Does AI PDF Summarizer cite which pages facts came from?',
        answer:
          'Yes. Both our Gemini AI generative engine and our built-in extractive NLP engine tag key points with [Page X] references so you can verify facts in the source PDF immediately.',
      },
      {
        question: 'Can I download the generated summary as a new PDF or Word file?',
        answer:
          'Yes! Once generated, you can copy the summary to your clipboard or download it directly as a formatted .pdf, editable .docx, or .txt file.',
      },
      {
        question: 'What if my PDF is a scanned image without selectable text?',
        answer:
          'If your PDF consists of flat camera scans with zero selectable characters, run our AI OCR tool first to extract the text layer, then summarize or chat with it.',
      },
    ],
    relatedIds: ['chat-with-pdf', 'pdf-translator', 'pdf-to-text'],
  },
  {
    id: 'chat-with-pdf',
    slug: '/chat-with-pdf',
    name: 'Chat with PDF',
    shortDescription: 'Ask natural-language questions about your PDF documents and get cited answers.',
    longDescription:
      'Upload textbooks, contracts, manuals, or financial filings and ask specific questions in an interactive chat workspace—receiving grounded answers with [Page X] citations.',
    category: 'ai',
    isAi: true,
    phase: 3,
    icon: 'MessageSquareText',
    accentBg: 'bg-indigo-50 text-indigo-600 border-indigo-200',
    accentSolid: 'bg-indigo-600 hover:bg-indigo-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload any selectable PDF document to index its pages locally in your browser.',
      'Click one of the suggested starter questions or type your own specific question.',
      'Review grounded answers referencing the exact [Page X] sections where facts appear.',
      'Ask follow-up questions freely and export your full Q&A transcript as a .txt file anytime.',
    ],
    faqs: [
      {
        question: 'How does Chat with PDF handle large multi-page documents?',
        answer:
          'Your browser indexes all pages locally and uses BM25 relevance ranking to retrieve the highest-signal page excerpts for every question, keeping responses fast and focused even on 100+ page reports.',
      },
      {
        question: 'Will Chat with PDF invent answers that are not in my file?',
        answer:
          'The assistant is instructed to answer strictly from the retrieved PDF page excerpts and cite [Page X] numbers, stating clearly if a topic does not appear in your document.',
      },
      {
        question: 'Are my uploaded PDFs permanently stored when chatting?',
        answer:
          'No. Page text extraction happens locally in your browser memory, and no document files are stored on disk or in a database.',
      },
    ],
    relatedIds: ['ai-pdf-summarizer', 'pdf-translator', 'ai-ocr'],
  },
  {
    id: 'pdf-translator',
    slug: '/pdf-translator',
    name: 'PDF Translator',
    shortDescription: 'Translate PDF document content accurately across 25+ world languages.',
    longDescription:
      'Translate PDF contracts, manuals, academic articles, and letters into over 25 languages with side-by-side comparison and full Unicode Word (.docx), .txt, and .pdf downloads.',
    category: 'ai',
    isAi: true,
    phase: 3,
    icon: 'Languages',
    accentBg: 'bg-sky-50 text-sky-600 border-sky-200',
    accentSolid: 'bg-sky-600 hover:bg-sky-700',
    popular: false,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload the PDF document you want to translate.',
      'Choose the source language (or Auto-Detect), target language, and page range.',
      'Click "Translate PDF" to translate your document while preserving paragraph and page breaks.',
      'Compare original and translated text side-by-side and download as .docx, .txt, or .pdf.',
    ],
    faqs: [
      {
        question: 'Which languages are supported by PDF Translator?',
        answer:
          'Over 25 languages are supported—including English, Spanish, French, German, Arabic, Urdu, Hindi, Chinese, Japanese, Korean, Portuguese, Italian, Turkish, Russian, Dutch, and more.',
      },
      {
        question: 'Which download format is best for non-Latin scripts like Arabic, Urdu, or Chinese?',
        answer:
          'Download as Word (.docx) or UTF-8 (.txt) for non-Latin scripts so right-to-left and CJK Unicode typography renders natively in Microsoft Word, Google Docs, and text editors.',
      },
      {
        question: 'Can I translate just a specific chapter or page range?',
        answer:
          'Yes! Switch Page Scope to "Custom Range" (for example, "1-5" or "12-15") to translate only the pages you need.',
      },
    ],
    relatedIds: ['ai-pdf-summarizer', 'pdf-to-word', 'ai-ocr'],
  },
  {
    id: 'ai-ocr',
    slug: '/ai-ocr',
    name: 'AI OCR',
    shortDescription: 'Extract accurate editable text from scanned PDFs, receipts, and camera photos.',
    longDescription:
      'Turn non-selectable scanned PDFs, faxed agreements, and photographed pages into clean, searchable, editable text using multimodal Gemini Vision AI or browser WebAssembly OCR.',
    category: 'ai',
    isAi: true,
    phase: 3,
    icon: 'ScanText',
    accentBg: 'bg-amber-50 text-amber-700 border-amber-200',
    accentSolid: 'bg-amber-600 hover:bg-amber-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload a scanned PDF whose text cannot currently be highlighted or copied.',
      'Choose whether to scan all pages or a specific page range, and pick AI Vision OCR or Local Browser WASM OCR.',
      'Click "Run AI OCR" to render each page at high clarity and recognize printed or handwritten text.',
      'Copy the transcribed text or download it directly as an editable Word (.docx) or UTF-8 (.txt) file.',
    ],
    faqs: [
      {
        question: 'What is the difference between AI OCR and PDF to Text?',
        answer:
          'PDF to Text reads existing digital text layers embedded inside electronic PDFs. AI OCR visually reads pixel images on scanned paper documents, receipts, and faxes where no digital text layer exists.',
      },
      {
        question: 'What is the difference between AI Vision OCR and Browser WASM OCR?',
        answer:
          'AI Vision OCR uses multimodal Gemini Flash to recognize multi-language print, tables, and neat handwriting with high accuracy. Browser WASM OCR runs Tesseract entirely offline inside your browser tab.',
      },
      {
        question: 'Can I export the OCR text into Microsoft Word?',
        answer:
          'Yes. After scanning finishes, you can copy the text immediately or export a ready-to-edit .docx or .txt file in one click.',
      },
    ],
    relatedIds: ['pdf-to-text', 'pdf-to-word', 'ai-pdf-summarizer'],
  },
  {
    id: 'pdf-to-excel',
    slug: '/pdf-to-excel',
    name: 'PDF to Excel',
    shortDescription: 'Extract tables, invoices, and financial rows from PDFs into .xlsx and .csv spreadsheets.',
    longDescription:
      'Detect tabular rows and columns inside PDF statements, price lists, and financial reports, preview the live spreadsheet grid in your browser, and download genuine Excel (.xlsx) or .csv files.',
    category: 'ai',
    isAi: true,
    phase: 3,
    icon: 'Table2',
    accentBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accentSolid: 'bg-emerald-600 hover:bg-emerald-700',
    popular: true,
    status: 'active',
    accept: '.pdf,application/pdf',
    multiple: false,
    steps: [
      'Upload a PDF containing tables, line items, financial statements, or schedules.',
      'Choose whether to place each PDF page on its own Excel worksheet tab or merge rows into one combined sheet (plus optional AI column refinement).',
      'Click "Extract to Excel" and inspect the interactive spreadsheet preview right on screen.',
      'Download your ready-to-calculate Microsoft Excel (.xlsx) workbook or UTF-8 (.csv) file.',
    ],
    faqs: [
      {
        question: 'Are numbers in the exported .xlsx file usable in Excel SUM and AVERAGE formulas?',
        answer:
          'Yes! Our SpreadsheetML generator automatically types numeric and currency values as native Excel numbers while keeping leading-zero IDs and labels intact as text.',
      },
      {
        question: 'Does PDF to Excel require uploading my financial statements to a server?',
        answer:
          'No. By default, our geometric coordinate table parser runs 100% locally inside your web browser at zero upload cost. Optional AI table structuring is only invoked if you explicitly toggle it on.',
      },
      {
        question: 'Can I preview the extracted rows and columns before downloading?',
        answer:
          'Yes. Every extracted worksheet tab renders in an interactive table preview right inside the tool page before you download .xlsx or .csv.',
      },
    ],
    relatedIds: ['pdf-to-word', 'pdf-to-text', 'ai-ocr'],
  },
];

export const ALL_TOOLS = [...PHASE_1_TOOLS, ...PHASE_2_TOOLS, ...AI_POWERED_TOOLS];

// Phase 2 is now completely implemented and active
export const PHASE_2_ROADMAP_TOOLS = [];

export function getToolById(id) {
  return ALL_TOOLS.find((tool) => tool.id === id) || null;
}

export function getRelatedTools(tool) {
  if (!tool?.relatedIds) return ALL_TOOLS.slice(0, 3);
  return tool.relatedIds
    .map((id) => getToolById(id))
    .filter(Boolean);
}
