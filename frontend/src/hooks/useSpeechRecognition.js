import { useCallback, useRef, useState } from "react";

const SpeechRecognitionCtor =
  typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

/**
 * Wraps the browser's native SpeechRecognition API (Chrome/Edge) so the interview
 * page can show a live, real-time transcript while the person is speaking — the
 * thing that makes this feel like an actual interview rather than a recording tool.
 * Falls back gracefully: isSupported=false lets the UI offer a typed-answer alternative.
 */
export function useSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interimText, setInterimText] = useState("");
  const recognitionRef = useRef(null);
  const finalTextRef = useRef("");

  const isSupported = !!SpeechRecognitionCtor;

  const start = useCallback(() => {
    if (!isSupported) return;

    finalTextRef.current = "";
    setFinalText("");
    setInterimText("");

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTextRef.current += text + " ";
        } else {
          interim += text;
        }
      }
      setFinalText(finalTextRef.current);
      setInterimText(interim);
    };

    recognition.onerror = () => {
      // Common cause: brief silence timeout on some browsers — just let onend fire.
    };

    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }, [isSupported]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  return {
    isSupported,
    isListening,
    finalText,
    interimText,
    start,
    stop,
  };
}

/** Reads text aloud via the browser's built-in speech synthesis — makes the AI
 * interviewer actually "ask" each question instead of just displaying it. */
export function speak(text, { onEnd } = {}) {
  if (!("speechSynthesis" in window) || !text) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.98;
  utterance.pitch = 1;
  if (onEnd) utterance.onend = onEnd;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}
