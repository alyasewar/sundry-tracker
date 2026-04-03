import { useCallback, useRef, useEffect } from 'react';

// Create beep sounds using Web Audio API
export default function useAudio() {
  const audioContextRef = useRef(null);
  const isEnabledRef = useRef(true);

  useEffect(() => {
    // Create audio context on first user interaction
    const initAudio = () => {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
    };

    document.addEventListener('click', initAudio, { once: true });
    return () => document.removeEventListener('click', initAudio);
  }, []);

  const playBeep = useCallback((frequency = 800, duration = 200, type = 'square') => {
    if (!isEnabledRef.current) return;
    
    const ctx = audioContextRef.current;
    if (!ctx) {
      // Fallback: create context if not exists
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    const audioCtx = audioContextRef.current;
    
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    oscillator.frequency.value = frequency;
    oscillator.type = type;
    
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration / 1000);
    
    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + duration / 1000);
  }, []);

  const playSingleBeep = useCallback(() => {
    playBeep(800, 150);
  }, [playBeep]);

  const playDoubleBeep = useCallback(() => {
    playBeep(800, 150);
    setTimeout(() => playBeep(1000, 150), 200);
  }, [playBeep]);

  const playAlertBeep = useCallback(() => {
    playBeep(600, 300);
    setTimeout(() => playBeep(600, 300), 400);
    setTimeout(() => playBeep(800, 400), 800);
  }, [playBeep]);

  const playSuccessSound = useCallback(() => {
    playBeep(523, 100); // C
    setTimeout(() => playBeep(659, 100), 100); // E
    setTimeout(() => playBeep(784, 150), 200); // G
  }, [playBeep]);

  const setEnabled = useCallback((enabled) => {
    isEnabledRef.current = enabled;
  }, []);

  return {
    playBeep,
    playSingleBeep,
    playDoubleBeep,
    playAlertBeep,
    playSuccessSound,
    setEnabled,
  };
}
