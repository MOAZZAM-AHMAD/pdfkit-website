import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronRight,
  Combine,
  FileImage,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Files,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  Menu,
  Move,
  RotateCw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { PageEdit } from './lib/pdf';

type ToolId = 'merge' | 'split' | 'reorder' | 'edit' | 'pdf-to-images' | 'images-to-pdf' | 'excel-to-pdf' | 'word-to-pdf';
type Category = 'all' | 'organize' | 'convert' | 'edit';
type Tool = { id: ToolId; group: Exclude<Category, 'all'>; title: string; desc: string; icon: typeof Files; badge?: string; accent: string; short: string };

const tools: Tool[] = [
  { id: 'merge', group: 'organize', title: 'Merge PDFs', desc: 'Bring multiple files together in one clean document.', icon: Combine, accent: 'coral', short: 'Combine' },
  { id: 'split', group: 'organize', title: 'Split PDF', desc: 'Pull out pages or split a document into smaller files.', icon: Scissors, accent: 'lavender', short: 'Separate' },
  { id: 'reorder', group: 'organize', title: 'Reorder pages', desc: 'Arrange pages in the order that makes sense.', icon: Move, accent: 'blue', short: 'Arrange' },
  { id: 'pdf-to-images', group: 'convert', title: 'PDF to images', desc: 'Export every page as a crisp PNG image.', icon: FileImage, accent: 'mint', short: 'Export' },
  { id: 'images-to-pdf', group: 'convert', title: 'Images to PDF', desc: 'Turn PNG, JPG or WebP images into a PDF.', icon: ImagePlus, accent: 'peach', short: 'Convert' },
  { id: 'excel-to-pdf', group: 'convert', title: 'Excel to PDF', desc: 'Turn every worksheet into a clean, paginated table.', icon: FileSpreadsheet, accent: 'mint', short: 'Convert' },
  { id: 'word-to-pdf', group: 'convert', title: 'Word to PDF', desc: 'Make a portable PDF from a modern Word document.', icon: FileText, accent: 'blue', short: 'Convert' },
  { id: 'edit', group: 'edit', title: 'Rotate or delete', desc: 'Make quick page-level fixes before you share.', icon: RotateCw, accent: 'yellow', short: 'Tidy up' },
];

const groupLabel: Record<Tool['group'], string> = { organize: 'Organize', convert: 'Convert', edit: 'Edit' };
const toolCopy: Record<ToolId, { title: string; eyebrow: string; hint: string; button: string }> = {
  merge: { title: 'Merge PDFs', eyebrow: 'ORGANIZE', hint: 'Add two or more PDF files. They’ll be combined in the order shown.', button: 'Merge PDFs' },
  split: { title: 'Split a PDF', eyebrow: 'ORGANIZE', hint: 'Choose one PDF and enter the page groups you want to make.', button: 'Split PDF' },
  reorder: { title: 'Reorder pages', eyebrow: 'ORGANIZE', hint: 'Add a PDF, then move pages into the order you want.', button: 'Save new order' },
  edit: { title: 'Rotate or delete pages', eyebrow: 'EDIT', hint: 'Choose a PDF, then rotate or remove pages before exporting.', button: 'Apply changes' },
  'pdf-to-images': { title: 'Convert PDF to images', eyebrow: 'CONVERT', hint: 'Each page will become a high-resolution PNG in a ZIP file.', button: 'Convert to PNG' },
  'images-to-pdf': { title: 'Convert images to PDF', eyebrow: 'CONVERT', hint: 'Add PNG, JPG or WebP images. Each image becomes one PDF page.', button: 'Create PDF' },
  'excel-to-pdf': { title: 'Convert Excel to PDF', eyebrow: 'CONVERT', hint: 'Add an .xlsx or .xls workbook. Each worksheet becomes a paginated table in the PDF. Formulas use saved values and are not recalculated.', button: 'Convert workbook' },
  'word-to-pdf': { title: 'Convert Word to PDF', eyebrow: 'CONVERT', hint: 'Add a modern .docx file. Its content is rendered locally into a paginated PDF; older .doc files are not supported.', button: 'Convert document' },
};

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}
function isImage(file: File): boolean {
  return file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
}
function isExcel(file: File): boolean {
  return /\.(xlsx|xls)$/i.test(file.name);
}
function isWord(file: File): boolean {
  return file.name.toLowerCase().endsWith('.docx');
}

