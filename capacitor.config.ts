import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bgpro.accounting',
  appName: 'BGpro Accounting',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
