// Web Speech API hook
// =====================
// Provides voice input capability using the browser's
// built-in SpeechRecognition API.
// Returns: { transcript, isListening, startListening, stopListening, supported }

import { useState, useEffect, useRef } from 'react';

export function useSpeech() {
  const [transcript, setTranscript]   = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  // Check browser support
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  const supported = Boolean(SpeechRecognition);

  useEffect(() => {
    if (!supported) return;

    const recognition = new SpeechRecognition();
    recognition.continuous     = false;
    recognition.interimResults = true;
    recognition.lang           = 'en-IN'; // Indian English default

    recognition.onresult = (event) => {
      const result = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join('');
      setTranscript(result);
    };

    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    recognitionRef.current = recognition;

    return () => recognition.abort();
  }, [supported]);

  const startListening = () => {
    if (!supported || isListening) return;
    setTranscript('');
    setIsListening(true);
    recognitionRef.current?.start();
  };

  const stopListening = () => {
    if (!isListening) return;
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  return { transcript, isListening, startListening, stopListening, supported };
}
