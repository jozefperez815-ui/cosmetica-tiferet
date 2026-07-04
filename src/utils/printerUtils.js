import ReceiptPrinterEncoder from '@point-of-sale/receipt-printer-encoder';

const formatItems = (items) => {
  if (!Array.isArray(items)) return [];

  let result = [];
  items.forEach(item => {
    const itemQty = item.quantity || item.qty || 1;
    const modifiers = item.modifiers || item.selectedModifiers || [];
    
    const modsTotalUnitPrice = modifiers.reduce((sum, mod) => sum + (parseFloat(mod.price || 0) * (mod.qty || 1)), 0);
    let baseUnitPrice = parseFloat(item.price || item.unit_price || 0) - modsTotalUnitPrice;
    if (baseUnitPrice < 0) baseUnitPrice = 0;

    result.push({
      qty: itemQty,
      name: item.name || item.product_name || 'Producto',
      price: baseUnitPrice * itemQty
    });

    modifiers.forEach(mod => {
      const modQty = mod.qty || 1;
      const modTotalQty = modQty * itemQty;
      const modNamePrefix = modTotalQty > 1 ? `x${modTotalQty} ` : '';
      result.push({
        qty: '',
        name: ` + ${modNamePrefix}${mod.name}`,
        price: parseFloat(mod.price || 0) * modTotalQty
      });
    });

    if (item.notes) {
      result.push({
        qty: '',
        name: ` * Nota: ${item.notes}`,
        price: 0
      });
    }
  });

  return result;
};

