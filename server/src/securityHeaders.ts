// Cabeceras de seguridad de todas las respuestas (Lighthouse, "Trust and safety"). La política
// permite justo lo que la app usa: MediaPipe compila wasm (`wasm-unsafe-eval`) y corre en
// workers, el video y el audio son blobs locales y nada se carga de otro origen. Los mismos
// valores están en `vercel.json`, que además agrega HSTS porque solo Vercel sirve HTTPS.

import type { NextFunction, Request, Response } from 'express';

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  // Algunas librerías de la interfaz inyectan estilos en línea.
  "style-src 'self' 'unsafe-inline'",
  "frame-ancestors 'none'",
].join('; ');

export const SECURITY_HEADERS = {
  'Content-Security-Policy': CSP,
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // La cámara y el micrófono son del propio origen; el resto de permisos sigue cerrado.
  'Permissions-Policy': 'camera=(self), microphone=(self)',
} as const;

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.set(SECURITY_HEADERS);
  next();
}
