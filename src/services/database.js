/**
 * ========================================================
 * DATABASE - Punto único de acceso a datos
 * ========================================================
 * 
 * Este archivo es el ÚNICO punto de importación para
 * acceso a datos en toda la aplicación.
 * 
 * 🔄 MIGRACIÓN A SUPABASE:
 * Cambiar SOLO la línea de import abajo:
 * 
 *   ANTES:  import adapter from './adapters/sqliteAdapter';
 *   DESPUÉS: import adapter from './adapters/supabaseAdapter';
 * 
 * ¡Eso es todo! El resto de la app no necesita cambios.
 * ========================================================
 */

// ⬇️ CAMBIAR ESTA LÍNEA PARA MIGRAR A SUPABASE ⬇️
import adapter from './adapters/sqliteAdapter';
// ⬆️ CAMBIAR ESTA LÍNEA PARA MIGRAR A SUPABASE ⬆️

const db = adapter;

export default db;
