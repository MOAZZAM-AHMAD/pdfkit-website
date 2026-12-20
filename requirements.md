# PDFKit — Product Requirements

## Product goal
Provide a polished, browser-first workspace for common PDF tasks. Visitors should be able to choose an action, select or drop documents, process them locally, and download the result.

## User-facing requirements
- Home presents common PDF actions and makes task selection easy.
- PDF files can be chosen through a file picker or drag-and-drop.
- The app clearly explains that processing happens locally in the browser.
- Organize PDFs, including merging, splitting, and reordering pages.
- Convert PDFs to and from common document or image formats.
- Make basic edits, including rotating or deleting pages.

## Initial implementation scope
- Merge multiple PDFs into one.
- Split a PDF by page ranges into downloadable PDF files.
- Reorder pages in a PDF through visible controls.
- Rotate or delete individual pages and export the edited PDF.
- Convert PDF pages to PNG images (download individually or as a ZIP).
- Convert PNG/JPEG/WebP images to a PDF.
- Convert Excel `.xlsx` and `.xls` workbooks to a PDF, preserving worksheet order and tabular cell values; formulas are not recalculated.
- Convert Word `.docx` files to a paginated PDF using browser-rendered document content; legacy `.doc` files are not supported.
- Present a coherent interface for actions that need compatible input; validate file types, page ranges, and file counts with useful error text.

## Privacy and operational constraints
- Files remain in the browser; no file contents are uploaded to an application server.
- Do not add account, server, database, or persistence requirements.
- Explain browser-local processing in the upload area and privacy note.
- Do not claim unsupported conversion formats. All input files are parsed and converted locally; old Word `.doc` is not supported.

## Quality requirements
- Responsive desktop and mobile layout, accessible labels and keyboard-operable controls.
- Show selected filenames and PDF page counts where available.
- Provide clear busy, error, empty, and completed states.
- Download generated output with a useful filename.
- Provide a working home route and keep the route manifest in sync.