export const generateTicketBytes = (orderData, type, settings) => {
  let printerConfig = {};
  if (settings?.autoprinter_config) {
    try {
      printerConfig = JSON.parse(settings.autoprinter_config);
    } catch (e) {}
  }
  const printerName = settings?.autoprinter_name || '';
  const selectedConfig = printerConfig[printerName] || {};
  const isPos80 = selectedConfig.width === 80 || selectedConfig.width === '80';
  
  const isKitchen = type === 'kitchen';
  const isDiff = type === 'diff'; // Ticket de Agregados
  const settingPrefix = (isKitchen || isDiff) ? 'kitchen' : 'customer';

  let fontSize = parseInt(settings?.[`${settingPrefix}_ticket_font_size`] || settings?.ticket_font_size || '1', 10);
  if (isNaN(fontSize) || fontSize < 1) fontSize = 1;
  if (fontSize > 2) fontSize = 2;

  // Base characters per line: 32 for 58mm, 48 for 80mm
  const baseWidth = isPos80 ? 48 : 32;
  // Actual width in characters depends on font size
  const LINE_WIDTH = Math.floor(baseWidth / fontSize);
  const SEP = '-'.repeat(Math.max(1, LINE_WIDTH - 1));

  const wrapText = (text, width = LINE_WIDTH) => {
    if (!text) return [];
    const words = text.split(' ');
    const lines = [];
    let currentLine = '';

    words.forEach(word => {
      if ((currentLine + word).length > width) {
        if (currentLine.length > 0) {
          lines.push(currentLine.trim());
          currentLine = '';
        }
        // If single word is longer than width, force break it
        while (word.length > width) {
          lines.push(word.substring(0, width));
          word = word.substring(width);
        }
        currentLine = word + ' ';
      } else {
        currentLine += word + ' ';
      }
    });
    if (currentLine.trim().length > 0) {
      lines.push(currentLine.trim());
    }
    return lines;
  };

  const centerText = (text) => {
    if (!text) return '';
    const padLeft = Math.floor((LINE_WIDTH - text.length) / 2);
    // Remove the right padding completely so we don't hit the exact LINE_WIDTH bound
    return ' '.repeat(Math.max(0, padLeft)) + text;
  };

  const centerMultiLine = (text) => {
    if (!text) return '';
    // Reserve 1 space to prevent exact auto-wrap
    const lines = wrapText(text, LINE_WIDTH - 1);
    return lines.map(l => centerText(l)).join('\n');
  };

  const encoder = new ReceiptPrinterEncoder({
    language: 'esc-pos',
    codepageMapping: 'epson',
    width: baseWidth
  });

  const itemsList = orderData.items || orderData.order_items || [];
  // Ignore deleted items
  const activeItems = itemsList.filter(i => !i.isDeleted && !i.is_deleted);
  const items = formatItems(activeItems);
  const orderDate = new Date(orderData.created_at || new Date());
  const dateStr = new Intl.DateTimeFormat('es-MX', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  }).format(orderDate);

  const businessName = settings?.business_name || orderData.businessName || 'Mi Negocio';
  const businessAddress = settings?.business_address || '';

  let result = encoder.initialize().codepage('auto');
  
  // Apply line spacing
  let lineSpacing = parseInt(settings?.[`${settingPrefix}_ticket_line_spacing`] || settings?.ticket_line_spacing || '30', 10);
  if (!isNaN(lineSpacing)) {
    if (lineSpacing === 0) {
      // 0 = Default printer spacing (ESC 2)
      result = result.raw([0x1b, 0x32]);
    } else {
      // Custom spacing (ESC 3 n)
      result = result.raw([0x1b, 0x33, lineSpacing]);
    }
  }

  if (fontSize > 1) {
    result = result.size(fontSize, fontSize);
  }

  if (isDiff) {
    result = result.text(centerMultiLine('*** AGREGADOS ***') + '\n');
    result = result.text(SEP + '\n');
  } else {
    result = result.text(centerMultiLine(businessName) + '\n');
    if (!isKitchen && businessAddress) {
      result = result.text(centerMultiLine(businessAddress) + '\n');
    }
    result = result.text(SEP + '\n');
  }

  result = result.text(centerText(dateStr) + '\n');

  const orderNum = orderData.order_number || 'S/N';
  const orderType = orderData.type ? orderData.type.toUpperCase() : '';
  const orderSource = orderData.source ? orderData.source.toUpperCase() : 'PDV';
  result = result.text(centerMultiLine(`#${orderNum} - ${orderType} - ${orderSource}`) + '\n');

  const ref = orderData.reference || `MX-${orderData.id?.substring(0, 10) || '0000'}`;
  result = result.text(centerText(ref) + '\n');
  result = result.text(SEP + '\n');

  if (!isKitchen && !isDiff && (orderData.customer_name || orderData.customer_phone || orderData.customer_address)) {
    if (orderData.customer_name) result = result.text(centerMultiLine(orderData.customer_name) + '\n');
    if (orderData.customer_phone) result = result.text(centerMultiLine(orderData.customer_phone) + '\n');
    if (orderData.customer_address) {
      let addr = orderData.customer_address;
      if (orderData.customer_address_street) {
        addr = [
          orderData.customer_address_street, 
          orderData.customer_address_ext_num, 
          orderData.customer_address_int_num ? `Int. ${orderData.customer_address_int_num}` : null,
          orderData.customer_address_colonia
        ].filter(Boolean).join(', ');
      }
      result = result.text(wrapText(addr).join('\n') + '\n');
      
      if (orderData.customer_address_landmarks) {
        result = result.text(wrapText(`Ref: ${orderData.customer_address_landmarks}`).join('\n') + '\n');
      }
      if (orderData.customer_address_notes) {
        result = result.text(wrapText(`Notas: ${orderData.customer_address_notes}`).join('\n') + '\n');
      }
    }
    result = result.text(SEP + '\n');
  }

  items.forEach(item => {
    if (isKitchen || isDiff) {
      const ln = item.qty !== '' ? `X${item.qty} ${item.name}` : item.name;
      // Reserve 1 space at the end to prevent exact LINE_WIDTH auto-wrap
      const lines = wrapText(ln, LINE_WIDTH - 1);
      lines.forEach(line => result = result.text(line + '\n'));
    } else {
      const name = `${item.qty !== '' ? `X${item.qty} ` : ''}${item.name}`;
      const price = item.price > 0 ? `$${item.price.toFixed(2)}` : '';
      
      // Reserve 1 space at the end to prevent exact LINE_WIDTH auto-wrap
      const nameLines = wrapText(name, price ? (LINE_WIDTH - 1) - price.length - 1 : (LINE_WIDTH - 1));
      
      if (price) {
        if (nameLines.length === 1) {
          const pad = (LINE_WIDTH - 1) - nameLines[0].length - price.length;
          result = result.text(nameLines[0] + ' '.repeat(Math.max(0, pad)) + price + '\n');
        } else {
          // Imprimir todas las líneas del nombre
          nameLines.forEach((line, idx) => {
            if (idx === nameLines.length - 1) {
              const pad = (LINE_WIDTH - 1) - line.length - price.length;
              result = result.text(line + ' '.repeat(Math.max(0, pad)) + price + '\n');
            } else {
              result = result.text(line + '\n');
            }
          });
        }
      } else {
        nameLines.forEach(line => result = result.text(line + '\n'));
      }
    }
  });
  result = result.text(SEP + '\n');

  if (!isKitchen && !isDiff) {
    const delivery = parseFloat(orderData.delivery_fee || 0);
    const tip = parseFloat(orderData.tip || 0);
    const discount = parseFloat(orderData.discount || 0);
    const discountCode = orderData.discount_code || '';
    const total = parseFloat(orderData.total || 0);

    // Calculate subtotal from active items
    const activeItemsList = (orderData.items || orderData.order_items || []).filter(i => !i.isDeleted && !i.is_deleted);
    const itemsSubtotal = activeItemsList.reduce((sum, item) => {
      return sum + (parseFloat(item.price || item.unit_price || 0) * (item.quantity || item.qty || 1));
    }, 0);

    // Subtotal Productos
    const subName = 'Subtotal Productos';
    const subPrice = `$${itemsSubtotal.toFixed(2)}`;
    const subPad = Math.max(0, (LINE_WIDTH - 1) - subName.length - subPrice.length);
    result = result.text(subName + ' '.repeat(subPad) + subPrice + '\n');

    if (delivery > 0) {
      const delName = 'Costo de Envio';
      const delPrice = `$${delivery.toFixed(2)}`;
      const pad = Math.max(0, (LINE_WIDTH - 1) - delName.length - delPrice.length);
      result = result.text(delName + ' '.repeat(pad) + delPrice + '\n');
    } else {
      // Show 0.00 for delivery when type is domicilio or always show it
      const delName = 'Entrega';
      const delPrice = '$0.00';
      const pad = Math.max(0, (LINE_WIDTH - 1) - delName.length - delPrice.length);
      result = result.text(delName + ' '.repeat(pad) + delPrice + '\n');
    }
    
    if (tip > 0) {
      const tipName = 'Propina';
      const tipPrice = `$${tip.toFixed(2)}`;
      const pad = Math.max(0, (LINE_WIDTH - 1) - tipName.length - tipPrice.length);
      result = result.text(tipName + ' '.repeat(pad) + tipPrice + '\n');
    }
    
    if (discount > 0) {
      const discName = `Descuento ${discountCode ? `[${discountCode}]` : ''}`;
      const discPrice = `-$${discount.toFixed(2)}`;
      const pad = Math.max(0, (LINE_WIDTH - 1) - discName.length - discPrice.length);
      result = result.text(discName + ' '.repeat(pad) + discPrice + '\n');
    }

    result = result.text(SEP + '\n');

    const totalLabel = 'Total a pagar:';
    const totalPrice = `MXN ${total.toFixed(2)}`;
    const totalPad = Math.max(0, (LINE_WIDTH - 1) - totalLabel.length - totalPrice.length);
    result = result.text(totalLabel + ' '.repeat(totalPad) + totalPrice + '\n');
    result = result.text(SEP + '\n');

    const isPaid = orderData.payment_status === 'paid';
    const method = orderData.payment_method || 'No especificado';

    result = result.text(`Estado: ${isPaid ? 'PAGADO' : 'PENDIENTE DE PAGO'}\n`);
    result = result.text(`Total: $${total.toFixed(2)}\n`);
    result = result.text(`Metodo: ${method.toUpperCase()}\n`);
    result = result.text(SEP + '\nGracias por su compra!\n');
  }

  result = result.text('\n\n').cut('partial');

  return result.encode();
};

export const pushCloudPrintJob = async (supabase, storeId, printerName, orderNumber, dataBytes) => {
  if (!dataBytes) return;
  const byteArray = Array.from(dataBytes instanceof Uint8Array ? dataBytes : new Uint8Array(dataBytes));
  let binString = '';
  for (let i = 0; i < byteArray.length; i++) {
    binString += String.fromCharCode(byteArray[i]);
  }
  const base64Data = btoa(binString);

  const { error } = await supabase.from('print_jobs').insert({
    store_id: storeId,
    printer_name: printerName,
    order_number: orderNumber,
    payload_base64: base64Data,
    status: 'pending'
  });

  if (error) {
    console.error('Error insertando print_job:', error);
  }
};
