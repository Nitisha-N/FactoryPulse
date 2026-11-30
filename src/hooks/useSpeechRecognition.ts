import { useCallback, useEffect, useRef, useState } from 'react';
import { SpeechLanguageCode } from '../types/incident';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export interface UseSpeechRecognitionOptions {
  language: SpeechLanguageCode;
  continuous?: boolean;
  onFinalTranscript?: (text: string) => void;
}

export function useSpeechRecognition({
  language,
  continuous = true,
  onFinalTranscript,
}: UseSpeechRecognitionOptions) {
  const ctor = getSpeechRecognitionCtor();
  const isSupported = Boolean(ctor);

  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    setIsListening(false);
  }, []);

  const abort = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const start = useCallback(
    (overrideLang?: SpeechLanguageCode) => {
      const RecognitionCtor = getSpeechRecognitionCtor();
      if (!RecognitionCtor) {
        setError(
          'Browser speech recognition is unavailable in this browser. Use the text fallback or sample voice triggers below.'
        );
        return false;
      }

      abort();
      setError(null);
      setInterimTranscript('');
      setFinalTranscript('');

      const effectiveLang = overrideLang ?? language;
      const recognition = new RecognitionCtor();
      recognition.lang = effectiveLang;
      recognition.continuous = continuous;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let accumulatedFinal = '';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            accumulatedFinal = `${accumulatedFinal} ${text}`.trim();
          } else {
            interim += text;
          }
        }
        setFinalTranscript(accumulatedFinal);
        setInterimTranscript(interim.trim());

        if (accumulatedFinal && !continuous && onFinalRef.current) {
          onFinalRef.current(accumulatedFinal);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'language-not-supported') {
          setError(
            `Browser speech recognition does not support "${effectiveLang}" on this device. Please type your report in the text fallback below or switch language.`
          );
        } else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError('Microphone permission denied. Enable mic access or use the text input fallback below.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Speak closer to the mic or use the text input fallback below.');
        } else if (event.error === 'audio-capture') {
          setError('No microphone device found. Use the text input fallback below.');
        } else if (event.error === 'network') {
          setError(
            `Speech recognition service unreachable for "${effectiveLang}". Use the text input fallback below.`
          );
        } else if (event.error !== 'aborted') {
          setError(`Speech capture error (${event.error}) for "${effectiveLang}". Text fallback remains ready.`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
        if (accumulatedFinal && continuous && onFinalRef.current) {
          onFinalRef.current(accumulatedFinal);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
        return true;
      } catch (err) {
        setError(
          err instanceof Error
            ? `Unable to start microphone: ${err.message}`
            : 'Unable to start microphone.'
        );
        setIsListening(false);
        return false;
      }
    },
    [abort, continuous, language]
  );

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    interimTranscript,
    finalTranscript,
    error,
    setError,
    start,
    stop,
    abort,
  };
}
