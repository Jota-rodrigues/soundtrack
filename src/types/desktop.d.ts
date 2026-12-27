export type DesktopMediaCommand = "play-pause" | "next" | "prev" | "stop";

export interface DesktopPlaybackState {
  title?: string;
  artist?: string;
  isPlaying: boolean;
  hasTrack: boolean;
  coverUrl?: string;
}

export interface SoundtrackDesktopBridge {
  isDesktop: boolean;
  platform: string;
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
  quit: () => void;
  isMaximized: () => Promise<boolean>;
  onMaximizedChange: (callback: (isMaximized: boolean) => void) => () => void;
  syncPlaybackState: (state: DesktopPlaybackState) => void;
  onMediaCommand: (callback: (command: DesktopMediaCommand) => void) => () => void;
}

declare global {
  interface Window {
    soundtrackDesktop?: SoundtrackDesktopBridge;
  }
}
