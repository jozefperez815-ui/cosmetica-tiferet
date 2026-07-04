import { useState, useCallback, useRef, useEffect } from 'react';
import ReceiptPrinterEncoder from '@point-of-sale/receipt-printer-encoder';
import { useSettings } from '../contexts/SettingsContext';
import { supabase } from '../services/supabaseClient';
import { generateTicketBytes } from '../utils/printerUtils';

// Common baud rates for thermal receipt printers (most common first)
const BAUD_RATES = [9600, 115200];

// ─── SILENT DIAGNOSTIC LOG — sends to server, invisible to user ──
const pendingLogs = [];
let flushTimer = null;

function diagLog(level, action, detail) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    action,
    detail: typeof detail === 'object' ? JSON.stringify(detail) : String(detail || '')
  };
  // En consola local para depuración
  console.log(`[PRINTER ${level}] ${action}:`, entry.detail);
}

export function useTicketPrinter() {
  const { settings } = useSettings();
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [printerType, setPrinterType] = useState(null); // 'serial' | 'usb' | 'server'
  const [deviceName, setDeviceName] = useState(null);
  const [error, setError] = useState(null);
  const [baudRate, setBaudRate] = useState(null);
  const [systemPrinters, setSystemPrinters] = useState([]);

  // Refs to avoid stale closures and unnecessary re-renders
  const portRef = useRef(null);
  const writerRef = useRef(null);
  const serverPrinterRef = useRef(null); // nombre de la impresora del sistema seleccionada

  // ─── FETCH SYSTEM PRINTERS (deprecated in cloud architecture) ─────────────
  const fetchSystemPrinters = useCallback(async () => {
    // In Vercel architecture, we no longer query local OS printers from frontend.
    // We just assume the cloud daemon handles it.
    return [{ name: 'Nube Activa', enabled: true, uri: 'cloud://' }];
  }, []);

  // ─── CLEANUP ────────────────────────────────────────────────
  const cleanup = useCallback(() => {
    try {
      if (writerRef.current) {
        writerRef.current.releaseLock();
        writerRef.current = null;
        diagLog('info', 'cleanup', 'Writer liberado');
      }
      if (portRef.current && portRef.current.readable) {
        portRef.current.close().catch(() => {});
        diagLog('info', 'cleanup', 'Puerto cerrado');
      }
    } catch (e) {
      diagLog('warn', 'cleanup-error', e.message);
    }
    portRef.current = null;
    writerRef.current = null;
    serverPrinterRef.current = null;
  }, []);

  // ─── DISCONNECT ─────────────────────────────────────────────
  const disconnect = useCallback(() => {
    diagLog('info', 'disconnect', 'Desconexión manual');
    cleanup();
    setIsConnected(false);
    setPrinterType(null);
    setDeviceName(null);
    setBaudRate(null);
    setError(null);
    localStorage.removeItem('lastPrinter');
  }, [cleanup]);

  // ─── TRY SERIAL CONNECTION WITH SPECIFIC BAUD RATE ──────────
  const trySerialConnect = useCallback(async (port, rate) => {
    diagLog('info', 'serial-try', `Intentando baud rate ${rate}`);
    try {
      if (port.readable) {
        diagLog('info', 'serial-try', 'Cerrando puerto previo...');
        await port.close().catch(() => {});
      }

      diagLog('info', 'serial-open', `Abriendo puerto con baudRate=${rate}`);
      await port.open({ baudRate: rate });
      diagLog('ok', 'serial-open', `Puerto abierto exitosamente con baudRate=${rate}`);

      if (!port.writable) {
        diagLog('error', 'serial-writable', 'El puerto no tiene propiedad writable');
        return false;
      }

      diagLog('info', 'serial-writer', 'Obteniendo writer...');
      const writer = port.writable.getWriter();
      diagLog('ok', 'serial-writer', 'Writer obtenido');

      const initCmd = new Uint8Array([0x1B, 0x40]); // ESC @ (Initialize printer)
      diagLog('info', 'serial-write', 'Enviando comando ESC/POS init (0x1B 0x40)...');
      await writer.write(initCmd);
      diagLog('ok', 'serial-write', 'Comando init enviado exitosamente');

      writerRef.current = writer;
      return true;
    } catch (err) {
      diagLog('error', 'serial-try-fail', `Fallo con baudRate=${rate}: ${err.name}: ${err.message}`);
      try {
        if (port.readable) await port.close().catch(() => {});
      } catch (e) { /* ignore */ }
      return false;
    }
  }, []);

  // ─── SCAN ONLINE PRINTERS (Database + Presence) ───────────────
  const scanOnlinePrinters = useCallback(async () => {
    const sessionStr = localStorage.getItem('pos_session');
    const storeId = sessionStr ? JSON.parse(sessionStr).id : null;
    if (!storeId) return [];

    // Leer datos de impresora registrados por el AutoPrinter desde settings
    const { data: settingsData } = await supabase
      .from('settings')
      .select('key, value')
      .eq('store_id', storeId)
      .in('key', ['autoprinter_device', 'autoprinter_printers', 'autoprinter_name']);

    if (!settingsData || settingsData.length === 0) return [];

    const settingsMap = {};
    settingsData.forEach(s => { settingsMap[s.key] = s.value; });

    const deviceName = settingsMap['autoprinter_device'] || 'Desconocido';
    const defaultPrinter = settingsMap['autoprinter_name'] || '';
    let printerNames = [];
    try {
      printerNames = JSON.parse(settingsMap['autoprinter_printers'] || '[]');
    } catch(e) {}

    // Asumimos en línea si existe el registro. El Presence check causa desconexiones en el POS.
    const isOnline = true;

    if (printerNames.length > 0 || defaultPrinter) {
      // Solo retornamos un registro por servidor, el POS enrutará según el tipo de ticket
      return [{ printer: '', device: deviceName, online: isOnline, isDefault: true }];
    }
    return [];
  }, []);

  // ─── CONNECT VIA CLOUD (AutoPrinter Daemon) ─────────────────
  const connectCloud = useCallback(async (printerName, deviceHostName) => {
    setError(null);
    setIsConnecting(true);

    diagLog('info', 'cloud-connect', `Conectando AutoPrinter: ${printerName}`);

    try {
      if (!deviceHostName) {
        throw new Error('No hay servidor AutoPrinter detectado.');
      }

      // Un daemon está configurado, habilitamos la conexión
      serverPrinterRef.current = printerName; // now usually empty, which is correct
      const displayName = `Servidor: ${deviceHostName}`;

      setPrinterType('server');
      setBaudRate(null);
      setDeviceName(displayName);
      setIsConnected(true);
      setIsConnecting(false);

      localStorage.setItem('lastPrinter', JSON.stringify({
        type: 'server',
        name: displayName,
        rawName: printerName,
        device: deviceHostName
      }));

      diagLog('ok', 'cloud-connect', `AutoPrinter conectado: ${displayName}`);
      return true;
    } catch (err) {
      diagLog('error', 'cloud-connect-fail', err.message);
      setError(err.message || 'Error al conectar AutoPrinter.');
      setIsConnected(false);
      setPrinterType(null);
      setIsConnecting(false);
      return false;
    }
  }, []);

  // ─── CONNECT LOCAL (WebSerial / WebUSB only) ───────────────
  const connect = useCallback(async () => {
    setError(null);
    setIsConnecting(true);

    diagLog('info', 'connect-local', `navigator.serial=${!!navigator.serial}, navigator.usb=${!!navigator.usb}`);

    try {
      // ── TIER 1: Try WebSerial ──
      if (navigator.serial) {
        diagLog('info', 'serial-request', 'Abriendo diálogo de selección de puerto serial...');
        try {
          const port = await navigator.serial.requestPort();
          let portInfo = 'N/A';
          try { portInfo = JSON.stringify(port.getInfo()); } catch(e) {}
          diagLog('ok', 'serial-request', `Puerto seleccionado. Info: ${portInfo}`);
          portRef.current = port;

          let connected = false;
          let workingRate = null;

          for (const rate of BAUD_RATES) {
            const success = await trySerialConnect(port, rate);
            if (success) {
              connected = true;
              workingRate = rate;
              break;
            }
          }

          if (connected) {
            diagLog('ok', 'connect-success', `Conectado via Serial, baudRate=${workingRate}`);
            setPrinterType('serial');
            setBaudRate(workingRate);
            setDeviceName(`Impresora Serial (${workingRate})`);
            setIsConnected(true);
            setIsConnecting(false);

            localStorage.setItem('lastPrinter', JSON.stringify({
              type: 'serial',
              baudRate: workingRate
            }));

            return true;
          } else {
            diagLog('error', 'connect-fail', 'Ningún baud rate funcionó');
            throw new Error('No se pudo comunicar con la impresora. Verifica que esté encendida y conectada.');
          }
        } catch (err) {
          if (err.name === 'NotFoundError') {
            diagLog('warn', 'serial-cancel', 'Usuario canceló selección de puerto — intentando USB...');
          } else if (err.message.includes('No se pudo comunicar')) {
            diagLog('warn', 'serial-comm-fail', 'Serial falló, intentando USB...');
          } else {
            diagLog('error', 'serial-error', `WebSerial falló: ${err.name}: ${err.message}`);
          }
        }
      } else {
        diagLog('warn', 'serial-unsupported', 'navigator.serial no disponible en este navegador');
      }

      // ── TIER 2: Try WebUSB ──
      if (navigator.usb) {
        diagLog('info', 'usb-start', 'Intentando WebUSB...');
        try {
          const { default: WebUSBReceiptPrinter } = await import('@point-of-sale/webusb-receipt-printer');
          diagLog('info', 'usb-import', 'Librería WebUSB cargada');

          const printer = new WebUSBReceiptPrinter();
          diagLog('info', 'usb-connect', 'Abriendo diálogo de selección USB...');
          await printer.connect();

          if (!printer.device) {
            diagLog('error', 'usb-nodevice', 'No se seleccionó dispositivo USB');
            throw new Error('No device selected');
          }

          diagLog('ok', 'usb-connect', `Dispositivo USB: ${printer.device.productName || 'sin nombre'}`);

          portRef.current = printer;
          writerRef.current = null;
          setPrinterType('usb');
          setDeviceName(printer.device.productName || 'Impresora USB');
          setIsConnected(true);
          setIsConnecting(false);

          localStorage.setItem('lastPrinter', JSON.stringify({ type: 'usb' }));
          return true;
        } catch (err) {
          if (err.name === 'NotFoundError' || err.message.includes('No device selected')) {
            diagLog('warn', 'usb-cancel', 'Usuario canceló selección USB');
          } else {
            diagLog('error', 'usb-error', `WebUSB falló: ${err.name}: ${err.message}`);
          }
        }
      } else {
        diagLog('warn', 'usb-unsupported', 'navigator.usb no disponible');
      }

      // Si ningún método local funcionó
      diagLog('error', 'no-local-method', 'Ningún método de impresión local funcionó');
      throw new Error('No se encontró impresora local. Verifica que esté encendida y conectada por USB o Serial.');

    } catch (err) {
      cleanup();
      diagLog('error', 'connect-local-error', err.message);
      setError(err.message || 'Error al conectar la impresora.');
      setIsConnected(false);
      setPrinterType(null);
      setIsConnecting(false);
      return false;
    }
  }, [trySerialConnect, cleanup]);

  // ─── AUTO-RECONNECT on mount ───────────────────────────────
  useEffect(() => {
    const tryReconnect = async () => {
      const saved = localStorage.getItem('lastPrinter');
      if (!saved) return;

      try {
        const { type, baudRate: savedRate, name: savedName } = JSON.parse(saved);
        diagLog('info', 'auto-reconnect', `Intentando reconexión: type=${type}, baudRate=${savedRate}, name=${savedName}`);

        if (type === 'serial' && navigator.serial) {
          const ports = await navigator.serial.getPorts();
          diagLog('info', 'auto-reconnect', `Puertos permitidos: ${ports.length}`);

          if (ports.length > 0) {
            const port = ports[0];
            const rate = savedRate || 9600;

            const success = await trySerialConnect(port, rate);
            if (success) {
              portRef.current = port;
              setPrinterType('serial');
              setBaudRate(rate);
              setDeviceName(`Impresora Serial (${rate})`);
              setIsConnected(true);
              diagLog('ok', 'auto-reconnect', 'Reconexión automática exitosa (serial)');
              return;
            } else {
              diagLog('warn', 'auto-reconnect', 'Reconexión serial falló');
            }
          }
        }
        
        if (type === 'usb' && navigator.usb) {
          const devices = await navigator.usb.getDevices();
          diagLog('info', 'auto-reconnect', `Dispositivos USB permitidos: ${devices.length}`);
          
          if (devices.length > 0) {
            try {
              const { default: WebUSBReceiptPrinter } = await import('@point-of-sale/webusb-receipt-printer');
              const printer = new WebUSBReceiptPrinter();
              printer.device = devices[0];
              await printer.device.open();
              if (printer.device.configuration === null) {
                await printer.device.selectConfiguration(1);
              }
              await printer.device.claimInterface(0);
              
              portRef.current = printer;
              setPrinterType('usb');
              setDeviceName(printer.device.productName || 'Impresora USB');
              setIsConnected(true);
              diagLog('ok', 'auto-reconnect', 'Reconexión automática exitosa (usb)');
              return;
            } catch (err) {
              diagLog('warn', 'auto-reconnect', `Reconexión USB falló: ${err.message}`);
            }
          }
        }

        if (type === 'server') {
          const savedData = JSON.parse(saved);
          const rawName = savedData.rawName || '';
          const device = savedData.device;
          
          diagLog('info', 'auto-reconnect', 'Intentando reconexión silenciosa con AutoPrinter...');
          if (device) {
             const cloudOk = await connectCloud(rawName, device);
             if (cloudOk) {
               diagLog('ok', 'auto-reconnect', 'Reconexión AutoPrinter exitosa');
               return;
             }
          }
          diagLog('warn', 'auto-reconnect', 'AutoPrinter no disponible, limpiando datos guardados');
        }

        // Si llegamos aquí, la reconexión falló — limpiar datos obsoletos
        localStorage.removeItem('lastPrinter');
        diagLog('info', 'auto-reconnect', 'Datos de impresora eliminados (reconexión fallida)');

      } catch (err) {
        diagLog('warn', 'auto-reconnect-error', `${err.name}: ${err.message}`);
        localStorage.removeItem('lastPrinter');
      }
    };

    tryReconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generateTicket = useCallback((orderData, type = 'customer') => {
    return generateTicketBytes(orderData, type, settings);
  }, [settings]);

  // ─── RAW WRITE to the connected printer ────────────────────
  const rawWrite = useCallback(async (data, orderNumber = 'S/N', targetPrinterName = null) => {
    if (!data) return;

    // Si se especifica un targetPrinterName, siempre va a la nube (AutoPrinter)
    if (targetPrinterName || printerType === 'server') {
      const pName = targetPrinterName || serverPrinterRef.current;
      const byteArray = Array.from(data instanceof Uint8Array ? data : new Uint8Array(data));
      // Safe base64 encoding for large arrays
      let binString = '';
      for (let i = 0; i < byteArray.length; i++) {
        binString += String.fromCharCode(byteArray[i]);
      }
      const base64Data = btoa(binString);

      const sessionStr = localStorage.getItem('pos_session');
      const storeId = sessionStr ? JSON.parse(sessionStr).id : 'default';

      diagLog('info', 'raw-write', `Enviando trabajo a Nube (Impresora: ${pName})`);
      const { error } = await supabase.from('print_jobs').insert({
        store_id: storeId,
        printer_name: pName,
        order_number: orderNumber,
        payload_base64: base64Data,
        status: 'pending'
      });

      if (error) {
        throw new Error(error.message || 'Error enviando a Supabase');
      }

      diagLog('ok', 'raw-write', `Datos enviados exitosamente a la Nube`);
      return;
    }

    // Impresión local
    if (printerType === 'serial' && writerRef.current) {
      await writerRef.current.write(data instanceof Uint8Array ? data : new Uint8Array(data));
      diagLog('ok', 'raw-write', `${data.byteLength || data.length} bytes enviados via Serial`);

    } else if (printerType === 'usb' && usbDeviceRef.current) {
      const endpoint = usbEndpointRef.current;
      if (!endpoint) throw new Error('No hay endpoint USB de salida');
      
      const outData = data instanceof Uint8Array ? data : new Uint8Array(data);
      await usbDeviceRef.current.transferOut(endpoint.endpointNumber, outData);
      diagLog('ok', 'raw-write', `${data.byteLength || data.length} bytes enviados via USB`);

    }
  }, [printerType]);


  // ─── PRINT ORDER ───────────────────────────────────────────
  const printOrder = useCallback(async (orderData, type = 'customer', targetPrinterName = null) => {
    let finalTarget = targetPrinterName;
    if (!finalTarget && printerType === 'server') {
      if (type === 'kitchen') finalTarget = settings?.autoprint_kitchen_printer || '';
      else finalTarget = settings?.autoprint_customer_printer || '';
    }

    diagLog('info', 'print-order', `Imprimiendo #${orderData.order_number || '?'}, tipo=${type}, target=${finalTarget || 'local'}`);
    
    // Si no hay target específico y no estamos conectados localmente
    if (!finalTarget && !isConnected) {
      diagLog('error', 'print-order', 'Impresora no conectada');
      setError('Impresora no conectada. Por favor conecte primero o configure una impresora de destino.');
      return false;
    }

    try {
      const ticketBytes = generateTicket(orderData, type);
      diagLog('info', 'print-order', `Ticket generado: ${ticketBytes.byteLength || ticketBytes.length} bytes`);
      await rawWrite(ticketBytes, orderData.order_number || 'S/N', finalTarget);
      diagLog('ok', 'print-order', 'Pedido impreso exitosamente');
      setError(null);
      return true;
    } catch (err) {
      diagLog('error', 'print-order-fail', `${err.name}: ${err.message}`);
      setError('Error al enviar datos a la impresora. Verifique la conexión.');
      disconnect();
      return false;
    }
  }, [isConnected, generateTicket, rawWrite, disconnect]);

  // ─── PRINT TEST ────────────────────────────────────────────
  const printTest = useCallback(async () => {
    diagLog('info', 'print-test', 'Iniciando prueba de impresión');
    if (!isConnected) {
      diagLog('error', 'print-test', 'Impresora no conectada');
      setError('Impresora no conectada.');
      return false;
    }

    try {
      const encoder = new ReceiptPrinterEncoder({
        language: 'esc-pos',
        codepageMapping: 'epson'
      });

      const modeLabel = printerType === 'server' ? `Sistema (${serverPrinterRef.current || 'OS'})` :
                        printerType === 'serial' ? 'Serial' : 'USB';

      const testTicket = encoder
        .initialize()
        .codepage('auto')
        .align('center')
        .bold(true)
        .width(2)
        .height(2)
        .text('PRUEBA')
        .width(1)
        .height(1)
        .bold(false)
        .text('........................................')
        .text('Impresora conectada correctamente')
        .text(`Modo: ${modeLabel}`)
        .text(`Velocidad: ${baudRate || 'N/A'}`)
        .text(`Fecha: ${new Date().toLocaleString('es-MX')}`)
        .text('........................................')
        .align('center')
        .text('Market-Tec POS')
        .newline()
        .newline()
        .cut('partial')
        .encode();

      diagLog('info', 'print-test', `Ticket prueba: ${testTicket.byteLength} bytes`);
      await rawWrite(testTicket);
      diagLog('ok', 'print-test', 'Prueba exitosa');
      setError(null);
      return true;
    } catch (err) {
      diagLog('error', 'print-test-fail', `${err.name}: ${err.message}`);
      setError('Error al imprimir prueba. Verifique la conexión.');
      disconnect();
      return false;
    }
  }, [isConnected, printerType, baudRate, rawWrite, disconnect]);

  // ─── CLOUD PRINTING: Listen for remote jobs via Supabase ─────
  useEffect(() => {
    // Solo suscribirse si la impresora está conectada por Serial o USB localmente
    if (isConnected && (printerType === 'serial' || printerType === 'usb')) {
      const sessionStr = localStorage.getItem('pos_session');
      const storeId = sessionStr ? JSON.parse(sessionStr).id : 'default';

      diagLog('info', 'cloud', `Impresora local lista para recibir trabajos de la Nube (Store: ${storeId})`);

      const channel = supabase
        .channel('public:print_jobs')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'print_jobs',
            filter: `store_id=eq.${storeId}`,
          },
          async (payload) => {
            const job = payload.new;
            diagLog('info', 'cloud-job', `Trabajo remoto recibido: [ID: ${job.id}]`);
            try {
              // Decode Base64 to ArrayBuffer
              const binaryString = atob(job.payload_base64);
              const bytes = new Uint8Array(binaryString.length);
              for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
              }

              // Send to physical printer
              await rawWrite(bytes);
              
              // Mark as printed
              await supabase.from('print_jobs').update({
                status: 'printed',
                printed_at: new Date().toISOString()
              }).eq('id', job.id);
              
              diagLog('ok', 'cloud-job', `Impreso con éxito: [ID: ${job.id}]`);
            } catch (err) {
              diagLog('error', 'cloud-job', `Error al imprimir: ${err.message}`);
              await supabase.from('print_jobs').update({
                status: 'error',
                error_message: err.message
              }).eq('id', job.id);
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [isConnected, printerType, rawWrite]);

  return {
    isConnected,
    isConnecting,
    printerType,
    deviceName,
    error,
    baudRate,
    systemPrinters,
    connect,
    connectCloud,
    scanOnlinePrinters,
    disconnect,
    printOrder,
    printTest
  };
}
