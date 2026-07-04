const { app, BrowserWindow, ipcMain, Tray, Menu } = require('electron');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const os = require('os');
const { exec } = require('child_process');

// Simple file-based store
let storeData = {};
let storePath = '';

const store = {
  init: () => {
    storePath = path.join(app.getPath('userData'), 'config.json');
    if (fs.existsSync(storePath)) {
      try {
        storeData = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      } catch(e) { storeData = {}; }
    }
  },
  get: (key) => storeData[key],
  set: (key, value) => {
    storeData[key] = value;
    fs.writeFileSync(storePath, JSON.stringify(storeData));
  },
  delete: (key) => {
    delete storeData[key];
    fs.writeFileSync(storePath, JSON.stringify(storeData));
  }
};

let mainWindow;
let supabase;
let realtimeChannel;
let tray = null;
let isQuitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    title: 'Market-Tec AutoPrinter',
    icon: path.join(__dirname, 'assets/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadFile('index.html');
  mainWindow.setMenuBarVisibility(false);

  mainWindow.on('close', function (event) {
    const runInBackground = store.get('runInBackground');
    if (runInBackground === true && !isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      return false;
    }
  });
}

function createTray() {
  if (tray) return;
  tray = new Tray(path.join(__dirname, 'assets/icon.png'));
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Mostrar AutoPrinter', click: () => { mainWindow.show(); } },
    { type: 'separator' },
    { label: 'Salir completamente', click: () => { 
        isQuitting = true; 
        app.quit(); 
      } 
    }
  ]);
  tray.setToolTip('Market-Tec AutoPrinter');
  tray.setContextMenu(contextMenu);
  
  tray.on('click', () => {
    if (mainWindow) {
      mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    }
  });
}

app.whenReady().then(() => {
  store.init();
  createWindow();
  
  // Tray is always created to ensure the user can find the app
  createTray();

  // Initialize auto-login setting if it exists
  const openAtLogin = store.get('openAtLogin');
  if (openAtLogin !== undefined) {
    app.setLoginItemSettings({
      openAtLogin: openAtLogin,
      path: app.getPath('exe'),
      args: ['--processStart', `"${app.name}"`, '--process-start-args', `"--hidden"`]
    });
  } else {
    // Default to true for backwards compatibility
    app.setLoginItemSettings({
      openAtLogin: true,
      path: app.getPath('exe'),
      args: ['--processStart', `"${app.name}"`, '--process-start-args', `"--hidden"`]
    });
    store.set('openAtLogin', true);
  }

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handlers

// Guardar configuración
ipcMain.handle('save-setting', (event, key, value) => {
  store.set(key, value);
  
  if (key === 'openAtLogin') {
    app.setLoginItemSettings({
      openAtLogin: value,
      path: app.getPath('exe'),
      args: ['--processStart', `"${app.name}"`, '--process-start-args', `"--hidden"`]
    });
  }
  
  return { success: true };
});

// Hardcoded Supabase Credentials (Public Anon Key)
const SUPABASE_URL = 'https://phprleswlgbjdokumnhk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_FZ5rHm4jkMasd92MxKjwBA_asKqT8I9';

supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Mantener la sesión sincronizada con el store cuando Supabase la refresca automáticamente
// FLAG ANTI-KICK: Para evitar cierres de sesión espontáneos por problemas de tokens.
let intentionalLogout = false;

supabase.auth.onAuthStateChange((event, session) => {
  if (session) {
    store.set('SESSION', session);
  } else if (event === 'SIGNED_OUT') {
    if (intentionalLogout) {
      store.delete('SESSION');
      intentionalLogout = false;
    } else {
      console.log('⚠️ Supabase emitió SIGNED_OUT, pero fue ignorado (anti-kick).');
    }
  }
});

async function syncPrintersToCloud(storeId, selectedPrinter, printerConfig) {
  if (!supabase) return;
  const deviceHostName = os.hostname();
  try {
    if (mainWindow) {
      const printers = await mainWindow.webContents.getPrintersAsync();
      const printerNames = printers.map(p => p.name);
      await supabase
        .from('settings')
        .upsert({ store_id: storeId, key: 'autoprinter_printers', value: JSON.stringify(printerNames) }, { onConflict: 'store_id,key' });
    }

    if (selectedPrinter) {
      await supabase
        .from('settings')
        .upsert({ store_id: storeId, key: 'autoprinter_name', value: selectedPrinter }, { onConflict: 'store_id,key' });
    }
    
    await supabase
      .from('settings')
      .upsert({ store_id: storeId, key: 'autoprinter_device', value: deviceHostName }, { onConflict: 'store_id,key' });
    
    await supabase
      .from('settings')
      .upsert({ store_id: storeId, key: 'autoprinter_config', value: JSON.stringify(printerConfig || {}) }, { onConflict: 'store_id,key' });

    console.log(`🔄 AutoPrinter sincronizado: ${selectedPrinter} (${deviceHostName})`);
  } catch (e) {
    console.error('Error sincronizando con Supabase:', e.message);
  }
}

// Checar si ya hay sesión y configuración
ipcMain.handle('check-config', async () => {
  const session = store.get('SESSION');
  const selectedPrinter = store.get('SELECTED_PRINTER');
  const printerConfig = store.get('PRINTER_CONFIG') || {};
  let sessionValid = false;
  
  if (session && session.access_token && session.refresh_token && supabase) {
    const { data, error } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token
    });
    if (error) {
      console.error("Error restaurando sesión:", error.message);
      store.delete('SESSION');
      return { 
        session: null, 
        selectedPrinter,
        printerConfig,
        sessionError: 'La sesión expiró. Por favor inicia sesión de nuevo.',
        runInBackground: store.get('runInBackground'),
        openAtLogin: store.get('openAtLogin') !== undefined ? store.get('openAtLogin') : true
      };
    }
    if (data && data.session) {
      store.set('SESSION', data.session);
      sessionValid = true;
    }
  }

  const activeSession = store.get('SESSION');
  if (activeSession && activeSession.user && supabase) {
    const storeId = activeSession.user.id;
    await syncPrintersToCloud(storeId, selectedPrinter, printerConfig);

    if (sessionValid && !realtimeChannel) {
      console.log('🚀 Auto-iniciando escucha de impresión tras restaurar sesión...');
      startListening(storeId);
    }
  }

  return { 
    session: store.get('SESSION'), 
    selectedPrinter,
    printerConfig,
    runInBackground: store.get('runInBackground'),
    openAtLogin: store.get('openAtLogin') !== undefined ? store.get('openAtLogin') : true
  };
});

