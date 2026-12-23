import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.akogi.app',
  appName: 'Akogi: Guitar Tuner & Chords',
  webDir: 'dist',
  // Iconos claros: las barras del sistema van sobre el fondo oscuro de Akogi (styles.xml).
  plugins: {
    SystemBars: { style: 'DARK' },
    // Solo Google: los demás proveedores no se incluyen en la aplicación.
    SocialLogin: { providers: { google: true, facebook: false, apple: false, twitter: false } },
  },
};

export default config;
