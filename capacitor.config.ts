/**
 * Capacitor Native Wrapper Configuration for Google Play Store (Android AAB)
 * and Apple App Store (iOS IPA) distribution of HousingPilot.
 *
 * See MOBILE_APP_STORE_GUIDE.md for complete Play Store & App Store build commands.
 */
export interface HousingPilotMobileConfig {
  appId: string;
  appName: string;
  webDir: string;
  server: {
    androidScheme: 'https';
    iosScheme: 'https';
    cleartext: boolean;
  };
  plugins: {
    PushNotifications: {
      presentationOptions: Array<'badge' | 'sound' | 'alert'>;
    };
    SplashScreen: {
      launchShowDuration: number;
      backgroundColor: string;
      androidScaleType: string;
      showSpinner: boolean;
    };
    StatusBar: {
      style: 'DARK' | 'LIGHT';
      backgroundColor: string;
    };
  };
}

const config: HousingPilotMobileConfig = {
  appId: 'com.housingpilot.app',
  appName: 'HousingPilot',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
    cleartext: false,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    SplashScreen: {
      launchShowDuration: 1800,
      backgroundColor: '#0A192F',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0A192F',
    },
  },
};

export default config;