// Login
ipcMain.handle('login', async (event, email, password) => {
  if (!supabase) return { success: false, error: 'Supabase no inicializado' };
  
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { success: false, error: error.message };
  
  // Guardar sesión
  store.set('SESSION', data.session);
  
  // Sincronizar impresoras inmediatamente al iniciar sesión
  const selectedPrinter = store.get('SELECTED_PRINTER');
  const printerConfig = store.get('PRINTER_CONFIG') || {};
  await syncPrintersToCloud(data.session.user.id, selectedPrinter, printerConfig);
  
  return { success: true, session: data.session };
});

// Logout
ipcMain.handle('logout', async () => {
  intentionalLogout = true;
  if (supabase) await supabase.auth.signOut();
  store.delete('SESSION');
  store.delete('SELECTED_PRINTER');
  stopListening();
  return { success: true };
});

// Obtener impresoras del sistema
ipcMain.handle('get-printers', async () => {
  if (!mainWindow) return [];
  const printers = await mainWindow.webContents.getPrintersAsync();
  return printers;
});

// Guardar impresora seleccionada y configuración de impresoras
ipcMain.handle('save-printer', async (event, printerName, printerConfig) => {
  store.set('SELECTED_PRINTER', printerName);
  if (printerConfig) {
    store.set('PRINTER_CONFIG', printerConfig);
  }
  
  const session = store.get('SESSION');
  if (session && session.user) {
    await syncPrintersToCloud(session.user.id, printerName, printerConfig);
  }

  return { success: true };
});

// Iniciar/Detener escucha de impresión
ipcMain.handle('start-listening', (event, storeId) => {
  if (!supabase) return { success: false, error: 'Sin conexión a Supabase' };
  
  startListening(storeId);
  return { success: true };
});

ipcMain.handle('stop-listening', () => {
  stopListening();
  return { success: true };
});

