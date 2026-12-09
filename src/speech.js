export function speakText(text, language = 'nl') {
  if (!('speechSynthesis' in window)) {
    throw new Error('Text-to-speech is not supported by this browser.');
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);

  speech.lang = language === 'nl' ? 'nl-NL' : 'en-GB';
  speech.rate = 1;
  speech.pitch = 1;
  speech.volume = 1;

  window.speechSynthesis.speak(speech);
}

export function stopSpeaking() {
  if (!('speechSynthesis' in window)) {
    throw new Error('Text-to-speech is not supported by this browser.');
  }
  window.speechSynthesis.cancel();
}
