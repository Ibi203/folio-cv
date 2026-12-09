import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight,
  Check,
  CheckCheck,
  Download,
  Printer,
  FileText,
  UserRound,
  BriefcaseBusiness,
  GraduationCap,
  Sparkles,
  Languages,
  FolderOpen,
  Plus,
  Trash2,
  Palette,
  ShieldCheck,
  RotateCcw,
  X,
  Eye,
  Pencil,
  Leaf,
  CircleHelp,
  Bot,
  Send,
  Volume2,
} from 'lucide-react';
import { Document, Page, Text, View, Image, StyleSheet, pdf } from '@react-pdf/renderer';
import './style.css';
import { emptyCV, backup, importCV, preparePhoto, resumablePDF, saveFile } from './cv-files';
import { askAssistant } from './assistant';
import { speakText, stopSpeaking } from './speech';

const uid = () => crypto.randomUUID();
const legacyExample = {
  photo: '',
  name: 'Alex de Vries',
  title: 'Product Designer',
  email: 'alex.devries@email.com',
  phone: '+31 6 1234 5678',
  city: 'Amsterdam, Netherlands',
  website: 'alexdevries.design',
  linkedin: 'linkedin.com/in/alexdevries',
  summary:
    'Thoughtful product designer with 5+ years of experience turning complex problems into simple, human experiences. I bring curiosity, a collaborative mindset, and an eye for detail to every team I join.',
  experience: [
    {
      id: 'e1',
      title: 'Senior Product Designer',
      company: 'Mollie',
      city: 'Amsterdam',
      start: '2022-03',
      end: '',
      current: true,
      description:
        'Led the design of a new merchant dashboard, improving task completion by 28%.\nPartnered with engineers and product managers to ship accessible, intuitive experiences.\nBuilt and maintained a design system used by 4 product teams.',
    },
    {
      id: 'e2',
      title: 'Product Designer',
      company: 'Studio North',
      city: 'Utrecht',
      start: '2019-09',
      end: '2022-02',
      current: false,
      description:
        'Designed digital products for ambitious brands, from discovery to delivery.\nTranslated user research into clear journeys, prototypes, and polished interfaces.',
    },
  ],
  education: [
    {
      id: 'ed1',
      title: 'BSc Communication & Multimedia Design',
      company: 'Amsterdam University of Applied Sciences',
      city: 'Amsterdam',
      start: '2015-09',
      end: '2019-07',
      description: '',
    },
  ],
  skills: 'Product design, User research, Figma, Prototyping, Design systems, Accessibility',
  languages: [
    { id: 'l1', name: 'Dutch', level: 'Native' },
    { id: 'l2', name: 'English', level: 'Fluent' },
  ],
  projects: [],
  language: 'en',
  color: '#345648',
  template: 'modern',
};
const example = {
  ...emptyCV,
  experience: [],
  education: [],
  languages: [],
  projects: [],
};
const legacyExampleIds = {
  experience: new Set(legacyExample.experience.map((item) => item.id)),
  education: new Set(legacyExample.education.map((item) => item.id)),
  languages: new Set(legacyExample.languages.map((item) => item.id)),
};
function removeLegacyExamples(saved) {
  const cleaned = { ...example, ...saved };
  for (const key of [
    'name',
    'title',
    'email',
    'phone',
    'city',
    'website',
    'linkedin',
    'summary',
    'skills',
  ]) {
    if (cleaned[key] === legacyExample[key]) cleaned[key] = emptyCV[key];
  }
  for (const key of Object.keys(legacyExampleIds)) {
    cleaned[key] = cleaned[key].filter((item) => !legacyExampleIds[key].has(item.id));
  }
  return cleaned;
}
const sections = [
  ['personal', 'Personal details', UserRound],
  ['profile', 'Professional profile', FileText],
  ['experience', 'Work experience', BriefcaseBusiness],
  ['education', 'Education', GraduationCap],
  ['skills', 'Skills', Sparkles],
  ['languages', 'Languages', Languages],
  ['projects', 'Projects', FolderOpen],
];
const labels = {
  en: {
    profile: 'Profile',
    experience: 'Work experience',
    education: 'Education',
    skills: 'Skills',
    languages: 'Languages',
    projects: 'Projects',
    present: 'Present',
  },
  nl: {
    profile: 'Profiel',
    experience: 'Werkervaring',
    education: 'Opleiding',
    skills: 'Vaardigheden',
    languages: 'Talen',
    projects: 'Projecten',
    present: 'Heden',
  },
};
function date(value, lang) {
  if (!value) return '';
  return new Date(value + '-01T12:00:00').toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB', {
    month: 'short',
    year: 'numeric',
  });
}
function period(item, d) {
  return [
    date(item.start, d.language),
    item.current ? labels[d.language].present : date(item.end, d.language),
  ]
    .filter(Boolean)
    .join(' — ');
}
function blocks(d) {
  const t = labels[d.language];
  return [
    { title: t.profile, type: 'paragraph', text: d.summary },
    ...['experience', 'education'].map((key) => ({
      title: t[key],
      type: 'entries',
      items: d[key],
    })),
    {
      title: t.skills,
      type: 'paragraph',
      text: d.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .join('  ·  '),
    },
    {
      title: t.languages,
      type: 'paragraph',
      text: d.languages
        .filter((l) => l.name)
        .map(
          (l) =>
            l.name +
            ' — ' +
            (d.language === 'nl'
              ? {
                  Native: 'Moedertaal',
                  Fluent: 'Vloeiend',
                  Advanced: 'Gevorderd',
                  Intermediate: 'Gemiddeld',
                  Basic: 'Basis',
                }[l.level] || l.level
              : l.level),
        )
        .join('   ·   '),
    },
    { title: t.projects, type: 'entries', items: d.projects },
  ].filter((b) => b.text || b.items?.length);
}
const ps = StyleSheet.create({
  page: { padding: 42, fontFamily: 'Helvetica', fontSize: 9, lineHeight: 1.55, color: '#303b36' },
  name: { fontSize: 28, fontFamily: 'Helvetica-Bold', lineHeight: 1.2 },
  role: { fontSize: 13, marginTop: 5 },
  contact: { fontSize: 8, color: '#637169', marginTop: 12 },
  section: { marginTop: 18 },
  heading: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    letterSpacing: 1.3,
    paddingBottom: 5,
    borderBottomWidth: 0.6,
    borderBottomColor: '#dce3de',
    marginBottom: 8,
  },
  entry: { marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  job: { fontFamily: 'Helvetica-Bold', fontSize: 10, flex: 1 },
  dates: { fontSize: 8, color: '#637169' },
  company: { fontSize: 9, marginBottom: 4 },
  bullet: { flexDirection: 'row', gap: 5, marginBottom: 2 },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 42,
    right: 42,
    fontSize: 8,
    color: '#839087',
    textAlign: 'right',
  },
});
function PDFDocument({ data: d }) {
  return (
    <Document title={`${d.name || 'My'} CV`} author={d.name}>
      <Page
        size="A4"
        style={[ps.page, d.template === 'classic' ? { fontFamily: 'Times-Roman' } : {}]}
      >
        <View
          style={{
            borderTopWidth: d.template === 'modern' ? 4 : 0,
            borderTopColor: d.color,
            paddingTop: 16,
            paddingRight: d.photo ? 84 : 0,
            minHeight: d.photo ? 105 : 0,
          }}
        >
          {d.photo && (
            <Image
              src={d.photo}
              style={{
                position: 'absolute',
                right: 0,
                top: 16,
                width: 68,
                height: 68,
                borderRadius: 34,
                objectFit: 'cover',
              }}
            />
          )}
          <Text style={[ps.name, { color: d.color }]}>{d.name || 'Your name'}</Text>
          <Text style={[ps.role, { color: d.color }]}>{d.title}</Text>
          <Text style={ps.contact}>
            {[d.email, d.phone, d.city, d.website, d.linkedin].filter(Boolean).join('   •   ')}
          </Text>
        </View>
        {blocks(d).map((b) => (
          <View key={b.title} style={ps.section}>
            <Text minPresenceAhead={40} style={[ps.heading, { color: d.color }]}>
              {b.title.toUpperCase()}
            </Text>
            {b.type === 'paragraph' ? (
              <Text>{b.text}</Text>
            ) : (
              b.items.map((item) => (
                <View key={item.id} style={ps.entry}>
                  <View minPresenceAhead={35} style={ps.row}>
                    <Text style={ps.job}>{item.title}</Text>
                    <Text style={ps.dates}>{period(item, d)}</Text>
                  </View>
                  <Text minPresenceAhead={20} style={[ps.company, { color: d.color }]}>
                    {[item.company, item.city].filter(Boolean).join(' · ')}
                  </Text>
                  {item.description
                    .split('\n')
                    .filter(Boolean)
                    .map((line, i) => (
                      <View key={i} style={ps.bullet}>
                        <Text>•</Text>
                        <Text style={{ flex: 1 }}>{line}</Text>
                      </View>
                    ))}
                </View>
              ))
            )}
          </View>
        ))}
        <Text
          fixed
          style={ps.footer}
          render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
        />
      </Page>
    </Document>
  );
}
function Field({ label, value, onChange, wide, type = 'text', placeholder }) {
  return (
    <label className={'field ' + (wide ? 'wide' : '')}>
      <span>{label}</span>
      <input
        type={type}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
const coachTextFields = [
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
const coachEntryFields = ['experience', 'education', 'projects'];
const coachEntryTextFields = ['title', 'company', 'city', 'start', 'end', 'description'];
const coachOptionalFields = ['phone', 'website', 'linkedin', 'projects'];
const coachQuestionKeywords = {
  name: ['naam', 'name'],
  title: ['titel', 'functie', 'beroep', 'profession'],
  email: ['e-mail', 'email'],
  phone: ['telefoon', 'phone'],
  city: ['locatie', 'stad', 'land', 'woon', 'city'],
  website: ['website', 'portfolio'],
  linkedin: ['linkedin'],
  summary: ['profiel', 'samenvatting', 'achtergrond', 'over jezelf', 'over jou'],
  skills: ['vaardig', 'skills', 'competent', 'tools'],
  experience: ['werkervaring', 'ervaring', 'werkgever', 'resultaat', 'baan', 'job', 'work'],
  education: ['opleiding', 'studie', 'school', 'diploma', 'education'],
  languages: ['taal', 'talen', 'language'],
  projects: ['project'],
};
const coachFallbackQuestions = {
  name: 'Wat is je volledige naam?',
  title: 'Wat is je professionele functietitel?',
  email: 'Welk e-mailadres kunnen werkgevers gebruiken om je te bereiken?',
  city: 'In welke stad en welk land woon je?',
  summary: 'Hoe zou je jezelf en je professionele profiel kort omschrijven?',
  skills: 'Welke vaardigheden, vakkennis en tools wil je op je CV zetten?',
  experience:
    'Kun je je meest recente werkervaring beschrijven? Noem je functie, werkgever, periode en belangrijkste resultaat.',
  education: 'Welke opleiding heb je gevolgd? Noem de opleiding, instelling en periode.',
  languages: 'Welke talen spreek je en wat is je niveau per taal?',
};
function findMissingCoachFields(data) {
  const missing = coachTextFields.filter((key) => {
    const value = typeof data[key] === 'string' ? data[key].trim() : '';
    return !value || (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
  });
  for (const key of coachEntryFields) {
    if (!Array.isArray(data[key]) || data[key].length === 0) missing.push(key);
  }
  if (!Array.isArray(data.languages) || data.languages.length === 0) missing.push('languages');
  return missing;
}
function findCoachQuestionField(reply, missingFields) {
  if (!reply.includes('?')) return null;
  const text = reply.toLocaleLowerCase('nl');
  return (
    missingFields.find((field) =>
      (coachQuestionKeywords[field] || []).some((keyword) => text.includes(keyword)),
    ) || null
  );
}
function normalizeCoachUpdates(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Ollama gaf geen geldige CV-updates terug.');
  }
  const updates = {};
  for (const key of coachTextFields) {
    if (Object.prototype.hasOwnProperty.call(raw, key)) {
      if (typeof raw[key] !== 'string') {
        throw new Error(`Ollama gaf een ongeldig antwoord voor ${key}.`);
      }
      updates[key] = raw[key];
    }
  }
  if (Object.prototype.hasOwnProperty.call(raw, 'languages')) {
    if (!Array.isArray(raw.languages)) throw new Error('Ollama gaf ongeldige talen terug.');
    updates.languages = raw.languages
      .filter((item) => item && typeof item === 'object' && typeof item.name === 'string')
      .map((item) => ({
        id: crypto.randomUUID(),
        name: item.name,
        level: ['Native', 'Fluent', 'Advanced', 'Intermediate', 'Basic'].includes(item.level)
          ? item.level
          : 'Fluent',
      }));
  }
  for (const key of coachEntryFields) {
    if (Object.prototype.hasOwnProperty.call(raw, key)) {
      if (!Array.isArray(raw[key])) throw new Error(`Ollama gaf ongeldige gegevens voor ${key}.`);
      updates[key] = raw[key]
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          id: crypto.randomUUID(),
          title: typeof item.title === 'string' ? item.title : '',
          company: typeof item.company === 'string' ? item.company : '',
          city: typeof item.city === 'string' ? item.city : '',
          start:
            typeof item.start === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(item.start)
              ? item.start
              : '',
          end:
            typeof item.end === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(item.end)
              ? item.end
              : '',
          current: item.current === true,
          description: typeof item.description === 'string' ? item.description : '',
        }));
    }
  }
  return updates;
}
function CVCoach({ data, setData, open }) {
  const [model, setModel] = useState('llama3.2:3b');
  const [status, setStatus] = useState('idle');
  const [input, setInput] = useState('');
  const [hasAnswered, setHasAnswered] = useState(false);
  const [pendingField, setPendingField] = useState(null);
  const [skippedFields, setSkippedFields] = useState([]);
  const [messages, setMessages] = useState([]);
  const initialRequest = useRef(false);
  const messageList = useRef(null);
  const busy = status === 'checking' || status === 'sending';

  useEffect(() => {
    messageList.current?.scrollTo({ top: messageList.current.scrollHeight, behavior: 'smooth' });
  }, [messages, status]);

  async function requestCoach(
    history,
    currentData,
    initial = false,
    retryAnswer = '',
    skipped = skippedFields,
  ) {
    setStatus(initial ? 'checking' : 'sending');
    try {
      if (!model.trim()) {
        throw new Error('Vul de naam in van een lokaal Ollama-model, bijvoorbeeld llama3.2:3b.');
      }
      const cvData = {
        name: currentData.name,
        title: currentData.title,
        email: currentData.email,
        phone: currentData.phone,
        city: currentData.city,
        website: currentData.website,
        linkedin: currentData.linkedin,
        summary: currentData.summary,
        experience: currentData.experience,
        education: currentData.education,
        skills: currentData.skills,
        languages: currentData.languages,
        projects: currentData.projects,
      };
      const systemPrompt = `Je bent een Nederlandstalige CV-coach. Controleer de huidige CV-data en de opgegeven lijst met ontbrekende velden. Stel één duidelijke, concrete vraag tegelijk over een veld uit die lijst. Geef nooit alleen een algemene vraag zoals "Wat moet ik verder nog invullen?". Zeg niet dat de CV klaar is en zet done niet op true zolang verplichte velden ontbreken. Sla velden die al goed zijn ingevuld over. Vraag door als een antwoord te vaag of onvolledig is; vraag bij werkervaring bijvoorbeeld naar functie, werkgever, periode en resultaten. Vraag bij opleiding naar opleiding, instelling en periode. Verwerk alleen informatie die de gebruiker zelf geeft en verzin niets.
De velden zijn naam, functietitel, e-mail, telefoon, locatie, website, LinkedIn, profieltekst, vaardigheden, werkervaring (functie, werkgever, locatie, start/eind, resultaten), opleidingen (titel, instelling, locatie, periode), talen (naam en niveau) en projecten (naam, organisatie, locatie, periode en beschrijving). Telefoon, website, LinkedIn en projecten zijn optioneel. Als de gebruiker een optioneel veld overslaat, ga dan verder zonder dat veld te vullen. Stel geen vragen opnieuw als de gebruiker ze al heeft beantwoord of overgeslagen.
Geef uitsluitend JSON terug in de vorm {"reply":"vriendelijke reactie met maximaal één vervolgvraag","updates":{},"done":false}. updates bevat alleen CV-velden waarvoor de gebruiker nieuwe informatie gaf. Voor tekstvelden zijn de waarden strings; voor experience, education en projects zijn het volledige arrays van objecten {"title":"","company":"","city":"","start":"YYYY-MM of leeg","end":"YYYY-MM of leeg","current":false,"description":""}; voor languages is het een volledig array van {"name":"","level":"Native|Fluent|Advanced|Intermediate|Basic"}. Behoud bestaande items in volledige arrays en voeg alleen nieuwe of gecorrigeerde informatie toe. Zet done op true als de gebruiker geen ontbrekende velden meer hoeft in te vullen.`;
      const context = `${initial ? 'Bekijk eerst de CV en stel een concrete vraag over het belangrijkste ontbrekende veld.' : 'Verwerk het laatste antwoord, werk alleen de relevante CV-velden bij en stel een concrete vervolgvraag over een overgebleven veld.'}
Ontbrekende of mogelijk onvolledige velden: ${JSON.stringify(findMissingCoachFields(currentData).filter((key) => !skipped.includes(key)))}
Huidige CV-data: ${JSON.stringify(cvData)}`;
      const response = await fetch('http://localhost:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: model.trim(),
          stream: false,
          format: 'json',
          messages: [
            { role: 'system', content: systemPrompt },
            ...(initial ? [] : history),
            { role: 'user', content: context },
          ],
        }),
      });
      if (!response.ok) {
        throw new Error(`Ollama gaf HTTP ${response.status}. Controleer of Ollama actief is.`);
      }
      const result = await response.json();
      const reply = JSON.parse(result.message?.content || '');
      if (
        !reply ||
        typeof reply.reply !== 'string' ||
        !reply.reply.trim() ||
        typeof reply.done !== 'boolean'
      ) {
        throw new Error('Ollama gaf geen antwoord in het verwachte formaat. Probeer het opnieuw.');
      }
      const updates = normalizeCoachUpdates(reply.updates);
      const nextData = initial ? currentData : { ...currentData, ...updates };
      if (!initial && Object.keys(updates).length) {
        setData((current) => ({ ...current, ...updates }));
      }
      const missingFields = findMissingCoachFields(nextData).filter(
        (key) => !skipped.includes(key),
      );
      const requiredMissing = missingFields.filter((key) => !coachOptionalFields.includes(key));
      let nextPendingField = findCoachQuestionField(reply.reply, missingFields);
      let nextReply = reply.reply;
      if (requiredMissing.length && !nextPendingField) {
        nextPendingField = requiredMissing[0];
        nextReply = coachFallbackQuestions[nextPendingField];
      } else if (!requiredMissing.length && !nextPendingField && !reply.done) {
        nextReply =
          'De belangrijkste CV-onderdelen zijn ingevuld. Telefoon, website, LinkedIn en projecten kun je eventueel later toevoegen.';
      }
      setPendingField(nextPendingField);
      setMessages([...history, { role: 'assistant', content: nextReply }]);
      setStatus(nextPendingField ? 'ready' : 'done');
    } catch (error) {
      setMessages([
        ...history,
        {
          role: 'assistant',
          content: `${error.message || 'Er ging iets mis.'} Controleer Ollama en probeer het opnieuw.`,
        },
      ]);
      if (initial) {
        initialRequest.current = false;
        setStatus('error');
      } else {
        setInput(retryAnswer);
        setStatus('ready');
      }
    }
  }

  useEffect(() => {
    if (!open || status !== 'idle' || initialRequest.current) return;
    initialRequest.current = true;
    const history = [
      {
        role: 'assistant',
        content:
          'Hoi! Ik controleer welke CV-gegevens nog ontbreken. Je antwoorden gaan alleen naar Ollama op je eigen computer.',
      },
    ];
    if (!data.name.trim()) {
      setPendingField('name');
      setMessages([...history, { role: 'assistant', content: 'Wat is je volledige naam?' }]);
      setStatus('ready');
      return;
    }
    setMessages([...history, { role: 'assistant', content: 'Ik kijk je CV even na…' }]);
    requestCoach(history, data, true);
  }, [open, status]);

  async function sendAnswer(answer) {
    if (!answer || status !== 'ready') return;
    const history = [...messages, { role: 'user', content: answer }];
    setInput('');
    setHasAnswered(true);
    setMessages(history);
    let currentData = data;
    let skipped = skippedFields;
    if (pendingField) {
      if (answer.trim().toLocaleLowerCase('nl') === 'overslaan') {
        skipped = [...new Set([...skippedFields, pendingField])];
        setSkippedFields(skipped);
      } else if (coachTextFields.includes(pendingField) && !answer.includes('?')) {
        currentData = { ...data, [pendingField]: answer.trim() };
        setData(currentData);
      }
    }
    setPendingField(null);
    await requestCoach(history, currentData, false, answer, skipped);
  }

  function submit(event) {
    event.preventDefault();
    sendAnswer(input.trim());
  }

  function retryScan() {
    initialRequest.current = false;
    setHasAnswered(false);
    setPendingField(null);
    setSkippedFields([]);
    setInput('');
    setMessages([]);
    setStatus('idle');
  }

  return (
    <section className="coach-card" hidden={!open} aria-label="CV-chatcoach">
      <div className="coach-heading">
        <span className="coach-icon">
          <Bot size={16} />
        </span>
        <div>
          <b>CV-coach</b>
          <small>
            {status === 'done'
              ? 'CV-CHECK KLAAR'
              : status === 'checking'
                ? 'CV WORDT GECONTROLEERD'
                : 'LOKALE OLLAMA-COACH'}
          </small>
        </div>
      </div>
      <label className="coach-model">
        <span>Lokaal Ollama-model</span>
        <input
          value={model}
          onChange={(event) => setModel(event.target.value)}
          aria-label="Ollama-modelnaam"
        />
      </label>
      <div className="coach-messages" ref={messageList} role="log" aria-live="polite">
        {messages.map((message, index) => (
          <p className={`coach-message ${message.role}`} key={index}>
            {message.content}
          </p>
        ))}
        {busy && (
          <p className="coach-typing">
            {status === 'checking'
              ? 'Ollama controleert de ontbrekende velden…'
              : 'Ollama denkt mee…'}
          </p>
        )}
      </div>
      {status === 'error' && !hasAnswered ? (
        <button className="coach-restart" onClick={retryScan}>
          Opnieuw controleren
        </button>
      ) : status === 'done' ? (
        <button className="coach-restart" onClick={retryScan}>
          CV opnieuw controleren
        </button>
      ) : (
        <form className="coach-form" onSubmit={submit}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Typ je antwoord…"
            aria-label="Je antwoord voor de CV-coach"
            rows={2}
            disabled={status !== 'ready'}
          />
          <div className="coach-actions">
            <button
              type="button"
              className="coach-skip"
              onClick={() => sendAnswer('Overslaan')}
              disabled={status !== 'ready'}
            >
              Overslaan
            </button>
            <button
              type="submit"
              className="coach-send"
              aria-label="Verstuur antwoord"
              disabled={status !== 'ready' || !input.trim()}
            >
              <Send size={14} /> Verstuur
            </button>
          </div>
        </form>
      )}
      <small className="coach-privacy">
        Antwoorden worden lokaal verwerkt en werken direct door in je CV en preview.
      </small>
    </section>
  );
}
function VoiceAssistant({ data, activePage, open }) {
  const [question, setQuestion] = useState('');
  const [status, setStatus] = useState('ready');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Ask me about using the CV builder. I will answer here and read the reply aloud.',
    },
  ]);
  const [error, setError] = useState('');
  const [speechError, setSpeechError] = useState('');
  const messageList = useRef(null);
  const busy = status === 'sending';

  useEffect(() => {
    messageList.current?.scrollTo({ top: messageList.current.scrollHeight, behavior: 'smooth' });
  }, [messages, status]);

  async function submit(event) {
    event.preventDefault();
    const prompt = question.trim();
    if (!prompt || busy) return;

    const history = [...messages, { role: 'user', content: prompt }];
    setMessages(history);
    setQuestion('');
    setError('');
    setSpeechError('');
    setStatus('sending');
    try {
      const answer = await askAssistant(prompt, data, activePage, data.language, (speechIssue) =>
        setSpeechError(speechIssue.message || 'Text-to-speech is not available.'),
      );
      setMessages([...history, { role: 'assistant', content: answer }]);
    } catch (requestError) {
      setError(
        requestError.message || 'The assistant could not answer. Check Ollama and try again.',
      );
    } finally {
      setStatus('ready');
    }
  }

  function replay(text) {
    try {
      speakText(text, data.language);
      setSpeechError('');
    } catch (speechIssue) {
      setSpeechError(speechIssue.message || 'Text-to-speech is not available.');
    }
  }

  function stopAudio() {
    try {
      stopSpeaking();
      setSpeechError('');
    } catch (speechIssue) {
      setSpeechError(speechIssue.message || 'Text-to-speech is not available.');
    }
  }

  return (
    <section className="coach-card voice-assistant" hidden={!open} aria-label="Voice assistant">
      <div className="coach-heading">
        <span className="coach-icon">
          <Volume2 size={16} />
        </span>
        <div>
          <b>Folio voice assistant</b>
          <small>LOCAL OLLAMA · SPOKEN REPLIES</small>
        </div>
      </div>
      <div className="coach-messages" ref={messageList} role="log" aria-live="polite">
        {messages.map((message, index) => (
          <div className={`voice-message ${message.role}`} key={index}>
            <p className={`coach-message ${message.role}`}>{message.content}</p>
            {message.role === 'assistant' && index > 0 && (
              <button
                type="button"
                className="voice-replay"
                onClick={() => replay(message.content)}
                aria-label="Read this answer aloud"
              >
                <Volume2 size={13} /> Read aloud
              </button>
            )}
          </div>
        ))}
        {busy && <p className="coach-typing">Ollama is preparing a spoken answer…</p>}
      </div>
      {error && (
        <p className="coach-error" role="alert">
          {error}
        </p>
      )}
      {speechError && <p className="coach-note">{speechError}</p>}
      <div className="voice-controls">
        <button type="button" className="coach-skip" onClick={stopAudio}>
          <Volume2 size={13} /> Stop speech
        </button>
      </div>
      <form className="coach-form" onSubmit={submit}>
        <textarea
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask a question about the CV builder…"
          aria-label="Question for the voice assistant"
          rows={2}
          disabled={busy}
        />
        <div className="coach-actions">
          <button type="submit" className="coach-send" disabled={busy || !question.trim()}>
            <Send size={14} /> Ask
          </button>
        </div>
      </form>
      <small className="coach-privacy">
        Your question is sent to Ollama on your computer. Replies are spoken using your browser.
      </small>
    </section>
  );
}
function App() {
  const [data, setData] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('folio-cv-v1'));
      return saved &&
        Array.isArray(saved.experience) &&
        Array.isArray(saved.education) &&
        Array.isArray(saved.languages) &&
        Array.isArray(saved.projects)
        ? removeLegacyExamples(saved)
        : { ...example };
    } catch {
      return { ...example };
    }
  });
  const [active, setActive] = useState('personal');
  const [tab, setTab] = useState('content');
  const [mobile, setMobile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState(true);
  const [reset, setReset] = useState(false);
  const [help, setHelp] = useState(false);
  const photoInput = useRef(null);
  const importInput = useRef(null);
  const [importing, setImporting] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [pendingImport, setPendingImport] = useState(null);
  useEffect(() => {
    setSaved(false);
    const id = setTimeout(() => {
      try {
        localStorage.setItem('folio-cv-v1', JSON.stringify(data));
        setSaved(true);
      } catch {
        setNotice('Browser storage is full or unavailable. Download your PDF to keep your CV.');
      }
    }, 500);
    return () => clearTimeout(id);
  }, [data]);
  const update = (key, value) => setData((d) => ({ ...d, [key]: value }));
  const changeItem = (key, id, field, value) =>
    update(
      key,
      data[key].map((i) => (i.id === id ? { ...i, [field]: value } : i)),
    );
  const remove = (key, id) =>
    update(
      key,
      data[key].filter((i) => i.id !== id),
    );
  const add = (key) =>
    update(key, [
      ...data[key],
      key === 'languages'
        ? { id: uid(), name: '', level: 'Fluent' }
        : {
            id: uid(),
            title: '',
            company: '',
            city: '',
            start: '',
            end: '',
            current: false,
            description: '',
          },
    ]);
  const makePDF = async () => resumablePDF(await pdf(<PDFDocument data={data} />).toBlob(), data);
  async function printCV() {
    setPrinting(true);
    try {
      const url = URL.createObjectURL(await makePDF());
      document.getElementById('cv-print-frame')?.remove();
      const frame = document.createElement('iframe');
      frame.id = 'cv-print-frame';
      frame.title = 'CV print';
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;';
      frame.onload = () => {
        setTimeout(() => {
          try {
            frame.contentWindow.focus();
            frame.contentWindow.print();
          } catch {
            // Some browsers block printing PDFs from frames; open it so it can be printed there.
            window.open(url, '_blank', 'noopener');
          }
          setPrinting(false);
        }, 250);
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      };
      frame.src = url;
      document.body.appendChild(frame);
    } catch (e) {
      console.error(e);
      setNotice('Your CV could not be prepared for printing. Please try again.');
      setPrinting(false);
    }
  }
  async function download() {
    setBusy(true);
    try {
      const blob = await makePDF();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.name.trim().replace(/[^\p{L}\p{N} -]/gu, '') || 'My'} - CV.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setNotice('Your PDF is ready. Good luck with your next chapter!');
    } catch (e) {
      console.error(e);
      setNotice('The PDF could not be created. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  async function uploadPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    try {
      update('photo', await preparePhoto(file));
    } catch (error) {
      setNotice(error.message || 'This photo could not be opened.');
    } finally {
      setPhotoBusy(false);
    }
  }
  async function handleImport(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      setPendingImport({ ...(await importCV(file)), filename: file.name });
    } catch (error) {
      setNotice(error.message || 'This file could not be imported.');
    } finally {
      setImporting(false);
    }
  }
  function downloadBackup() {
    saveFile(
      new Blob([backup(data)], { type: 'application/json' }),
      `${data.name || 'My'} - Folio CV.json`,
    );
  }
  const progress = [
    data.name && data.email,
    data.summary,
    data.experience.length,
    data.education.length,
    data.skills,
    data.languages.length,
  ].filter(Boolean).length;
  return (
    <>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Folio home">
          <span className="brand-icon">
            <Leaf size={22} />
          </span>
          folio<span className="brand-dot">.</span>
        </a>
        <div className="header-middle">
          <span>My workspace</span>
          <span className="slash">/</span>
          <b>Untitled CV</b>
          <span className="draft">DRAFT</span>
        </div>
        <div className="header-actions">
          <input
            hidden
            ref={importInput}
            type="file"
            accept=".pdf,.json"
            aria-label="Import CV file"
            onChange={handleImport}
          />
          <button
            className="secondary"
            onClick={() => importInput.current.click()}
            disabled={importing}
          >
            {importing ? 'Importing…' : 'Import CV'}
          </button>
          <button className="secondary backup-button" onClick={downloadBackup}>
            Save editable copy
          </button>
          <span className="save-status">
            <CheckCheck size={16} />
            {saved ? 'All changes saved' : 'Saving…'}
          </span>
          <div className="export-group" role="group" aria-label="Export your CV">
            <button
              className="print-button"
              onClick={printCV}
              disabled={printing || busy}
              title="Print your CV"
            >
              <Printer size={16} />
              <span>{printing ? 'Preparing…' : 'Print'}</span>
            </button>
            <button className="primary" onClick={download} disabled={busy || printing}>
              <Download size={16} />
              <span>{busy ? 'Preparing PDF…' : 'Download PDF'}</span>
            </button>
          </div>
        </div>
      </header>
      <div className="app-shell">
        <aside className="sidebar">
          <div className="workspace-label">YOUR NEXT CHAPTER</div>
          <h2>Make it yours.</h2>
          <p>
            A little about you.
            <br />A world of possibilities.
          </p>
          <div className="steps-label">BUILD YOUR CV</div>
          <nav>
            {sections.map(([key, title, Icon], index) => (
              <button
                key={key}
                onClick={() => {
                  setActive(key);
                  setTab('content');
                  setMobile(false);
                }}
                className={active === key && tab === 'content' ? 'nav-item active' : 'nav-item'}
              >
                <Icon size={18} />
                <span>{title}</span>
                {index < 6 &&
                [
                  data.name && data.email,
                  data.summary,
                  data.experience.length,
                  data.education.length,
                  data.skills,
                  data.languages.length,
                ][index] ? (
                  <Check size={14} className="nav-check" />
                ) : null}
              </button>
            ))}
            <button
              onClick={() => {
                setActive('coach');
                setTab('content');
                setMobile(false);
              }}
              className={active === 'coach' && tab === 'content' ? 'nav-item active' : 'nav-item'}
            >
              <Bot size={18} />
              <span>CV-coach</span>
            </button>
            <button
              onClick={() => {
                setActive('assistant');
                setTab('content');
                setMobile(false);
              }}
              className={
                active === 'assistant' && tab === 'content' ? 'nav-item active' : 'nav-item'
              }
            >
              <Volume2 size={18} />
              <span>Voice assistant</span>
            </button>
          </nav>
          <div className="sidebar-bottom">
            <div className="completion">
              <span>Your CV is taking shape</span>
              <b>{Math.round((progress / 6) * 100)}%</b>
              <div className="progress">
                <i style={{ width: `${(progress / 6) * 100}%` }} />
              </div>
              <small>
                {progress === 6
                  ? 'Looking good! Make every detail yours.'
                  : 'Keep going. Your next opportunity awaits.'}
              </small>
            </div>
            <button className="help-button" onClick={() => setHelp(true)}>
              <CircleHelp size={17} /> A little guidance <ArrowRight size={14} />
            </button>
            <div className="made-for">
              <span className="flag" /> Made for your next move in NL
            </div>
          </div>
        </aside>
        <main className={'editor ' + (mobile ? 'mobile-hidden' : '')}>
          <div className="editor-top">
            <div className="eyebrow">THE CV BUILDER</div>
            <h1>Your story. Beautifully told.</h1>
            <p>Let’s turn your experience into your next opportunity.</p>
          </div>
          <div className="editor-tabs">
            <button
              className={tab === 'content' ? 'selected' : ''}
              onClick={() => setTab('content')}
            >
              <Pencil size={15} /> Content
            </button>
            <button className={tab === 'design' ? 'selected' : ''} onClick={() => setTab('design')}>
              <Palette size={15} /> Design & layout
            </button>
            <button className="mobile-preview" onClick={() => setMobile(true)}>
              <Eye size={15} /> Preview
            </button>
          </div>
          {tab === 'content' ? (
            <div className="editor-content">
              <div className="section-heading">
                <span className="section-number">
                  {active === 'coach' ? (
                    <Bot size={20} />
                  ) : active === 'assistant' ? (
                    <Volume2 size={20} />
                  ) : (
                    `0${sections.findIndex((s) => s[0] === active) + 1}`
                  )}
                </span>
                <div>
                  <h2>
                    {active === 'coach'
                      ? 'CV-coach'
                      : active === 'assistant'
                        ? 'Voice assistant'
                        : sections.find((s) => s[0] === active)[1]}
                  </h2>
                  <p>
                    {active === 'coach'
                      ? 'Answer a few questions and your CV updates as you go.'
                      : active === 'assistant'
                        ? 'Ask for help using Folio and hear the answer aloud.'
                        : {
                            personal: 'Start with the essentials. Make it easy to reach you.',
                            profile: 'A short introduction that sounds like you.',
                            experience: 'Show what you did — and the difference you made.',
                            education: 'Your learning journey, from the ground up.',
                            skills: 'The things you bring to the table.',
                            languages: 'Make your language skills part of your story.',
                            projects: 'Give your personal work a place to shine.',
                          }[active]}
                  </p>
                </div>
              </div>
              <CVCoach data={data} setData={setData} open={active === 'coach'} />
              <VoiceAssistant
                data={data}
                activePage={
                  active === 'assistant'
                    ? 'Voice assistant'
                    : active === 'coach'
                      ? 'CV-coach'
                      : sections.find((section) => section[0] === active)[1]
                }
                open={active === 'assistant'}
              />
              {active === 'personal' && (
                <>
                  <div className="photo-editor">
                    <div className="photo-avatar">
                      {data.photo ? (
                        <img src={data.photo} alt="Your profile" />
                      ) : (
                        <UserRound size={28} />
                      )}
                    </div>
                    <div>
                      <b>
                        Profile photo <span>(optional)</span>
                      </b>
                      <p>JPG, PNG or WebP · up to 10 MB · centred square crop</p>
                      <div className="photo-actions">
                        <input
                          hidden
                          ref={photoInput}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          aria-label="Profile photo file"
                          onChange={uploadPhoto}
                        />
                        <button
                          className="secondary"
                          disabled={photoBusy}
                          onClick={() => photoInput.current.click()}
                        >
                          {photoBusy ? 'Processing…' : data.photo ? 'Change photo' : 'Upload photo'}
                        </button>
                        {data.photo && (
                          <button
                            className="icon-button"
                            onClick={() => update('photo', '')}
                            aria-label="Remove profile photo"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="form-grid">
                    <Field
                      label="Full name"
                      value={data.name}
                      onChange={(v) => update('name', v)}
                      wide
                      placeholder="e.g. Alex de Vries"
                    />
                    <Field
                      label="Professional title"
                      value={data.title}
                      onChange={(v) => update('title', v)}
                      wide
                      placeholder="e.g. Product Designer"
                    />
                    <Field
                      label="Email address"
                      type="email"
                      value={data.email}
                      onChange={(v) => update('email', v)}
                      placeholder="name@example.com"
                    />
                    <Field
                      label="Phone number"
                      type="tel"
                      value={data.phone}
                      onChange={(v) => update('phone', v)}
                      placeholder="+31 6 1234 5678"
                    />
                    <Field
                      label="City & country"
                      value={data.city}
                      onChange={(v) => update('city', v)}
                      wide
                      placeholder="Amsterdam, Netherlands"
                    />
                    <Field
                      label="Website or portfolio (optional)"
                      value={data.website}
                      onChange={(v) => update('website', v)}
                      wide
                      placeholder="yourportfolio.com"
                    />
                    <Field
                      label="LinkedIn (optional)"
                      value={data.linkedin}
                      onChange={(v) => update('linkedin', v)}
                      wide
                      placeholder="linkedin.com/in/yourname"
                    />
                  </div>
                  <div className="tip">
                    <span>✧</span>
                    <p>
                      <b>A small tip for a strong start</b>Your city is enough. Keep your full
                      address, BSN, and other sensitive details off your CV.
                    </p>
                  </div>
                </>
              )}
              {active === 'profile' && (
                <label className="field">
                  <span>Professional summary</span>
                  <textarea
                    rows={8}
                    value={data.summary}
                    onChange={(e) => update('summary', e.target.value)}
                    placeholder="Introduce your experience, strengths, and what you're looking for."
                  />
                  <small>Keep it focused: 3–4 sentences is a great start.</small>
                </label>
              )}
              {['experience', 'education', 'projects'].includes(active) && (
                <>
                  {data[active].map((item, index) => (
                    <div className="entry-editor" key={item.id}>
                      <div className="entry-title">
                        <b>
                          {item.title ||
                            `New ${active === 'experience' ? 'position' : active === 'education' ? 'education' : 'project'}`}
                        </b>
                        <button
                          className="icon-button danger"
                          aria-label={`Delete ${item.title || 'entry'}`}
                          onClick={() => remove(active, item.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="form-grid">
                        <Field
                          wide
                          label={
                            active === 'experience'
                              ? 'Job title'
                              : active === 'education'
                                ? 'Degree or qualification'
                                : 'Project name'
                          }
                          value={item.title}
                          onChange={(v) => changeItem(active, item.id, 'title', v)}
                        />
                        <Field
                          wide
                          label={
                            active === 'experience'
                              ? 'Employer'
                              : active === 'education'
                                ? 'School or university'
                                : 'Organisation or website'
                          }
                          value={item.company}
                          onChange={(v) => changeItem(active, item.id, 'company', v)}
                        />
                        <Field
                          wide
                          label="Location"
                          value={item.city}
                          onChange={(v) => changeItem(active, item.id, 'city', v)}
                        />
                        <Field
                          label="Start date"
                          type="month"
                          value={item.start}
                          onChange={(v) => changeItem(active, item.id, 'start', v)}
                        />
                        {!item.current && (
                          <Field
                            label="End date"
                            type="month"
                            value={item.end}
                            onChange={(v) => changeItem(active, item.id, 'end', v)}
                          />
                        )}
                        <label className="checkbox wide">
                          <input
                            type="checkbox"
                            checked={item.current || false}
                            onChange={(e) =>
                              changeItem(active, item.id, 'current', e.target.checked)
                            }
                          />{' '}
                          {active === 'experience' ? 'I currently work here' : 'Ongoing'}
                        </label>
                        <label className="field wide">
                          <span>Description & achievements</span>
                          <textarea
                            rows={5}
                            value={item.description}
                            onChange={(e) =>
                              changeItem(active, item.id, 'description', e.target.value)
                            }
                            placeholder="Add one achievement per line."
                          />
                          <small>Each new line becomes a bullet point.</small>
                        </label>
                      </div>
                    </div>
                  ))}
                  <button className="add-button" onClick={() => add(active)}>
                    <Plus size={16} />
                    Add{' '}
                    {active === 'experience'
                      ? 'work experience'
                      : active === 'education'
                        ? 'education'
                        : 'project'}
                  </button>
                </>
              )}
              {active === 'skills' && (
                <>
                  <label className="field">
                    <span>Your skills</span>
                    <textarea
                      rows={5}
                      value={data.skills}
                      onChange={(e) => update('skills', e.target.value)}
                      placeholder="Project management, Excel, Communication"
                    />
                    <small>Separate each skill with a comma.</small>
                  </label>
                  <div className="skill-chips">
                    {data.skills
                      .split(',')
                      .filter((s) => s.trim())
                      .map((s, i) => (
                        <span key={i}>{s.trim()}</span>
                      ))}
                  </div>
                </>
              )}
              {active === 'languages' && (
                <>
                  {data.languages.map((item) => (
                    <div className="language-row" key={item.id}>
                      <Field
                        label="Language"
                        value={item.name}
                        onChange={(v) => changeItem('languages', item.id, 'name', v)}
                      />
                      <label className="field">
                        <span>Proficiency</span>
                        <select
                          value={item.level}
                          onChange={(e) =>
                            changeItem('languages', item.id, 'level', e.target.value)
                          }
                        >
                          {['Native', 'Fluent', 'Advanced', 'Intermediate', 'Basic'].map((l) => (
                            <option key={l}>{l}</option>
                          ))}
                        </select>
                      </label>
                      <button
                        className="icon-button danger"
                        aria-label={`Delete ${item.name || 'language'}`}
                        onClick={() => remove('languages', item.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  <button className="add-button" onClick={() => add('languages')}>
                    <Plus size={16} />
                    Add language
                  </button>
                </>
              )}
              {active !== 'coach' && active !== 'assistant' && (
                <div className="editor-footer">
                  <span>
                    <ShieldCheck size={14} /> Your details stay in this browser
                  </span>
                  <button
                    className="primary"
                    onClick={() => {
                      const i = sections.findIndex((s) => s[0] === active);
                      if (i < 6) setActive(sections[i + 1][0]);
                      else setTab('design');
                    }}
                  >
                    Continue <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="editor-content">
              <div className="section-heading">
                <span className="section-number">
                  <Palette size={20} />
                </span>
                <div>
                  <h2>A style that feels like you</h2>
                  <p>A few thoughtful details make all the difference.</p>
                </div>
              </div>
              <label className="field">
                <span>CV language</span>
                <select value={data.language} onChange={(e) => update('language', e.target.value)}>
                  <option value="en">English</option>
                  <option value="nl">Nederlands</option>
                </select>
                <small>
                  Changes section headings and dates. Write your own content in your chosen
                  language.
                </small>
              </label>
              <h3 className="design-label">Choose your template</h3>
              <div className="template-options">
                {['modern', 'classic'].map((t) => (
                  <button
                    key={t}
                    className={'template-option ' + (data.template === t ? 'chosen' : '')}
                    onClick={() => update('template', t)}
                  >
                    <div className={'mini-page ' + t}>
                      <b>Alex de Vries</b>
                      <i />
                      <i />
                      <strong>EXPERIENCE</strong>
                      <i />
                      <i />
                      <i />
                      <strong>EDUCATION</strong>
                      <i />
                      <i />
                    </div>
                    <span>
                      {t === 'modern' ? 'The Amsterdam' : 'The Classic'}
                      {data.template === t && <Check size={15} />}
                    </span>
                  </button>
                ))}
              </div>
              <h3 className="design-label">Accent colour</h3>
              <div className="swatches">
                {['#345648', '#253e60', '#6c4656', '#625441', '#282c31'].map((c, i) => (
                  <button
                    key={c}
                    aria-label={['Forest green', 'Navy blue', 'Berry', 'Warm taupe', 'Charcoal'][i]}
                    aria-pressed={data.color === c}
                    style={{ background: c }}
                    onClick={() => update('color', c)}
                  >
                    {data.color === c && <Check size={18} />}
                  </button>
                ))}
              </div>
              <button className="reset-button" onClick={() => setReset(true)}>
                <RotateCcw size={15} /> Start with a blank CV
              </button>
            </div>
          )}
        </main>
        <section className={'preview-pane ' + (mobile ? 'mobile-visible' : '')}>
          <div className="preview-toolbar">
            <span>
              <span className="live-dot" /> LIVE PREVIEW
            </span>
            <div>
              <span className="a4-tag">A4</span>
              <button
                className="mobile-back icon-button"
                aria-label="Back to editor"
                onClick={() => setMobile(false)}
              >
                <X size={18} />
              </button>
            </div>
          </div>
          <div className="paper-wrap">
            <article className={'cv-paper ' + data.template} style={{ '--cv-accent': data.color }}>
              <div className={'cv-header ' + (data.photo ? 'with-photo' : '')}>
                {data.photo && <img className="cv-photo" src={data.photo} alt="Profile portrait" />}
                <h1>{data.name || 'Your name'}</h1>
                <h2>{data.title || 'Your professional title'}</h2>
                <div className="cv-contact">
                  {[data.email, data.phone, data.city, data.website, data.linkedin]
                    .filter(Boolean)
                    .map((v) => (
                      <span key={v}>{v}</span>
                    ))}
                </div>
              </div>
              {blocks(data).map((b) => (
                <section className="cv-section" key={b.title}>
                  <h3>{b.title}</h3>
                  {b.type === 'paragraph' ? (
                    <p>{b.text}</p>
                  ) : (
                    b.items.map((item) => (
                      <div className="cv-entry" key={item.id}>
                        <div className="cv-entry-heading">
                          <h4>{item.title || 'Untitled'}</h4>
                          <span>{period(item, data)}</span>
                        </div>
                        <div className="cv-company">
                          {[item.company, item.city].filter(Boolean).join(' · ')}
                        </div>
                        {item.description && (
                          <ul>
                            {item.description
                              .split('\n')
                              .filter(Boolean)
                              .map((line, i) => (
                                <li key={i}>{line}</li>
                              ))}
                          </ul>
                        )}
                      </div>
                    ))
                  )}
                </section>
              ))}
              <div className="cv-page-bottom">
                {data.name} <span>Curriculum vitae</span>
              </div>
            </article>
          </div>
          <div className="preview-caption">
            <ShieldCheck size={14} />
            <span>A4 format · Text-based PDF · Ready for your next step</span>
          </div>
          <p className="pagination-note">
            Longer CVs automatically flow onto more pages in your PDF.
          </p>
          <div className="preview-bottom">
            <span>Good things start with a great first impression.</span>
            <Leaf size={19} />
          </div>
        </section>
      </div>
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice('')}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {pendingImport && (
        <div className="modal-backdrop">
          <div
            className="modal import-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Review CV import"
          >
            <button
              className="modal-close icon-button"
              aria-label="Cancel import"
              onClick={() => setPendingImport(null)}
            >
              <X size={20} />
            </button>
            <FileText size={28} />
            <h2>Continue where you left off.</h2>
            <p className="import-filename">{pendingImport.filename}</p>
            <p>
              {pendingImport.exact
                ? 'Your editable CV, including its photo and design, is ready to restore.'
                : 'We extracted the text from this PDF. Review all fields after importing: jobs may be grouped together and dates, contact details, and photos may need to be added manually.'}
            </p>
            <div className="import-summary">
              <b>{pendingImport.data.name || 'Imported CV'}</b>
              <span>{pendingImport.data.title}</span>
            </div>
            {pendingImport.text && (
              <details>
                <summary>View extracted text</summary>
                <pre>{pendingImport.text}</pre>
              </details>
            )}
            <p>
              Importing replaces the current draft. Save an editable copy first if you want to keep
              it.
            </p>
            <div className="import-actions">
              <button className="secondary" onClick={downloadBackup}>
                Save current CV
              </button>
              <button
                className="primary"
                onClick={() => {
                  setData(pendingImport.data);
                  setPendingImport(null);
                  setActive('personal');
                  setTab('content');
                  setMobile(false);
                  setNotice('CV imported. Review your details and keep editing.');
                }}
              >
                Import & continue <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
      {(reset || help) && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setReset(false);
            setHelp(false);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={reset ? 'Start a new CV' : 'CV guidance'}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-button"
              aria-label="Close dialog"
              onClick={() => {
                setReset(false);
                setHelp(false);
              }}
            >
              <X size={20} />
            </button>
            <Leaf size={28} />
            <h2>{reset ? 'A fresh start?' : 'Make your next move count.'}</h2>
            {reset ? (
              <>
                <p>
                  This replaces the CV saved in this browser. Download your current CV first if you
                  want to keep it.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    setData({ ...emptyCV });
                    setReset(false);
                    setTab('content');
                    setActive('personal');
                  }}
                >
                  Start a blank CV <ArrowRight size={16} />
                </button>
              </>
            ) : (
              <>
                <p>
                  Your CV starts blank. Use the CV-coach to find missing details, or fill in the
                  sections yourself.
                </p>
                <ul>
                  <li>Put your most recent experience first.</li>
                  <li>Focus on achievements and concrete results.</li>
                  <li>Use Dutch or English to match the vacancy.</li>
                  <li>Keep details relevant to the role you want.</li>
                </ul>
                <p>Your work saves on this device. Download your PDF when you’re ready to apply.</p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById('root')).render(<App />);
