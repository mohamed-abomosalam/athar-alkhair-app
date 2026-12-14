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
    CapacitorHttp: {
      enabled: true,
    },
    StatusBar: {
      overlaysWebView: false,
      style: "LIGHT",
      backgroundColor: "#F8F7F4",
    },
    SplashScreen: {
      backgroundColor: "#0B3B2E",
      launchShowDuration: 1500,
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: "ic_stat_icon_config_sample",
      iconColor: "#0B3B2E",
      sound: "adhan.mp3",
    },
  },
};

export default config;
