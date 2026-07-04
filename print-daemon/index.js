require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const os = require('os');

// Configuración de Supabase
const SUPABASE_URL = process.env.SUPABASE_URL || 'URL_AQUI';
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || 'KEY_AQUI';

if (SUPABASE_URL === 'URL_AQUI' || SUPABASE_KEY === 'KEY_AQUI') {
  console.error("❌ ERROR: Faltan las variables de entorno SUPABASE_URL y SUPABASE_ANON_KEY en el archivo .env");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Nombre de la impresora por defecto (se puede cambiar en .env)
const PRINTER_NAME = process.env.PRINTER_NAME || 'POS_Printer';

console.log('========================================');
console.log('🍣 MarketTec Print Daemon 🍣');
console.log('========================================');
console.log(`OS detectado: ${os.platform()}`);
console.log(`Impresora destino: ${PRINTER_NAME}`);
console.log('Iniciando conexión con la nube...\n');

// Escuchar cambios en la tabla print_jobs
const channel = supabase
  .channel('public:print_jobs')
  .on(
    'postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'print_jobs' },
    (payload) => {
      console.log('📥 ¡Nuevo trabajo de impresión recibido en la nube!');
      handlePrintJob(payload.new);
    }
  )
  .subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      console.log('✅ Conectado y escuchando tickets en tiempo real...');
    } else if (status === 'CHANNEL_ERROR') {
      console.error('❌ Error de conexión al canal de Supabase. Verifique RLS e internet.');
    }
  });

async function handlePrintJob(job) {
  if (job.status !== 'pending') return;

  try {
    const ticketBuffer = Buffer.from(job.payload_base64, 'base64');
    const tempFile = path.join(os.tmpdir(), `ticket_${job.id}.bin`);
    
    // 1. Guardar los bytes crudos en un archivo temporal
    fs.writeFileSync(tempFile, ticketBuffer);
    
    // 2. Enviar el archivo a la impresora del sistema local
    await printFile(tempFile);

    // 3. Marcar como completado en la base de datos
    await supabase
      .from('print_jobs')
      .update({ status: 'printed' })
      .eq('id', job.id);

    console.log(`✅ Ticket ${job.id} impreso exitosamente.\n`);
  } catch (error) {
    console.error(`❌ Error imprimiendo ticket ${job.id}:`, error);
    await supabase
      .from('print_jobs')
      .update({ status: 'error', error_message: error.message })
      .eq('id', job.id);
  }
}

function printFile(filePath) {
  return new Promise((resolve, reject) => {
    const platform = os.platform();
    let command = '';

    if (platform === 'win32') {
      // Usar Powershell para Windows
      // Podría necesitar ajustes según si la impresora es de red compartida o local
      command = `Powershell -Command "Get-Content -Path '${filePath}' -Encoding Byte | Out-Printer -Name '${PRINTER_NAME}'"`;
    } else if (platform === 'linux' || platform === 'darwin') {
      // Usar lp/lpr en Linux y Mac (Modo RAW para ESC/POS)
      command = `lpr -P "${PRINTER_NAME}" -o raw "${filePath}"`;
    } else {
      return reject(new Error('Sistema operativo no soportado'));
    }

    console.log(`🖨️ Ejecutando orden al SO: ${command}`);
    exec(command, (error, stdout, stderr) => {
      if (error) {
        return reject(new Error(stderr || error.message));
      }
      resolve();
    });
  });
}
