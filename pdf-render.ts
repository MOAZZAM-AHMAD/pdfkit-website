import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export async function renderPdfThumbnails(file: File, maxWidth = 180): Promise<string[]> {
  const source = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const thumbs: string[] = [];
  try {
    for (let number = 1; number <= source.numPages; number += 1) {
      const page = await source.getPage(number);
      const initial = page.getViewport({ scale: 1 });
      const scale = Math.min(maxWidth / initial.width, 1.25);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not prepare a page preview in this browser.');
      await page.render({ canvasContext: context, viewport }).promise;
      thumbs.push(canvas.toDataURL('image/png'));
      page.cleanup();
    }
    return thumbs;
  } finally {
    await source.destroy();
  }
}

export async function renderPdfPagePngs(file: File): Promise<Blob[]> {
  const source = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const images: Blob[] = [];
  try {
    for (let number = 1; number <= source.numPages; number += 1) {
      const page = await source.getPage(number);
      const viewport = page.getViewport({ scale: 1.7 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not render this PDF page in your browser.');
      await page.render({ canvasContext: context, viewport }).promise;
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Could not export a page image.')), 'image/png');
      });
      images.push(blob);
      page.cleanup();
    }
    return images;
  } finally {
    await source.destroy();
  }
}
