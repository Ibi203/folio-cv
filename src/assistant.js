import { askWebsite } from './ollama';
import { speakText } from './speech';

export async function askAssistant(
  question,
  cvData,
  activePage,
  language = 'nl'
) {
  const answer = await askWebsite(
    question,
    cvData,
    activePage
  );

  speakText(answer, language);

  return answer;
}