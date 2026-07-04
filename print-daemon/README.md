# MarketTec Print Daemon

Este motor de impresión actúa como puente entre la nube (Vercel/Supabase) y las impresoras locales conectadas a la computadora donde se ejecuta.

## Instalación

1. Asegúrate de tener **Node.js** instalado en la computadora.
2. Abre la terminal o consola de comandos en esta carpeta (`print-daemon`).
3. Ejecuta el comando para instalar las librerías necesarias:
   ```bash
   npm install
   ```

## Configuración

1. Renombra el archivo `.env.example` a `.env`.
2. Edita el archivo `.env` y coloca la URL y la Key pública de tu proyecto Supabase.
3. Asegúrate de colocar en `PRINTER_NAME` el **nombre exacto** de tu impresora tal como aparece en el "Panel de Control" de Windows o en CUPS (Linux/Mac). Si tu impresora no está instalada en el sistema, instálala primero.

## Ejecución

Para encender el motor de impresión, ejecuta:

```bash
npm start
```

Verás un mensaje indicando que está "escuchando tickets en tiempo real". A partir de ese momento, cualquier venta realizada en la web en "Modo Nube" se imprimirá de inmediato.

## Notas Adicionales

- Este motor está diseñado para correr en **segundo plano** en la computadora principal del local.
- Asegúrate de configurar correctamente el nombre de tu impresora, ya que el motor le enviará datos en formato *RAW (crudo)* para que los reciba sin alteraciones.
- Si usas Windows y tienes problemas enviando comandos crudos, verifica la opción "Imprimir directamente a la impresora" en las propiedades de la impresora.
