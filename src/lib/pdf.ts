import { PDFDocument, degrees } from 'pdf-lib';

export type PageEdit = {
  order: number[];
  removed: Set<number>;
  rotations: Record<number, number>;
};

export function parsePageRanges(input: string, pageCount: number): number[][] {
  if (!Number.isInteger(pageCount) || pageCount < 1) throw new Error('This PDF has no pages to split.');
  const parts = input.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) throw new Error('Enter one or more page numbers or ranges.');
  const seen = new Set<number>();
  return parts.map((part) => {
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error(`“${part}” is not a valid page number or range.`);
    const first = Number(match[1]);
    const last = match[2] ? Number(match[2]) : first;
    if (first < 1 || last < first || last > pageCount) {
      throw new Error(`Range “${part}” must be between page 1 and page ${pageCount}.`);
    }
    const group = Array.from({ length: last - first + 1 }, (_, index) => first + index);
    for (const page of group) {
      if (seen.has(page)) throw new Error(`Page ${page} appears more than once.`);
      seen.add(page);
    }
    return group;
  });
}

export async function getPdfPageCount(file: File): Promise<number> {
  const source = await PDFDocument.load(await file.arrayBuffer());
  return source.getPageCount();
}

export async function mergePdfs(files: File[]): Promise<Uint8Array> {
  if (files.length < 2) throw new Error('Choose at least two PDFs to merge.');
  const output = await PDFDocument.create();
  for (const file of files) {
    const input = await PDFDocument.load(await file.arrayBuffer());
    const copied = await output.copyPages(input, input.getPageIndices());
    copied.forEach((page) => output.addPage(page));
  }
  return output.save();
}

export async function splitPdf(file: File, groups: number[][]): Promise<Uint8Array[]> {
  const source = await PDFDocument.load(await file.arrayBuffer());
  const outputFiles: Uint8Array[] = [];
  for (const group of groups) {
    const next = await PDFDocument.create();
    const pages = await next.copyPages(source, group.map((page) => page - 1));
    pages.forEach((page) => next.addPage(page));
    outputFiles.push(await next.save());
  }
  return outputFiles;
}

export async function editPdf(file: File, edit: PageEdit): Promise<Uint8Array> {
  const source = await PDFDocument.load(await file.arrayBuffer());
  const sourcePageCount = source.getPageCount();
  const output = await PDFDocument.create();
  const kept = edit.order.filter((page) => !edit.removed.has(page));
  if (kept.length === 0) throw new Error('Keep at least one page in the PDF.');
  if (kept.some((page) => page < 1 || page > sourcePageCount)) throw new Error('The page order is no longer valid. Reopen the file and try again.');
  const pages = await output.copyPages(source, kept.map((page) => page - 1));
  pages.forEach((page, index) => {
    const rotation = edit.rotations[kept[index]] ?? 0;
    if (rotation) page.setRotation(degrees(rotation));
    output.addPage(page);
  });
  return output.save();
}

export async function imagesToPdf(files: File[]): Promise<Uint8Array> {
  if (files.length === 0) throw new Error('Choose at least one image.');
  const output = await PDFDocument.create();
  for (const file of files) {
    const sourceBytes = new Uint8Array(await file.arrayBuffer());
    let embedded;
    if (file.type === 'image/png') {
      embedded = await output.embedPng(sourceBytes);
    } else if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
      embedded = await output.embedJpg(sourceBytes);
    } else {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error(`Could not read ${file.name} in this browser.`);
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const png = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error(`Could not convert ${file.name}.`)), 'image/png');
      });
      embedded = await output.embedPng(new Uint8Array(await png.arrayBuffer()));
    }
    const maxDimension = 792;
    const scale = Math.min(maxDimension / embedded.width, maxDimension / embedded.height, 1);
    const width = embedded.width * scale;
    const height = embedded.height * scale;
    const page = output.addPage([width, height]);
    page.drawImage(embedded, { x: 0, y: 0, width, height });
  }
  return output.save();
}
