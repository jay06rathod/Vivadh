import { useCallback, useEffect, useState } from "react";
import { voiceManager } from "../utils/voiceManager";

export function useDebateVoice() {
  const [voiceState, setVoiceState] = useState(() => voiceManager.getState());

  useEffect(() => {
    const unsubscribe = voiceManager.subscribe(setVoiceState);
    return () => {
      unsubscribe();
      voiceManager.stopAll();
    };
  }, []);

  const enqueue = useCallback((item) => voiceManager.enqueue(item), []);
  const replay = useCallback((item) => voiceManager.replay(item), []);
  const pause = useCallback(() => voiceManager.pause(), []);
  const resume = useCallback(() => voiceManager.resume(), []);
  const skip = useCallback(() => voiceManager.skip(), []);
  const stopAll = useCallback(() => voiceManager.stopAll(), []);
  const toggleMute = useCallback(() => voiceManager.toggleMute(), []);
  const setAutoPlay = useCallback((v) => voiceManager.setAutoPlay(v), []);
  const setVolume = useCallback((v) => voiceManager.setVolume(v), []);
  const unlockAutoplay = useCallback(() => voiceManager.unlockAutoplay(), []);

  return {
    voiceState,
    enqueue,
    replay,
    pause,
    resume,
    skip,
    stopAll,
    toggleMute,
    setAutoPlay,
    setVolume,
    unlockAutoplay,
  };
}
