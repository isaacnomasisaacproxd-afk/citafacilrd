import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "do.citafacilrd.app",
  appName: "CitaFácil RD",
  webDir: "www",
  server: {
    url: "https://citafacilrd.com",
    cleartext: false,
    allowNavigation: ["citafacilrd.com", "www.citafacilrd.com"],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
  },
  ios: {
    contentInset: "automatic",
    preferredContentMode: "mobile",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: "#173f33",
      showSpinner: false,
    },
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#173f33",
    },
  },
};

export default config;
