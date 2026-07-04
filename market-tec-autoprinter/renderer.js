// DOM Elements
const screenLogin = document.getElementById('login-screen');
const screenMain = document.getElementById('main-screen');

const btnLogin = document.getElementById('btn-login');
const btnLogout = document.getElementById('btn-logout');
const btnRefreshPrinters = document.getElementById('btn-refresh-printers');

const selectPrinter = document.getElementById('printer-select');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const logsContainer = document.getElementById('logs-container');

// State
let currentSession = null;
let currentPrinterConfig = {};

// Initialization
async function init() {
  const config = await window.api.checkConfig();
  
  // Set UI state for toggles
  document.getElementById('chk-run-background').checked = config.runInBackground === true;
  document.getElementById('chk-auto-start').checked = config.openAtLogin === true;

  if (!config.session) {
    showScreen(screenLogin);
    // Mostrar error si la sesión expiró
    if (config.sessionError) {
      document.getElementById('login-error').innerText = config.sessionError;
      document.getElementById('login-error').classList.remove('hidden');
    }
  } else {
    currentSession = config.session;
    currentPrinterConfig = config.printerConfig || {};
    showScreen(screenMain);
    await loadPrinters(config.selectedPrinter);
    startService();
  }

  setupListeners();
}

// UI Helpers
function showScreen(screen) {
  screenLogin.classList.add('hidden');
  screenMain.classList.add('hidden');
  screen.classList.remove('hidden');
}

function addLog(msg, type = 'info') {
  const div = document.createElement('div');
  div.className = `log-item ${type}`;
  div.innerText = `[${new Date().toLocaleTimeString()}] ${msg}`;
  logsContainer.appendChild(div);
  logsContainer.scrollTop = logsContainer.scrollHeight;
}

// Logic
async function loadPrinters(selectedName) {
  const printers = await window.api.getPrinters();
  const listContainer = document.getElementById('printers-list');
  if (!listContainer) return;
  listContainer.innerHTML = '';
  
  if (printers.length === 0) {
    listContainer.innerHTML = '<p style="color:#666; font-size:0.9em;">No se encontraron impresoras instaladas en este equipo.</p>';
    return;
  }

  printers.forEach(p => {
    const config = currentPrinterConfig[p.name] || { enabled: p.name === selectedName, width: 58 };
    
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.justifyContent = 'space-between';
    row.style.background = '#f8f9fa';
    row.style.padding = '10px';
    row.style.borderRadius = '6px';
    row.style.border = '1px solid #eee';

    const left = document.createElement('div');
    left.style.display = 'flex';
    left.style.alignItems = 'center';

    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = config.enabled;
    chk.dataset.name = p.name;
    chk.className = 'printer-enable';
    chk.style.cursor = 'pointer';
    chk.style.width = '16px';
    chk.style.height = '16px';
    
    const lbl = document.createElement('span');
    lbl.innerText = p.displayName || p.name;
    lbl.style.marginLeft = '10px';
    lbl.style.fontWeight = '500';
    lbl.style.color = '#333';
    
    left.appendChild(chk);
    left.appendChild(lbl);

    const right = document.createElement('div');
    const select = document.createElement('select');
    select.className = 'printer-width';
    select.dataset.name = p.name;
    select.style.padding = '6px 10px';
    select.style.borderRadius = '4px';
    select.style.border = '1px solid #ccc';
    
    const opt58 = document.createElement('option'); opt58.value = 58; opt58.text = 'Rollo 58mm';
    const opt80 = document.createElement('option'); opt80.value = 80; opt80.text = 'Rollo 80mm';
    select.appendChild(opt58);
    select.appendChild(opt80);
    select.value = config.width || 58;

    right.appendChild(select);
    row.appendChild(left);
    row.appendChild(right);
    listContainer.appendChild(row);
  });
}

function startService() {
  if (!currentSession || !currentSession.user) return;
  const storeId = currentSession.user.id; // Asumiendo que el user.id es el store_id
  window.api.startListening(storeId);
}

