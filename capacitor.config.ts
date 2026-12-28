import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.soundtrack.mobile",
  appName: "Soundtrack",
  webDir: "mobile-shell",
  backgroundColor: "#0A0A0C",
  server: {
    androidScheme: "https",
    allowNavigation: [
      "soundtrack-api-cqvk.onrender.com",
      "*.onrender.com",
      "*.supabase.co",
      "*.youtube.com",
      "*.youtube-nocookie.com",
      "*.googlevideo.com",
      "*.ytimg.com",
    ],
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
