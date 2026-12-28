export {};

declare global {
  interface Window {
    SoundtrackAndroidNative?: {
      getDeviceName?: () => string;
      syncPlaybackState?: (stateJson: string) => void;
      stopPlaybackService?: () => void;
    };
  }
}