// Events
function setupListeners() {
  // Login
  btnLogin.addEventListener('click', async () => {
    const email = document.getElementById('login-email').value;
    const pass = document.getElementById('login-password').value;
    if (!email || !pass) return;

    btnLogin.disabled = true;
    btnLogin.innerText = 'Conectando...';
    const res = await window.api.login(email, pass);
    btnLogin.disabled = false;
    btnLogin.innerText = 'Entrar';

    if (res.success) {
      currentSession = res.session;
      showScreen(screenMain);
      await loadPrinters();
      startService();
    } else {
      document.getElementById('login-error').innerText = res.error;
      document.getElementById('login-error').classList.remove('hidden');
    }
  });

  // Logout
  btnLogout.addEventListener('click', async () => {
    await window.api.logout();
    currentSession = null;
    showScreen(screenLogin);
  });

  // Printer Selection
  if (btnRefreshPrinters) {
    btnRefreshPrinters.addEventListener('click', () => loadPrinters());
  }
  
  const btnSavePrinters = document.getElementById('btn-save-printers');
  if (btnSavePrinters) {
    btnSavePrinters.addEventListener('click', async () => {
      const newConfig = {};
      let firstEnabled = null;
      
      const checkboxes = document.querySelectorAll('.printer-enable');
      const selects = document.querySelectorAll('.printer-width');
      
      checkboxes.forEach((chk, i) => {
        const name = chk.dataset.name;
        const enabled = chk.checked;
        const width = parseInt(selects[i].value) || 58;
        
        if (enabled) {
          newConfig[name] = { enabled, width };
          if (!firstEnabled) firstEnabled = name;
        }
      });

      currentPrinterConfig = newConfig;
      btnSavePrinters.disabled = true;
      btnSavePrinters.innerText = 'Guardando...';
      
      await window.api.savePrinter(firstEnabled || '', newConfig);
      
      setTimeout(() => {
        btnSavePrinters.disabled = false;
        btnSavePrinters.innerText = 'Guardar Configuración';
        addLog(`Configuración de impresoras guardada a la nube.`, 'success');
      }, 500);
    });
  }

  // Cancel Print Queue
  const btnCancelPrint = document.getElementById('btn-cancel-print');
  if (btnCancelPrint) {
    btnCancelPrint.addEventListener('click', async () => {
      addLog('🛑 Solicitando limpieza de cola de Windows...', 'error');
      btnCancelPrint.disabled = true;
      btnCancelPrint.innerText = 'Limpiando...';
      
      const res = await window.api.clearPrintQueue();
      
      if (res.success) {
        addLog('✅ Cola de impresión limpiada exitosamente', 'success');
      } else {
        addLog(`❌ Error al limpiar cola: ${res.error}`, 'error');
      }
      
      setTimeout(() => {
        btnCancelPrint.disabled = false;
        btnCancelPrint.innerText = 'Limpiar Cola de Impresión';
      }, 2000);
    });
  }

  // Settings Toggles
  document.getElementById('chk-run-background').addEventListener('change', async (e) => {
    await window.api.saveSetting('runInBackground', e.target.checked);
    addLog(`Ejecución en 2do plano: ${e.target.checked ? 'Activada' : 'Desactivada'}`);
  });

  document.getElementById('chk-auto-start').addEventListener('change', async (e) => {
    await window.api.saveSetting('openAtLogin', e.target.checked);
    addLog(`Auto-arranque: ${e.target.checked ? 'Activado' : 'Desactivado'}`);
  });

  // IPC Listeners
  window.api.onListeningStatus((event, status) => {
    if (status === 'SUBSCRIBED') {
      statusDot.className = 'dot connected';
      statusText.innerText = 'En Línea - Esperando pedidos';
      addLog('Conectado a la nube. Escuchando...', 'success');
    } else {
      statusDot.className = 'dot disconnected';
      statusText.innerText = 'Desconectado';
      addLog('Conexión perdida.', 'error');
    }
  });

  window.api.onPrintJobReceived((event, id) => addLog(`Recibido trabajo #${id}...`));
  window.api.onPrintJobSuccess((event, id) => addLog(`Trabajo #${id} impreso con éxito.`, 'success'));
  window.api.onPrintJobError((event, {id, error}) => addLog(`Error en #${id}: ${error}`, 'error'));
}

// Start
init();
