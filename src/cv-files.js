export const emptyCV = {
  name: '',
  title: '',
  email: '',
  phone: '',
  city: '',
  website: '',
  linkedin: '',
  summary: '',
  photo: '',
  experience: [],
  education: [],
  skills: '',
  languages: [],
  projects: [],
  language: 'en',
  color: '#345648',
  template: 'modern',
};
const textFields = [
  'name',
  'title',
  'email',
  'phone',
  'city',
  'website',
  'linkedin',
  'summary',
  'skills',
];
export function validateCV(raw) {
  if (
    !raw ||
    typeof raw !== 'object' ||
    !Array.isArray(raw.experience) ||
    !Array.isArray(raw.education) ||
    !Array.isArray(raw.languages) ||
    !Array.isArray(raw.projects)
  )
    throw new Error('Choose a Folio CV backup, not an unrelated JSON file.');
  const result = { ...emptyCV };
  for (const key of textFields) {
    if (typeof raw[key] !== 'string' || raw[key].length > 100000)
      throw new Error('This CV contains invalid text fields.');
    result[key] = raw[key];
  }
  for (const key of ['experience', 'education', 'projects']) {
    if (raw[key].length > 200) throw new Error('This CV has too many entries.');
    result[key] = raw[key].map((item) => {
      if (
        !item ||
        ['title', 'company', 'city', 'start', 'end', 'description'].some(
          (k) => typeof item[k] !== 'string',
        )
      )
        throw new Error('This CV has an invalid entry.');
      return {
        id: crypto.randomUUID(),
        ...Object.fromEntries(
          ['title', 'company', 'city', 'start', 'end', 'description'].map((k) => [k, item[k]]),
        ),
        current: item.current === true,
      };
    });
  }
  result.languages = raw.languages.map((item) => {
    if (!item || typeof item.name !== 'string' || typeof item.level !== 'string')
      throw new Error('This CV has an invalid language.');
    return { id: crypto.randomUUID(), name: item.name, level: item.level };
  });
  result.language = raw.language === 'nl' ? 'nl' : 'en';
  result.template = raw.template === 'classic' ? 'classic' : 'modern';
  result.color = /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : emptyCV.color;
  if (raw.photo) {
    if (
      typeof raw.photo !== 'string' ||
      !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(raw.photo) ||
      raw.photo.length > 2000000
    )
      throw new Error('This backup contains an invalid photo.');
    result.photo = raw.photo;
  }
  return result;
}
export function backup(data) {
  return JSON.stringify({ format: 'folio-cv', version: 1, data }, null, 2);
}
export function parseBackup(text) {
  const value = JSON.parse(text);
  if (value.format !== 'folio-cv' || value.version !== 1)
    throw new Error('This is not a supported Folio backup.');
  return validateCV(value.data);
}
export async function resumablePDF(blob, data) {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(await blob.arrayBuffer());
  await doc.attach(new TextEncoder().encode(backup(data)), 'folio-cv.json', {
    mimeType: 'application/json',
    description: 'Editable Folio CV backup',
  });
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
export function parsePDFText(lines) {
  const d = { ...emptyCV, experience: [], education: [], projects: [], languages: [] };
  const headings = {
    profile: 'summary',
    profiel: 'summary',
    'professional profile': 'summary',
    summary: 'summary',
    'work experience': 'experience',
    werkervaring: 'experience',
    experience: 'experience',
    education: 'education',
    opleiding: 'education',
    skills: 'skills',
    vaardigheden: 'skills',
    languages: 'languages',
    talen: 'languages',
    projects: 'projects',
    projecten: 'projects',
  };
  const groups = { header: [] };
  let section = 'header';
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || /^\d+\s*\/\s*\d+$/.test(line)) continue;
    const key = headings[line.toLowerCase()];
    if (key) {
      section = key;
      if (
        ['profiel', 'werkervaring', 'opleiding', 'vaardigheden', 'talen'].includes(
          line.toLowerCase(),
        )
      )
        d.language = 'nl';
    } else (groups[section] ??= []).push(line);
  }
  const header = groups.header;
  d.name = header[0] || '';
  d.title = header[1] || '';
  const contact = header.slice(2).join(' ');
  d.email = contact.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0] || '';
  d.phone = contact.match(/\+?\d[\d ()-]{7,}\d/)?.[0]?.trim() || '';
  d.linkedin = contact.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s•]+/i)?.[0] || '';
  d.summary = (groups.summary || []).join('\n');
  d.skills = (groups.skills || []).join(' ').replace(/\s*[·•]\s*/g, ', ');
  for (const key of ['experience', 'education', 'projects'])
    if (groups[key]?.length)
      d[key] = [
        {
          id: crypto.randomUUID(),
          title: groups[key][0],
          company: '',
          city: '',
          start: '',
          end: '',
          current: false,
          description: groups[key]
            .slice(1)
            .join('\n')
            .replace(/^[•·]\s*/gm, ''),
        },
      ];
  if (groups.languages?.length)
    d.languages = groups.languages
      .join(' ')
      .split(/\s*[·•]\s*/)
      .filter(Boolean)
      .map((line) => {
        const [name, level] = line.split(/\s+[—–-]\s+/);
        return { id: crypto.randomUUID(), name, level: level || '' };
      });
  if (!Object.keys(groups).some((k) => k !== 'header')) d.summary = lines.slice(2).join('\n');
  return d;
}
export async function importCV(file) {
  if (file.size > 15 * 1024 * 1024) throw new Error('Please choose a CV smaller than 15 MB.');
  if (file.name.toLowerCase().endsWith('.json'))
    return { data: parseBackup(await file.text()), exact: true };
  if (!file.name.toLowerCase().endsWith('.pdf'))
    throw new Error('Choose a PDF or a Folio JSON backup.');
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).href;
  let doc, task;
  try {
    task = pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      isEvalSupported: false,
    });
    doc = await task.promise;
    const attachments = await doc.getAttachments();
    const entries =
      attachments instanceof Map ? [...attachments.entries()] : Object.entries(attachments || {});
    const embedded = entries.find(
      ([key, a]) => key === 'folio-cv.json' || a.filename === 'folio-cv.json',
    );
    if (embedded) {
      const content = embedded[1].content || (await doc.getAttachmentContent(embedded[0]));
      return { data: parseBackup(new TextDecoder().decode(content)), exact: true };
    }
    if (doc.numPages > 30) throw new Error('Please choose a CV with 30 pages or fewer.');
    const lines = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      let line = '',
        lastY = null;
      for (const item of content.items) {
        if (!('str' in item)) continue;
        const y = item.transform[5];
        if (lastY !== null && Math.abs(y - lastY) > 3 && line.trim()) {
          lines.push(line.trim());
          line = '';
        }
        line += item.str + ' ';
        lastY = y;
        if (item.hasEOL) {
          if (line.trim()) lines.push(line.trim());
          line = '';
          lastY = null;
        }
      }
      if (line.trim()) lines.push(line.trim());
    }
    if (lines.join('').trim().length < 20)
      throw new Error(
        'This PDF has no readable text. Scanned CVs need OCR first; import a text-based PDF or a Folio backup.',
      );
    return { data: parsePDFText(lines), exact: false, text: lines.join('\n') };
  } catch (error) {
    if (error.name === 'PasswordException')
      throw new Error('This PDF is password-protected. Import an unlocked copy.');
    throw error;
  } finally {
    await task?.destroy();
  }
}
export async function preparePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Choose a JPG, PNG, or WebP photo.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a photo smaller than 10 MB.');
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 400;
  const ctx = canvas.getContext('2d');
  const side = Math.min(bitmap.width, bitmap.height);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 400, 400);
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    400,
    400,
  );
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.88);
}
export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
