export {};

declare global {
  interface Window {
    SoundtrackAndroidNative?: {
      getDeviceName?: () => string;
      hasNativeAudio?: () => boolean;
      setCanGoBack?: (canGoBack: boolean) => void;
      nativeLoadTrack?: (
        youtubeId: string,
        title: string,
        artist: string,
        coverUrl: string,
        startSeconds: number,
        autoplay: boolean,
        volume: number,
        isMuted: boolean
      ) => void;
      nativePlay?: () => void;
      nativePause?: (fadeOut: boolean) => void;
      nativeSeekTo?: (seconds: number) => void;
      nativeSetVolume?: (volume: number, isMuted: boolean) => void;
      nativeStopAudio?: () => void;
      syncPlaybackState?: (stateJson: string) => void;
      stopPlaybackService?: () => void;
    };
  }
}