// Cancelar Impresión (Limpiar Cola)
ipcMain.handle('clear-print-queue', async (event) => {
  const printerName = store.get('SELECTED_PRINTER');
  if (!printerName) return { success: false, error: 'No hay impresora seleccionada' };
  
  return new Promise((resolve) => {
    const platform = os.platform();
    if (platform === 'win32') {
      const command = `Powershell -Command "Get-PrintJob -PrinterName '${printerName}' | Remove-PrintJob"`;
      logToFile(`🧹 Limpiando cola de impresión: ${command}`);
      exec(command, (error, stdout, stderr) => {
        if (error) return resolve({ success: false, error: stderr || error.message });
        resolve({ success: true });
      });
    } else {
      // Unix
      const command = `cancel -a "${printerName}"`;
      logToFile(`🧹 Limpiando cola de impresión: ${command}`);
      exec(command, (error, stdout, stderr) => {
        if (error) return resolve({ success: false, error: stderr || error.message });
        resolve({ success: true });
      });
    }
  });
});

const processingJobs = new Set();

// ---------------------------------------------------------
// Lógica de Impresión
// ---------------------------------------------------------
function startListening(storeId) {
  if (realtimeChannel) stopListening();

  console.log(`📡 Escuchando tickets para el store: ${storeId}`);
  
  const deviceHostName = os.hostname();
  const selectedPrinter = store.get('SELECTED_PRINTER') || 'Impresora';

  realtimeChannel = supabase
    .channel('public:print_jobs', {
      config: {
        presence: {
          key: deviceHostName,
        },
      },
    })
    .on(
      'postgres_changes',
      { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'print_jobs',
        filter: `store_id=eq.${storeId}` 
      },
      (payload) => {
        logToFile('📥 Nuevo trabajo de impresión recibido en Realtime! Payload: ' + JSON.stringify(payload));
        handlePrintJob(payload.new);
      }
    )
    .subscribe(async (status) => {
      logToFile(`Estado de Realtime: ${status}`);
      mainWindow.webContents.send('listening-status', status);

      if (status === 'SUBSCRIBED') {
        const presenceStatus = await realtimeChannel.track({
          device: deviceHostName,
          printer: selectedPrinter,
          storeId: storeId,
          onlineAt: new Date().toISOString(),
        });
        logToFile(`📡 Presence track status: ${presenceStatus}`);
      }
    });

  // FALLBACK DE POLLING: Por si Realtime falla o está bloqueado
  if (global.pollingInterval) clearInterval(global.pollingInterval);
  global.pollingInterval = setInterval(async () => {
    try {
      const { data, error } = await supabase
        .from('print_jobs')
        .select('*')
        .eq('store_id', storeId)
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(5);
      
      if (error) {
        errToFile('Polling error: ' + error.message);
        return;
      }
      
      logToFile(`[POLLING TEST] Intentando con storeId: ${storeId}. Encontrados: ${data ? data.length : 0}`);
      
      if (data && data.length > 0) {
        logToFile(`🔍 Polling encontró ${data.length} trabajos pendientes! Procesando...`);
        for (const job of data) {
          await handlePrintJob(job);
        }
      }
    } catch (e) {
      errToFile('Polling catch error: ' + e.message);
    }
  }, 5000); // Revisar cada 5 segundos
}

function stopListening() {
  if (global.pollingInterval) {
    clearInterval(global.pollingInterval);
    global.pollingInterval = null;
  }
  if (realtimeChannel && supabase) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
    mainWindow.webContents.send('listening-status', 'DISCONNECTED');
  }
}

async function handlePrintJob(job) {
  if (job.status !== 'pending') return;
  if (processingJobs.has(job.id)) return;
  
  processingJobs.add(job.id);

  try {
    // BLOQUEO ATOMICO: Intentar marcar el trabajo como 'processing'
    const { data: updatedJob, error: updateError } = await supabase
      .from('print_jobs')
      .update({ status: 'processing' })
      .eq('id', job.id)
      .eq('status', 'pending')
      .select()
      .maybeSingle();

    if (updateError || !updatedJob) {
      logToFile(`⚠️ Trabajo ${job.id} ignorado (ya fue procesado por otro hilo).`);
      return;
    }

    const printerName = job.printer_name || store.get('SELECTED_PRINTER');
    logToFile(`🖨️ Trabajo ${job.id}: printer_name del job='${job.printer_name}', SELECTED_PRINTER='${store.get('SELECTED_PRINTER')}', usando='${printerName}'`);
    if (!printerName) {
      throw new Error('No hay impresora configurada ni especificada');
    }

    mainWindow.webContents.send('print-job-received', job.id);
    const ticketBuffer = Buffer.from(job.payload_base64, 'base64');
    logToFile(`🖨️ Trabajo ${job.id}: ${ticketBuffer.length} bytes decodificados del payload`);
    const tempFile = path.join(os.tmpdir(), `ticket_${job.id}.bin`);
    
    fs.writeFileSync(tempFile, ticketBuffer);
    await printFile(tempFile, printerName);

    // Marcar completado
    await supabase.from('print_jobs').update({ status: 'printed' }).eq('id', job.id);
    mainWindow.webContents.send('print-job-success', job.id);

  } catch (error) {
    errToFile(`Error imprimiendo trabajo ${job.id}: ${error.message}`);
    await supabase.from('print_jobs').update({ status: 'error', error_message: error.message }).eq('id', job.id);
    mainWindow.webContents.send('print-job-error', { id: job.id, error: error.message });
  } finally {
    processingJobs.delete(job.id);
  }
}

