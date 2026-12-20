# PDFKit — Architecture & Design

## Product and technical architecture

PDFKit is a client-side PDF workspace. The browser owns file selection, parsing, rendering and export; user documents are not sent to an application server. The app is a responsive React + TypeScript single-page site built with Vite. `pdf-lib` handles PDF assembly and page transformations; `pdfjs-dist` renders page previews; browser Canvas converts rendered pages to PNG; `JSZip` packages multi-page exports. Images are embedded into PDFs with `pdf-lib`. `@e965/xlsx` reads Excel workbooks and `jspdf-autotable` lays out each worksheet as printable tables. `mammoth` converts Word DOCX files to HTML; `DOMPurify` sanitizes that markup and `html2canvas` with jsPDF renders a local PDF. No account, backend, database, analytics, or persistence is required.

### Structure

- `src/App.tsx`: workspace shell, navigation, task selection, upload and task state.
- `src/components/`: reusable file drop zone, page thumbnails, tool tiles, and task panels.
- `src/lib/pdf.ts`: client-only PDF assembly, page transforms, images-to-PDF, and page-range logic.
- `src/lib/pdf-render.ts`: PDF.js page previews and PDF-to-PNG export.
- `src/lib/excel.ts`: local Excel worksheet parsing and paginated vector-PDF generation.
- `src/lib/word.ts`: sanitized DOCX HTML rendering and paginated image-based PDF export.
- `src/styles.css`: tokens, responsive layout, states and motion.
- `public/manus-routes.json`: source-backed route manifest for the single `/` route.

Vite serves the app on the Webdev Preview port. All application routes are client-side; no API routes are used. Libraries operate entirely in the browser. Excel conversion includes each worksheet's displayed cell values and does not recalculate formulas. DOCX conversion renders sanitized document HTML into a paginated, image-based PDF; legacy binary `.doc` is not supported. The UI should clearly state that selected files remain on the device and identify input-format limitations.

## Design direction

Three distinct styles considered (low-tail selection probabilities):
- Swiss editorial archive (0.06): quiet white canvas, disciplined typography, small vivid annotation color.
- Neo-brutalist scanning desk (0.04): hard edges, oversized type, loud blocks and visible utility labels.
- Warm analog paper atelier (0.08): soft paper hues, tactile surfaces and archival accents.

**Chosen: Swiss editorial archive.** The confirmed brief calls for a polished utility with familiar PDF actions; editorial restraint makes complex file operations feel legible without disguising the work as a marketing landing page.

### Design movement
Swiss modernist editorial design, adapted for a contemporary document utility.

### Core principles
1. Put the next useful action within immediate reach.
2. Use calm hierarchy and generous breathing room; reserve color for action and status.
3. Make file state, progress, privacy and completion unambiguous.
4. Work well with pointer, keyboard and touch across desktop and mobile.

### Color philosophy
A near-white, lightly warm background and ink-navy typography evoke a clean paper workspace while avoiding literal skeuomorphism. A saturated persimmon red-orange is the ownable signature color for primary actions and small status marks. Soft blue-grey surfaces distinguish supporting panels; success and error use conventional green and red with text labels, not color alone.

### Layout paradigm
An editorial workspace with a compact top bar, narrow task rail and broad working canvas. The canvas begins with a short task-oriented headline and upload surface, followed by grouped tools arranged in an asymmetric, responsive card layout. Task mode gives the document and its page sequence the largest area; controls sit beside or below it depending on screen width. Avoid a centered stack of interchangeable feature cards.

### Signature elements
- A folded-corner page glyph with a small persimmon tab as the PDFKit mark.
- Thin rule lines and tiny uppercase section labels, recalling a well-indexed archive.
- Numbered, paper-like page previews with crisp selection and rotation state indicators.

### Interaction philosophy
Actions are direct and reversible where possible. The homepage lets users pick an action before choosing files; tools also accept drag-and-drop. File names, page counts, and task-specific controls stay visible. Buttons have clear labels; asynchronous work gets a progress or busy state; completion offers a local download and a way to start another task. No fake upload progress or simulated results.

### Animation
Keep motion functional and restrained: 140–220 ms fades and small translations for panel entry, tile hover, drag targets and completion. Respect `prefers-reduced-motion`. Avoid perpetual motion and animated decorative backgrounds. Page reorder and file drop use immediate visual feedback.

### Typography system
Use a reliable sans-serif UI stack (`Inter`, `Aptos`, `Helvetica Neue`, Arial) for clarity. Headlines use a bold, tight-tracked face; body copy is regular with comfortable line height; metadata and section labels are compact, medium-weight, and consistently uppercase. Use tabular numerals for page numbers and file sizes.

### Brand essence
A calm, capable PDF workbench for people who need to finish a document task quickly, without handing their files to a server. Personality: precise, reassuring, practical.

### Brand voice
Headlines and controls use clear verbs and plain language; avoid inflated promises. Example lines: “Make the PDF do what you need.” “Your files stay on this device.”

### Wordmark & logo
The PDFKit wordmark is a compact custom lockup: a three-sheet outline with a folded corner, the top sheet marked by a persimmon tab, paired with the name in a bold geometric sans. Use the folded page mark alone at small sizes.

### Signature brand color
Persimmon `#F05A3B`.
