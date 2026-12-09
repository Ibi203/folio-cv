import { askWebsite } from './ollama';
import { speakText } from './speech';

export async function askAssistant(question, cvData, activePage, language = 'nl', onSpeechError) {
  const answer = await askWebsite(question, cvData, activePage);

  try {
    speakText(answer, language);
  } catch (error) {
    if (!onSpeechError) throw error;
    onSpeechError(error);
  }

  return answer;
}