const logFile = path.join(os.tmpdir(), 'autoprinter.log');
function logToFile(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  fs.appendFileSync(logFile, line);
  console.log(msg);
}
function errToFile(msg) {
  const line = `[${new Date().toISOString()}] ERROR: ${msg}\n`;
  fs.appendFileSync(logFile, line);
  console.error(msg);
}

function printFileRaw(filePath, printerName) {
  return new Promise((resolve, reject) => {
    const className = `RawPrint_${Date.now()}`;
    const csharpRawPrint = `
using System;
using System.Runtime.InteropServices;
public class ${className} {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public class DOCINFOA {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }
    [DllImport("winspool.Drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool OpenPrinter([MarshalAs(UnmanagedType.LPStr)] string szPrinter, out IntPtr hPrinter, IntPtr pd);
    [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool ClosePrinter(IntPtr hPrinter);
    [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, Int32 level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);
    [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);
    [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);
    [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);
    [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, Int32 dwCount, out Int32 dwWritten);
    [DllImport("kernel32.dll")]
    public static extern uint GetLastError();
    public static string SendBytesToPrinter(string szPrinterName, string filePath) {
        byte[] pBytes = System.IO.File.ReadAllBytes(filePath);
        IntPtr pUnmanagedBytes = Marshal.AllocCoTaskMem(pBytes.Length);
        Marshal.Copy(pBytes, 0, pUnmanagedBytes, pBytes.Length);
        string errorMsg = "SUCCESS";
        IntPtr hPrinter = IntPtr.Zero;
        DOCINFOA di = new DOCINFOA();
        di.pDocName = "Ticket_" + DateTime.Now.ToString("yyyyMMddHHmmss");
        di.pDataType = "RAW";
        if (OpenPrinter(szPrinterName.Normalize(), out hPrinter, IntPtr.Zero)) {
            if (StartDocPrinter(hPrinter, 1, di)) {
                if (StartPagePrinter(hPrinter)) {
                    int dwWritten = 0;
                    bool ok = WritePrinter(hPrinter, pUnmanagedBytes, pBytes.Length, out dwWritten);
                    if (!ok) errorMsg = "WritePrinter failed, written=" + dwWritten + "/" + pBytes.Length + " err=" + GetLastError();
                    else if (dwWritten != pBytes.Length) errorMsg = "WritePrinter partial, written=" + dwWritten + "/" + pBytes.Length;
                    EndPagePrinter(hPrinter);
                } else { errorMsg = "StartPagePrinter failed, err=" + GetLastError(); }
                EndDocPrinter(hPrinter);
            } else { errorMsg = "StartDocPrinter failed, err=" + GetLastError(); }
            ClosePrinter(hPrinter);
        } else { errorMsg = "OpenPrinter failed for '" + szPrinterName + "', err=" + GetLastError(); }
        Marshal.FreeCoTaskMem(pUnmanagedBytes);
        return errorMsg;
    }
}
    `;
    const psFile = path.join(os.tmpdir(), `print_raw_${Date.now()}.ps1`);
    const psCommand = `
try {
  Add-Type -TypeDefinition @'
${csharpRawPrint}
'@
  $result = [${className}]::SendBytesToPrinter('${printerName.replace(/'/g, "''")}', '${filePath.replace(/\\/g, '\\\\').replace(/'/g, "''")}')
  Write-Output "RAW_RESULT:$result"
  if ($result -ne 'SUCCESS') { exit 1 }
} catch {
  Write-Output "RAW_EXCEPTION:$_"
  exit 1
}
    `;
    fs.writeFileSync(psFile, psCommand);
    exec(`Powershell -NoProfile -ExecutionPolicy Bypass -File "${psFile}"`, { timeout: 15000 }, (error, stdout, stderr) => {
      if (stdout) logToFile(`🖨️ [RAW] stdout: ${stdout.trim()}`);
      if (stderr) logToFile(`🖨️ [RAW] stderr: ${stderr.trim()}`);
      if (error || (stdout && !stdout.includes('RAW_RESULT:SUCCESS'))) {
        const reason = stdout || stderr || (error && error.message) || 'unknown';
        logToFile(`⚠️ [RAW] C# RAW falló: ${reason}`);
        return reject(new Error(reason));
      }
      resolve();
    });
  });
}

