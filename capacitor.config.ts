import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.atharalkhair.app",
  appName: "أثر الخير",
  webDir: "out",
  server: {
    androidScheme: "https",
    cleartext: false,
  },
  android: {
    backgroundColor: "#0B3B2E",
  },
  plugins: {
    SplashScreen: {
      backgroundColor: "#0B3B2E",
      launchShowDuration: 1500,
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: "ic_stat_icon_config_sample",
      iconColor: "#0F4C3A",
      sound: "adhan.wav",
    },
  },
};

export default config;
