/** Ventana de cuentas de Google de Android, sin pasar por el navegador. */
import { SocialLogin } from '@capgo/capacitor-social-login'
import { googleNativo } from './supabase'

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

/** Credencial para Supabase, o «cancelado» si se cierra la ventana. */
export async function pedirCuentaGoogle(): Promise<{ token: string; nonce: string } | 'cancelado'> {
  // Google recibe el resumen y Supabase el original: así nadie puede reutilizar la credencial.
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)))
  const resumen = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))))
  await SocialLogin.initialize({
    google: { webClientId: googleNativo, skipAuthOnlyAuthorizationAfterSignIn: true }, // solo hace falta la identidad
  })
  try {
    const { result } = await SocialLogin.login({ provider: 'google', options: { nonce: resumen } })
    if (!('idToken' in result) || !result.idToken) throw new Error('Google no devolvió la credencial')
    return { token: result.idToken, nonce }
  } catch (e) {
    if ((e as { code?: string }).code === 'USER_CANCELLED') return 'cancelado'
    throw e
  }
}