function printFileOutPrinter(filePath, printerName) {
  return new Promise((resolve, reject) => {
    // Out-Printer: Probado y funcional en el sistema del usuario (POS-80 el 15/jun)
    const safePath = filePath.replace(/'/g, "''");
    const safeName = printerName.replace(/'/g, "''");
    const cmd = `Powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Content -Path '${safePath}' -Encoding Byte -ReadCount 0 | Set-Content -Path '${safePath}.raw' -Encoding Byte; Out-Printer -Name '${safeName}' -InputObject ([System.IO.File]::ReadAllText('${safePath}.raw'))"`;
    
    // Método simple y directo: enviar el contenido binario vía Out-Printer
    const simpleCmd = `Powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Content -Path '${safePath}' -Encoding Byte | Out-Printer -Name '${safeName}'"`;
    
    exec(simpleCmd, { timeout: 15000 }, (error, stdout, stderr) => {
      if (stdout) logToFile(`🖨️ [OUT-PRINTER] stdout: ${stdout.trim()}`);
      if (stderr) logToFile(`🖨️ [OUT-PRINTER] stderr: ${stderr.trim()}`);
      if (error) {
        logToFile(`⚠️ [OUT-PRINTER] falló: ${stderr || error.message}`);
        return reject(new Error(stderr || error.message));
      }
      resolve();
    });
  });
}

function printFileCopy(filePath, printerName) {
  return new Promise((resolve, reject) => {
    // Último recurso: enviar archivo directamente al puerto de la impresora compartida
    const safePath = filePath.replace(/\//g, '\\');
    // Intentar via PRINT command de Windows
    const cmd = `PRINT /D:"${printerName}" "${safePath}"`;
    exec(cmd, { timeout: 15000 }, (error, stdout, stderr) => {
      if (stdout) logToFile(`🖨️ [PRINT] stdout: ${stdout.trim()}`);
      if (stderr) logToFile(`🖨️ [PRINT] stderr: ${stderr.trim()}`);
      if (error) {
        logToFile(`⚠️ [PRINT] falló: ${stderr || error.message}`);
        return reject(new Error(stderr || error.message));
      }
      resolve();
    });
  });
}

async function printFile(filePath, printerName) {
  const platform = os.platform();
  
  if (platform !== 'win32') {
    // Linux/Mac: usar lpr
    return new Promise((resolve, reject) => {
      exec(`lpr -P "${printerName}" -o raw "${filePath}"`, { timeout: 15000 }, (error, stdout, stderr) => {
        if (error) return reject(new Error(stderr || error.message));
        resolve();
      });
    });
  }

  // Windows: probar 3 métodos en cascada
  logToFile(`🖨️ Imprimiendo en '${printerName}', archivo: ${filePath}`);
  
  // Método 1: C# RAW (el más correcto para ESC/POS)
  try {
    await printFileRaw(filePath, printerName);
    logToFile(`✅ Método RAW (C#) exitoso para '${printerName}'`);
    return;
  } catch (rawErr) {
    logToFile(`⚠️ Método RAW falló, intentando Out-Printer... (${rawErr.message.substring(0, 100)})`);
  }
  
  // Método 2: Out-Printer (probado y funcional el 15/jun con POS-80)
  try {
    await printFileOutPrinter(filePath, printerName);
    logToFile(`✅ Método Out-Printer exitoso para '${printerName}'`);
    return;
  } catch (opErr) {
    logToFile(`⚠️ Out-Printer falló, intentando PRINT... (${opErr.message.substring(0, 100)})`);
  }
  
  // Método 3: Comando PRINT de Windows (último recurso)
  try {
    await printFileCopy(filePath, printerName);
    logToFile(`✅ Método PRINT exitoso para '${printerName}'`);
    return;
  } catch (cpErr) {
    errToFile(`❌ TODOS los métodos de impresión fallaron para '${printerName}'`);
    throw new Error(`Todos los métodos fallaron para '${printerName}'. Último error: ${cpErr.message}`);
  }
}
