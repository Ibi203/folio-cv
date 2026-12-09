import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyCV,
  backup,
  parseBackup,
  validateCV,
  parsePDFText,
  resumablePDF,
} from '../src/cv-files.js';
import { PDFDocument } from 'pdf-lib';
test('editable backup preserves Unicode, photo and fields', () => {
  const data = {
    ...emptyCV,
    name: 'İbrahim Aktas',
    photo: 'data:image/jpeg;base64,YQ==',
    experience: [
      {
        id: 'old',
        title: 'Engineer',
        company: 'Company',
        city: 'Amsterdam',
        start: '2020-01',
        end: '',
        current: true,
        description: 'Built products',
      },
    ],
  };
  const restored = parseBackup(backup(data));
  assert.equal(restored.name, data.name);
  assert.equal(restored.photo, data.photo);
  assert.equal(restored.experience[0].description, 'Built products');
  assert.notEqual(restored.experience[0].id, 'old');
});
test('rejects malformed backups and unsafe photos', () => {
  assert.throws(() => parseBackup('{}'));
  assert.throws(() => validateCV({ ...emptyCV, experience: [{}] }));
  assert.throws(() => validateCV({ ...emptyCV, photo: 'https://example.com/photo.jpg' }));
});
test('older Dutch PDF text remains editable', () => {
  const d = parsePDFText([
    'Test Person',
    'Designer',
    'test@example.com • +31 6 1234 5678',
    'PROFIEL',
    'About me',
    'WERKERVARING',
    'Designer',
    'Company • Amsterdam',
    'Built a product',
    'VAARDIGHEDEN',
    'Figma · Research',
  ]);
  assert.equal(d.language, 'nl');
  assert.equal(d.email, 'test@example.com');
  assert.equal(d.experience[0].description, 'Company • Amsterdam\nBuilt a product');
  assert.equal(d.skills, 'Figma, Research');
});
test('PDF export attaches an editable backup', async () => {
  const doc = await PDFDocument.create();
  doc.addPage();
  const output = await resumablePDF(new Blob([await doc.save()]), emptyCV);
  const loaded = await PDFDocument.load(await output.arrayBuffer());
  assert.equal(loaded.getPageCount(), 1);
  assert.ok(loaded.catalog.get((await import('pdf-lib')).PDFName.of('Names')));
});
test('PDF attachment round trip restores editable photo with PDF.js', async () => {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await PDFDocument.create();
  doc.addPage();
  const data = { ...emptyCV, name: 'Round trip', photo: 'data:image/jpeg;base64,YQ==' };
  const output = await resumablePDF(new Blob([await doc.save()]), data);
  const task = getDocument({ data: new Uint8Array(await output.arrayBuffer()) });
  try {
    const parsed = await task.promise;
    const attachments = await parsed.getAttachments();
    assert.ok(attachments.has('folio-cv.json'));
    const content = await parsed.getAttachmentContent('folio-cv.json');
    const restored = parseBackup(new TextDecoder().decode(content));
    assert.equal(restored.photo, data.photo);
    assert.equal(restored.name, data.name);
  } finally {
    await task.destroy();
  }
});
