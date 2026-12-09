export function speakText(text, language = 'nl') {
    if (!('speechSynthesis' in window)) {
      throw new Error('Speech is not supported.');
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
    window.speechSynthesis.cancel();
  }