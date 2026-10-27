# Folio — React CV maker

A responsive CV builder with a live preview, Dutch/English CV headings, two templates, five accent colours, browser autosave, and downloadable A4 PDFs with selectable text and automatic pagination.

## Run

```sh
npm install
npm run dev
```

Open http://localhost:5173. Build with `npm run build`; serve the build with `npm run preview`.

Edit the example CV or choose **Design & layout → Start with a blank CV**. Add work experience, education, skills, languages, and projects. **Download PDF** exports your current details. CV language changes headings and date formatting; it does not translate your own writing.

CV data stays in localStorage in your browser, without a server or account. Clearing browser data deletes the saved draft. PDF generation runs on your device with React PDF; long content automatically paginates. The continuous HTML preview approximates the PDF layout. Google Fonts are used for the editor; PDF fonts are embedded standard fonts.

## Photos and importing

Use **Personal details → Upload photo** to add an optional JPG, PNG, or WebP image (up to 10 MB). Photos are centre-cropped to a square, resized locally, saved with your draft, and included in your PDF. You can change or remove the photo.

**Save editable copy** downloads a Folio JSON backup. **Import CV** accepts these backups and PDFs (up to 15 MB). Newly exported PDFs embed an editable Folio backup, so importing them restores fields, photo, language, and styling. This attached backup contains the same CV data, including the photo.

For older or other text-based PDFs, import extracts text and recognises common English/Dutch headings. This is a basic import: review the fields, split grouped jobs/education entries, and add any missing dates, contact details, or photo. Scanned/image-only and password-protected PDFs are not supported. Import shows a review step before replacing your draft and lets you download the current CV first. All processing happens locally.

Run import/export validation tests with `node --test tests/cv-files.test.js`.
