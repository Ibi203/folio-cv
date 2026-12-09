# Folio — React CV maker

A responsive CV builder with a live preview, Dutch/English CV headings, two templates, five accent colours, browser autosave, and downloadable A4 PDFs with selectable text and automatic pagination.

## Run

```sh
npm install
npm run dev
```

Open http://localhost:5173. Build with `npm run build`; serve the build with `npm run preview`.

The CV starts blank: use **CV-coach** to work through missing details, or fill in the sections yourself. Add work experience, education, skills, languages, and projects. **Download PDF** exports your current details. CV language changes headings and date formatting; it does not translate your own writing.

CV data stays in localStorage in your browser, without a server or account. Clearing browser data deletes the saved draft. PDF generation runs on your device with React PDF; long content automatically paginates. The continuous HTML preview approximates the PDF layout. Google Fonts are used for the editor; PDF fonts are embedded standard fonts.

## Local CV coach

Choose **CV-coach** in the left navigation to open the guided flow in the CV Builder panel; it is separate from **Personal details**. After each answer, the coach updates the CV data and the preview on the right immediately. The other navigation items remain available for manual edits. The coach uses a local Ollama model. Install and start Ollama, then download a model:

```sh
ollama pull llama3.2:3b
ollama serve
```

If Ollama is already running in the background, you can skip `ollama serve`. When Ollama blocks browser requests, allow the app's origin (`http://localhost:5173`) with `OLLAMA_ORIGINS` and restart Ollama. In PowerShell, for example:

```powershell
$env:OLLAMA_ORIGINS="http://localhost:5173"
ollama serve
```

Enter the model name in the coach (default: `llama3.2:3b`). The coach sends the current answer directly to Ollama at `http://localhost:11434`; it does not use a remote AI service. CV content continues to be saved in the browser.

Choose **Voice assistant** in the left navigation to ask questions about using Folio. Answers appear in the chat and are read aloud using your browser's built-in speech synthesis. The assistant uses the same local Ollama model through the Vite `/ollama` proxy; text-to-speech does not send audio anywhere.

## Photos and importing

Use **Personal details → Upload photo** to add an optional JPG, PNG, or WebP image (up to 10 MB). Photos are centre-cropped to a square, resized locally, saved with your draft, and included in your PDF. You can change or remove the photo.

**Save editable copy** downloads a Folio JSON backup. **Import CV** accepts these backups and PDFs (up to 15 MB). Newly exported PDFs embed an editable Folio backup, so importing them restores fields, photo, language, and styling. This attached backup contains the same CV data, including the photo.

For older or other text-based PDFs, import extracts text and recognises common English/Dutch headings. This is a basic import: review the fields, split grouped jobs/education entries, and add any missing dates, contact details, or photo. Scanned/image-only and password-protected PDFs are not supported. Import shows a review step before replacing your draft and lets you download the current CV first. All processing happens locally.

Run import/export validation tests with `node --test tests/cv-files.test.js`.
