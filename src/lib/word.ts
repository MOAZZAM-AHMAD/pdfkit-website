import DOMPurify from 'dompurify';
import html2canvas from 'html2canvas';
import mammoth from 'mammoth/mammoth.browser';
import { jsPDF } from 'jspdf';

const PAGE_WIDTH_PT = 595.28;
const PAGE_HEIGHT_PT = 841.89;
const RENDER_WIDTH_CSS = 794;
const MAX_DOCUMENT_HEIGHT_CSS = 14000;

export async function wordToPdf(file: File): Promise<Uint8Array> {
  if (!file.name.toLowerCase().endsWith('.docx')) {
    throw new Error('Choose a modern Word .docx file. Older .doc files are not supported.');
  }
  const converted = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  if (!converted.value.trim()) throw new Error('This Word document has no content that can be converted.');

  const container = document.createElement('div');
  container.setAttribute('aria-hidden', 'true');
  container.style.cssText = [
    'position:fixed', 'left:-10000px', 'top:0', `width:${RENDER_WIDTH_CSS}px`,
    'max-width:none', 'box-sizing:border-box', 'padding:54px 52px', 'margin:0',
    'background:#ffffff', 'color:#202c39', 'font:14px/1.5 Arial,Helvetica,sans-serif',
    'overflow:visible', 'z-index:-1',
  ].join(';');
  container.innerHTML = DOMPurify.sanitize(converted.value, {
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'video', 'audio'],
    FORBID_ATTR: ['onerror', 'onclick', 'onload', 'style'],
  });

  const stylesheet = document.createElement('style');
  stylesheet.textContent = [
    'h1{font-size:26px;line-height:1.2;margin:0 0 18px;color:#1f2934}',
    'h2{font-size:20px;line-height:1.25;margin:22px 0 12px;color:#263442}',
    'h3{font-size:16px;margin:18px 0 9px;color:#263442}',
    'p{margin:0 0 12px;orphans:3;widows:3}',
    'ul,ol{padding-left:24px;margin:0 0 13px}',
    'li{margin:0 0 5px}',
    'table{width:100%;border-collapse:collapse;margin:15px 0;table-layout:fixed}',
    'td,th{border:1px solid #ccd3da;padding:6px 8px;vertical-align:top;overflow-wrap:anywhere}',
    'th{background:#f0f3f5;font-weight:700}',
    'img{max-width:100%;height:auto}',
    'blockquote{border-left:3px solid #f05a3b;margin:14px 0;padding:3px 0 3px 14px;color:#596573}',
  ].join('\n');
  container.prepend(stylesheet);
  document.body.appendChild(container);

  let fullCanvas: HTMLCanvasElement | undefined;
  try {
    const images = Array.from(container.querySelectorAll('img'));
    for (const image of images) {
      const source = image.getAttribute('src') ?? '';
      if (!source.startsWith('data:image/')) image.remove();
    }
    await Promise.all(Array.from(container.querySelectorAll('img')).map((image) => (image as HTMLImageElement).decode().catch(() => undefined)));
    await document.fonts?.ready;
    if (container.scrollHeight > MAX_DOCUMENT_HEIGHT_CSS) {
      throw new Error('This document is too long for a single browser conversion. Split it into smaller Word files and try again.');
    }
    fullCanvas = await html2canvas(container, {
      backgroundColor: '#ffffff',
      scale: 1.5,
      useCORS: false,
      allowTaint: false,
      logging: false,
      width: RENDER_WIDTH_CSS,
      windowWidth: RENDER_WIDTH_CSS,
    });
    const sourcePageHeight = Math.floor(fullCanvas.width * PAGE_HEIGHT_PT / PAGE_WIDTH_PT);
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = fullCanvas.width;
    const context = pageCanvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the PDF pages in this browser.');

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4', compress: true });
    const pageCount = Math.max(1, Math.ceil(fullCanvas.height / sourcePageHeight));
    for (let page = 0; page < pageCount; page += 1) {
      if (page > 0) pdf.addPage('a4', 'portrait');
      const sourceY = page * sourcePageHeight;
      const sliceHeight = Math.min(sourcePageHeight, fullCanvas.height - sourceY);
      pageCanvas.height = sliceHeight;
      context.clearRect(0, 0, pageCanvas.width, pageCanvas.height);
      context.drawImage(fullCanvas, 0, sourceY, fullCanvas.width, sliceHeight, 0, 0, pageCanvas.width, sliceHeight);
      const image = pageCanvas.toDataURL('image/jpeg', 0.92);
      const outputHeight = PAGE_WIDTH_PT * sliceHeight / fullCanvas.width;
      pdf.addImage(image, 'JPEG', 0, 0, PAGE_WIDTH_PT, outputHeight, undefined, 'FAST');
    }
    return new Uint8Array(pdf.output('arraybuffer'));
  } finally {
    fullCanvas?.remove();
    container.remove();
  }
}