export default function App() {
  const [category, setCategory] = useState<Category>('all');
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [error, setError] = useState('');
  const [pageCount, setPageCount] = useState(0);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [rangeText, setRangeText] = useState('');
  const [output, setOutput] = useState<{ url: string; name: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const visibleTools = useMemo(() => category === 'all' ? tools : tools.filter((tool) => tool.group === category), [category]);
  const selectedTool = activeTool ? tools.find((tool) => tool.id === activeTool) : undefined;
  const multiFile = activeTool === 'merge' || activeTool === 'images-to-pdf';
  const wantsImages = activeTool === 'images-to-pdf';
  const fileKind = wantsImages ? 'image' : activeTool === 'excel-to-pdf' ? 'Excel workbook' : activeTool === 'word-to-pdf' ? 'Word document' : 'PDF';
  const fileTypeLabel = wantsImages ? 'PNG · JPG · WEBP' : activeTool === 'excel-to-pdf' ? 'EXCEL · XLSX · XLS' : activeTool === 'word-to-pdf' ? 'WORD · DOCX' : 'PDF FILES';
  const accepts = wantsImages ? '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp' : activeTool === 'excel-to-pdf' ? '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel' : activeTool === 'word-to-pdf' ? '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document' : '.pdf,application/pdf';
  const hasPagePreview = activeTool === 'reorder' || activeTool === 'edit';
  const ready = !!activeTool && (activeTool === 'merge' ? files.length >= 2 : activeTool === 'images-to-pdf' ? files.length >= 1 : files.length === 1) && (activeTool !== 'split' || rangeText.trim().length > 0) && !busy && !previewBusy && (!hasPagePreview || pageCount > 0);

  useEffect(() => {
    let cancelled = false;
    const source = files[0];
    if (!source || !hasPagePreview) {
      setThumbs([]);
      setPageCount(0);
      setPageOrder([]);
      setRemoved(new Set());
      setRotations({});
      setPreviewBusy(false);
      return;
    }
    setPreviewBusy(true);
    setError('');
    Promise.all([
      import('./lib/pdf').then(({ getPdfPageCount }) => getPdfPageCount(source)),
      import('./lib/pdf-render').then(({ renderPdfThumbnails }) => renderPdfThumbnails(source)),
    ])
      .then(([count, images]) => {
        if (cancelled) return;
        setPageCount(count);
        setThumbs(images);
        setPageOrder(Array.from({ length: count }, (_, index) => index + 1));
        setRemoved(new Set());
        setRotations({});
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Could not read this PDF.');
      })
      .finally(() => { if (!cancelled) setPreviewBusy(false); });
    return () => { cancelled = true; };
  }, [files, hasPagePreview]);

  useEffect(() => () => { if (output) URL.revokeObjectURL(output.url); }, [output]);

  function resetTask() {
    setFiles([]);
    setError('');
    setOutput(null);
    setPageCount(0);
    setThumbs([]);
    setRemoved(new Set());
    setRotations({});
    setPageOrder([]);
    setRangeText('');
    if (inputRef.current) inputRef.current.value = '';
  }

  function openTool(id: ToolId) {
    resetTask();
    setActiveTool(id);
  }

  function closeTool() {
    setActiveTool(null);
    resetTask();
  }

  function addFiles(incoming: FileList | File[]) {
    if (!activeTool) return;
    const list = Array.from(incoming);
    const valid = list.filter((file) => wantsImages ? isImage(file) : activeTool === 'excel-to-pdf' ? isExcel(file) : activeTool === 'word-to-pdf' ? isWord(file) : isPdf(file));
    if (valid.length !== list.length) {
      const expected = wantsImages ? 'PNG, JPG or WebP images' : activeTool === 'excel-to-pdf' ? 'Excel .xlsx or .xls workbooks' : activeTool === 'word-to-pdf' ? 'modern Word .docx files (not legacy .doc)' : 'PDF files';
      setError(`Please choose ${expected}.`);
    } else {
      setError('');
    }
    if (valid.length === 0) return;
    const next = multiFile ? [...files, ...valid] : valid.slice(0, 1);
    setFiles(next);
    setOutput(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  function removeFile(index: number) {
    setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setOutput(null);
    setError('');
  }

  function movePage(page: number, direction: -1 | 1) {
    setPageOrder((current) => {
      const from = current.indexOf(page);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  }

  function rotatePage(page: number) {
    setRotations((current) => ({ ...current, [page]: ((current[page] ?? 0) + 90) % 360 }));
  }

  function toggleDeletePage(page: number) {
    setRemoved((current) => {
      const next = new Set(current);
      if (next.has(page)) next.delete(page);
      else next.add(page);
      return next;
    });
  }

  function saveBlob(blob: Blob, name: string) {
    if (output) URL.revokeObjectURL(output.url);
    setOutput({ url: URL.createObjectURL(blob), name });
  }

  async function processTask() {
    if (!activeTool || !ready) return;
    setBusy(true);
    setError('');
    setOutput(null);
    try {
      const base = files[0];
      if (activeTool === 'merge') {
        const { mergePdfs } = await import('./lib/pdf');
        saveBlob(new Blob([new DataView((await mergePdfs(files)).buffer as ArrayBuffer)], { type: 'application/pdf' }), 'merged-document.pdf');
      } else if (activeTool === 'split') {
        const [{ getPdfPageCount, parsePageRanges, splitPdf }, { default: JSZip }] = await Promise.all([import('./lib/pdf'), import('jszip')]);
        const groups = parsePageRanges(rangeText, await getPdfPageCount(base));
        const parts = await splitPdf(base, groups);
        const zip = new JSZip();
        parts.forEach((bytes, index) => zip.file(`${base.name.replace(/\.pdf$/i, '')}-part-${index + 1}.pdf`, new DataView(bytes.buffer as ArrayBuffer)));
        saveBlob(await zip.generateAsync({ type: 'blob' }), `${base.name.replace(/\.pdf$/i, '')}-split.zip`);
      } else if (activeTool === 'reorder' || activeTool === 'edit') {
        const { editPdf } = await import('./lib/pdf');
        const edit: PageEdit = { order: pageOrder, removed, rotations };
        const bytes = await editPdf(base, edit);
        saveBlob(new Blob([new DataView(bytes.buffer as ArrayBuffer)], { type: 'application/pdf' }), `${base.name.replace(/\.pdf$/i, '')}-edited.pdf`);
      } else if (activeTool === 'pdf-to-images') {
        const [{ renderPdfPagePngs }, { default: JSZip }] = await Promise.all([import('./lib/pdf-render'), import('jszip')]);
        const images = await renderPdfPagePngs(base);
        const zip = new JSZip();
        images.forEach((blob, index) => zip.file(`${base.name.replace(/\.pdf$/i, '')}-page-${String(index + 1).padStart(3, '0')}.png`, blob));
        saveBlob(await zip.generateAsync({ type: 'blob' }), `${base.name.replace(/\.pdf$/i, '')}-pages.zip`);
      } else if (activeTool === 'excel-to-pdf') {
        const { excelToPdf } = await import('./lib/excel');
        const bytes = await excelToPdf(base);
        saveBlob(new Blob([new DataView(bytes.buffer as ArrayBuffer)], { type: 'application/pdf' }), `${base.name.replace(/\.(xlsx|xls)$/i, '')}.pdf`);
      } else if (activeTool === 'word-to-pdf') {
        const { wordToPdf } = await import('./lib/word');
        const bytes = await wordToPdf(base);
        saveBlob(new Blob([new DataView(bytes.buffer as ArrayBuffer)], { type: 'application/pdf' }), `${base.name.replace(/\.docx$/i, '')}.pdf`);
      } else {
        const { imagesToPdf } = await import('./lib/pdf');
        const bytes = await imagesToPdf(files);
        saveBlob(new Blob([new DataView(bytes.buffer as ArrayBuffer)], { type: 'application/pdf' }), 'images-document.pdf');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong while processing these files. Try another file.');
    } finally {
      setBusy(false);
    }
  }

  function downloadOutput() {
    if (!output) return;
    const link = document.createElement('a');
    link.href = output.url;
    link.download = output.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => { closeTool(); setCategory('all'); }} aria-label="PDFKit home">
          <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 36 36"><path d="M10 4.8h11.8L29 12v17.2a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V6.8a2 2 0 0 1 2-2Z"/><path d="M21.5 5v7.5H29M13 18h10M13 22.5h10M13 27h7"/><path className="brand-fold" d="M21.5 5v7.5H29"/></svg></span>
          <span className="brand-name">pdfkit<span className="brand-period">.</span></span>
        </button>
        <div className="topbar-center"><span className="online-dot" /> A little less friction, every file.</div>
        <div className="topbar-right"><span className="privacy-pill"><LockKeyhole size={13} strokeWidth={2.2} /> Files stay on your device</span><button className="mobile-menu" aria-label="Open menu" onClick={() => setCategory(category === 'all' ? 'organize' : 'all')}><Menu size={19}/></button></div>
      </header>

      <div className="app-layout">
        <aside className="sidebar" aria-label="Tool categories">
          <div className="sidebar-label">WORKSPACE</div>
          <nav className="side-nav">
            <button className={`side-link ${category === 'all' && !activeTool ? 'active' : ''}`} onClick={() => { closeTool(); setCategory('all'); }}><span className="side-icon"><Sparkles size={17}/></span><span>Overview</span></button>
            <div className="side-divider" />
            <div className="sidebar-label side-section-label">YOUR TOOLS</div>
            <button className={`side-link ${category === 'organize' ? 'active' : ''}`} onClick={() => { closeTool(); setCategory('organize'); }}><span className="side-icon"><Files size={17}/></span><span>Organize</span><span className="side-count">3</span></button>
            <button className={`side-link ${category === 'convert' ? 'active' : ''}`} onClick={() => { closeTool(); setCategory('convert'); }}><span className="side-icon"><FileImage size={17}/></span><span>Convert</span><span className="side-count">4</span></button>
            <button className={`side-link ${category === 'edit' ? 'active' : ''}`} onClick={() => { closeTool(); setCategory('edit'); }}><span className="side-icon"><RotateCw size={17}/></span><span>Edit pages</span><span className="side-count">1</span></button>
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-note-icon"><ShieldCheck size={17}/></div>
            <div><strong>Private by default</strong><p>Your files are processed in this browser, not uploaded to a server.</p></div>
          </div>
        </aside>

        <main className="main-content">
          {!activeTool ? (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow"><span className="eyebrow-line"/> YOUR EVERYDAY PDF WORKSPACE</div>
                  <h1>Make the PDF do<br/><span>what you need.</span></h1>
                  <p className="heading-copy">No fuss. Just the tools to get your documents into shape.</p>
                </div>
                <div className="heading-stamp"><span className="stamp-number">01</span><span className="stamp-rule"/><span className="stamp-label">PAPERWORK,<br/>SIMPLIFIED</span></div>
              </div>

              <section className="start-panel" aria-labelledby="start-title">
                <div className="start-copy">
                  <div className="section-kicker"><span className="kicker-star">✳</span> START WITH A FILE</div>
                  <h2 id="start-title">What would you like to do?</h2>
                  <p>Choose a tool first. Your documents never leave this device.</p>
                </div>
                <div className="quick-actions">
                  <button className="quick-action quick-primary" onClick={() => openTool('merge')}><span className="quick-icon"><Combine size={18}/></span><span><b>Merge PDFs</b><small>Put files together</small></span><ChevronRight size={17}/></button>
                  <button className="quick-action" onClick={() => openTool('edit')}><span className="quick-icon edit"><RotateCw size={18}/></span><span><b>Edit pages</b><small>Rotate or remove</small></span><ChevronRight size={17}/></button>
                </div>
              </section>

              <div className="tool-section-head">
                <div><div className="eyebrow"><span className="eyebrow-line"/> THE TOOLBOX</div><h2>Small jobs, handled.</h2></div>
                <div className="tool-filter" aria-label="Filter tools">
                  {(['all', 'organize', 'convert', 'edit'] as Category[]).map((item) => <button key={item} className={category === item ? 'filter-active' : ''} onClick={() => setCategory(item)}>{item === 'all' ? 'All tools' : item === 'edit' ? 'Edit' : item[0].toUpperCase() + item.slice(1)}</button>)}
                </div>
              </div>
              <div className="tools-grid">
                {visibleTools.map((tool, index) => {
                  const Icon = tool.icon;
                  return <button className="tool-card" key={tool.id} onClick={() => openTool(tool.id)}>
                    <div className="tool-card-top"><span className={`tool-icon ${tool.accent}`}><Icon size={19} strokeWidth={1.9}/></span><span className="tool-number">0{index + 1}</span></div>
                    <div className="tool-group">{groupLabel[tool.group]}</div><h3>{tool.title}</h3><p>{tool.desc}</p>
                    <span className="tool-card-arrow" aria-hidden="true"><ArrowRight size={16}/></span>
                  </button>;
                })}
              </div>
              <section className="promise-strip"><div className="promise-icon"><LockKeyhole size={18}/></div><div><strong>Your files stay yours.</strong><p>PDFKit processes supported files in your browser. Files are not sent to a PDFKit upload server.</p></div><span className="promise-index">PDFKIT / 001</span></section>

              <section className="seo-content" aria-labelledby="why-pdfkit">
                <div className="eyebrow"><span className="eyebrow-line"/> SIMPLE DOCUMENT WORKFLOWS</div>
                <h2 id="why-pdfkit">Free online PDF tools, with privacy in mind.</h2>
                <p>PDFKit brings everyday document tasks into one simple workspace. Merge PDF files, split pages into separate documents, reorder or rotate pages, convert PDFs to images, create PDFs from images, and convert supported Word and Excel files to PDF.</p>
                <h3>How PDFKit works</h3>
                <p>Choose a tool, select a file from your device, and run the conversion in your browser. When processing is complete, download the result. Your documents are processed locally by the tools on this page.</p>
                <h3>Frequently asked questions</h3>
                <details><summary>Are my documents uploaded?</summary><p>The current PDFKit tools process selected documents in your browser. The site does not need you to upload documents to a PDFKit processing server.</p></details>
                <details><summary>Which file types are supported?</summary><p>Depending on the tool, PDFKit supports PDF, PNG, JPG, WebP, XLSX, XLS and DOCX files. Older DOC files are not supported by the Word-to-PDF tool.</p></details>
                <details><summary>Can I use PDFKit on a phone?</summary><p>The interface is responsive and can be used on modern mobile browsers. Very large files may work better on a computer with more available memory.</p></details>
              </section>
            </>
          ) : (
            <section className="workflow-view">
              <button className="back-link" onClick={closeTool}><ArrowLeft size={16}/> Back to all tools</button>
              <div className="workflow-heading"><div className="workflow-eyebrow"><span className="eyebrow-line"/> {toolCopy[activeTool].eyebrow} / PDFKIT</div><h1>{toolCopy[activeTool].title}<span className="title-period">.</span></h1><p>{toolCopy[activeTool].hint}</p></div>

              {!output && <div className="workflow-body">
                <div className={`drop-area ${dragging ? 'drag-over' : ''} ${files.length ? 'has-files' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }} onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }}>
                  <input ref={inputRef} className="visually-hidden" type="file" accept={accepts} multiple={multiFile} onChange={(event) => { if (event.target.files) addFiles(event.target.files); }} aria-label="Choose files" />
                  <div className="drop-symbol"><UploadCloud size={24}/></div>
                  <div className="drop-main"><h2>{files.length ? `${multiFile ? 'Add another' : 'Replace selected'} ${fileKind}` : `Drop ${fileKind} here`}</h2><p>or <button className="text-button" onClick={() => inputRef.current?.click()}>browse files</button> from your device</p></div>
                  <div className="drop-meta"><span>{fileTypeLabel}</span><span className="meta-separator">/</span><span>PROCESSED LOCALLY</span></div>
                </div>

                {files.length > 0 && <div className="file-list">
                  <div className="file-list-head"><span>SELECTED FILES</span><span>{files.length} {files.length === 1 ? 'file' : 'files'}</span></div>
                  {files.map((file, index) => <div className="file-row" key={`${file.name}-${index}`}><span className="file-icon"><FileText size={17}/></span><div className="file-info"><strong title={file.name}>{file.name}</strong><small>{formatSize(file.size)}{index === 0 && pageCount ? ` · ${pageCount} pages` : ''}</small></div><span className="file-ready"><Check size={13}/> Ready</span><button className="icon-button remove-file" aria-label={`Remove ${file.name}`} onClick={() => removeFile(index)}><X size={16}/></button></div>)}
                </div>}

                {activeTool === 'split' && files.length > 0 && <div className="settings-card"><label htmlFor="page-ranges">PAGE GROUPS <span>Use commas between groups. Example: 1-3, 4, 5-8</span></label><input id="page-ranges" value={rangeText} onChange={(event) => setRangeText(event.target.value)} placeholder="1-3, 4-6"/><p>Enter the page groups you need. Each group becomes a separate PDF inside one ZIP download.</p></div>}

                {hasPagePreview && files.length > 0 && <div className="page-editor">
                  <div className="page-editor-head"><div><span className="page-editor-overline">{activeTool === 'reorder' ? 'PAGE ORDER' : 'PAGE EDITOR'}</span><h2>{previewBusy ? 'Preparing page previews…' : `${pageOrder.length - removed.size} pages to export`}</h2></div>{previewBusy ? <LoaderCircle className="spin" size={19}/> : <span className="editor-hint">{activeTool === 'reorder' ? 'Use arrows to move a page' : 'Rotate or remove each page'}</span>}</div>
                  {!previewBusy && <div className="pages-grid">{pageOrder.map((page, position) => <article className={`page-card ${removed.has(page) ? 'page-removed' : ''}`} key={page}>
                    <div className="page-preview"><img src={thumbs[page - 1]} alt={`Preview of page ${page}`} style={{ transform: `rotate(${rotations[page] ?? 0}deg)` }}/>{removed.has(page) && <span className="removed-overlay">REMOVED</span>}</div>
                    <div className="page-card-footer"><span>PAGE <b>{String(page).padStart(2, '0')}</b></span><div className="page-actions">
                      {activeTool === 'reorder' && <><button aria-label={`Move page ${page} up`} disabled={position === 0} onClick={() => movePage(page, -1)}><ArrowUp size={14}/></button><button aria-label={`Move page ${page} down`} disabled={position === pageOrder.length - 1} onClick={() => movePage(page, 1)}><ArrowDown size={14}/></button></>}
                      {activeTool === 'edit' && <><button aria-label={`Rotate page ${page}`} onClick={() => rotatePage(page)}><RotateCw size={14}/></button><button className={removed.has(page) ? 'restore-page' : 'delete-page'} aria-label={removed.has(page) ? `Restore page ${page}` : `Remove page ${page}`} onClick={() => toggleDeletePage(page)}>{removed.has(page) ? <Check size={14}/> : <Trash2 size={14}/>}</button></>}
                    </div></div>
                  </article>)}</div>}
                </div>}

                {error && <div className="error-message" role="alert"><span>!</span>{error}</div>}
                <div className="workflow-actions"><div className="local-assurance"><LockKeyhole size={15}/><span>Files stay on your device</span></div><button className="process-button" disabled={!ready} onClick={processTask}>{busy ? <><LoaderCircle className="spin" size={17}/> Working locally…</> : <>{toolCopy[activeTool].button}<ArrowRight size={17}/></>}</button></div>
              </div>}

              {output && <div className="result-card"><div className="result-check"><Check size={24}/></div><div className="result-copy"><span className="workflow-eyebrow">ALL DONE / FILE READY</span><h2>Your document is ready.</h2><p>Processed in your browser. Save a copy to your device whenever you’re ready.</p><div className="result-file"><FileText size={17}/><strong>{output.name}</strong></div></div><div className="result-actions"><button className="process-button" onClick={downloadOutput}><ArrowDownToLine size={17}/> Download file</button><button className="start-over" onClick={resetTask}>Use another file <ChevronRight size={15}/></button></div></div>}
              <div className="workflow-privacy"><ShieldCheck size={17}/><span><strong>Private by design.</strong> Your files are processed in this browser and aren’t uploaded to our servers.</span></div>
            </section>
          )}

          <footer className="footer"><span>© {new Date().getFullYear()} PDFKIT</span><nav aria-label="Information pages"><a href="/about.html">About</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a><a href="/contact.html">Contact</a></nav><span>8 ONLINE TOOLS</span></footer>
        </main>
      </div>
    </div>
  );
}
