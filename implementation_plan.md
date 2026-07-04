# Plan de Implementación: Flujo de Checkout, Clientes y Geolocalización

Este plan detalla la implementación del nuevo flujo de "Hacer Pedido" en la página pública, la integración permanente de la base de datos de Clientes y la captura de direcciones por GPS.

## Resumen del Flujo a Implementar

1. **Revisión del Carrito & Tipo de Pedido:**  
   Al presionar "Hacer pedido", el usuario ya no enviará la orden de golpe. Se abrirá una ventana (Modal o Slide-over) para:
   - Ver el resumen de su carrito.
   - Elegir el tipo de pedido: **Para llevar**, **Comer aquí**, o **A domicilio**.

2. **Inicio de Sesión (Solo A Domicilio):**  
   Si elige "A domicilio", pasaremos a una pantalla ("Inicio de sesión") solicitando:
   - Número de Teléfono
   - Nombre
   - *Lógica Backend:* Se buscará este número en la base de datos `customers`. Si ya existe y se introduce un nombre diferente, **no se sobreescribirá el anterior, sino que se añadirá a una lista** vinculada a ese mismo número de teléfono (permitiendo ver todos los nombres historicos usados con ese teléfono). Si no existe, se creará un nuevo cliente nativamente.

3. **Confirmación de Datos y Dirección (Como en tu imagen):**  
   Tras "iniciar sesión", pasamos a la pantalla de la captura de pantalla:
   - **Mis datos:** Se mostrará el nombre y teléfono censurados por seguridad (Ej. `Pru*** Tel: 982***`) con opción de "Cambiar".
   - **Dirección de entrega:** Un módulo para gestionar la dirección.

4. **Geolocalización In-App (GPS):**  
   Para implementar la "especie de mapa impulsado por mi ubicación" de la forma más rápida y sin requerir cuentas de pago de Google Maps u otras APIs bloqueadas:
   - Al presionar **"+ Nueva dirección"** o **"Usar mi ubicación"**, la web le pedirá permiso de GPS al dispositivo (`navigator.geolocation`).
   - Usaremos una de las APIs geográficas abiertas (OpenStreetMap Nominatim) ocultas en el código para convertir automáticamente esas coordenadas (Latitud/Longitud) en una dirección de calle escrita (ej. *Calle Benito Juárez 45, Champotón*).
   - Se rellenará automáticamente un cuadro de texto donde el cliente solo tendrá que hacer un ligero ajuste (como "Casa Azul de dos pisos") y al confirmar, se habilitará el botón `Confirmar dirección`.

---

## Cambios Técnicos Propuestos

### [MODIFICAR] `server/database.js` y `server/index.js`
- Crear la tabla real `customers` (id, name, phone, address, created_at) en SQLite.
- Crear rutas nuevas `/api/customers/login` para hacer el **Upsert** (actualizar si existe el teléfono, crear si no existe) y devolver la información del cliente.

### [MODIFICAR] `src/pages/PublicMenu/PublicMenuPage.jsx` & `.css`
- Crear toda la máquina de estados del Checkout: `checkoutStep` (Cart -> OrderType -> Login -> Address -> Processing).
- Crear las funciones de censurado de texto (Ej. `Pru*** de emi***`).
- Crear la función `getLocationAndGeocode()` usando el API de Geolocation del navegador + Fetch a Nominatim para obtener la dirección y rellenar el input automáticamente sin salir de la pestaña actual.

### [MODIFICAR] `src/components/Customers/CustomersPage.jsx`
- Conectar este componente Administrativo para que deje de usar datos falsos y consuma el nuevo endpoint `/api/customers`, permitiendo al dueño ver en vivo a los clientes que se registran desde la terminal móvil.

## User Review Required
> [!IMPORTANT]
> **Preguntas de Confirmación**
> 1. **Visualización de Mapa:** La vía descrita usa el GPS del dispositivo para auto-rellenar la calle en un texto para el usuario. No dibujará literalmente el "Pinturita de mapa visual interactivo" (como un bloque de Google Maps) porque eso forzaría instalar librerías pesadas y requerir Keys de Google. En vez de eso, actuaremos como OlaClick: Extraerá las coordenadas invisibles, calculará la calle y se la dará en un texto para que la edite/compruebe. ¿Estás de acuerdo con este enfoque de autocompletado inteligente por ubicación?
> 2. **Inicio en POS Frontal:** ¿Deseas que desde un principio los que seleccionan "Comer aquí" también dejen un nombre o solo aplicamos esta ventana de registro estrictamente a "A domicilio" (por requerir la dirección)?

Si el plan de la estructura y de la captura de GPS sin salir de la página parece bien, dame el OK y arranco con la base de datos y ventanas.
