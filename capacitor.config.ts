import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.akogi.app',
  appName: 'Akogi: Guitar Tuner & Chords',
  webDir: 'dist',
  backgroundColor: '#171310', // sin destello blanco mientras carga
  // Iconos claros: las barras del sistema van sobre el fondo oscuro de Akogi (styles.xml).
  plugins: {
    SystemBars: { style: 'DARK' },
    // La quita src/lib/carga.ts al mostrar la interfaz; los 3 s son el tope por si algo falla. El fundido lo pone Android.
    SplashScreen: { backgroundColor: '#171310', launchShowDuration: 3000, launchFadeOutDuration: 0, showSpinner: false },
    // Solo Google: los demás proveedores no se incluyen en la aplicación.
    SocialLogin: { providers: { google: true, facebook: false, apple: false, twitter: false } },
  },
};

export default config;
