export const orderTypes = [
  { id: 'mostrador', label: 'Mostrador', icon: 'counter', count: 0 },
  { id: 'domicilio', label: 'A domicilio', icon: 'delivery', count: 1 },
  { id: 'mesas', label: 'Mesas', icon: 'table', count: 0 },
];

export const orderStatuses = {
  pending: { label: 'Pendiente', color: '#FB8C00', bgColor: 'rgba(251, 140, 0, 0.12)' },
  preparation: { label: 'En preparación', color: '#4CAF50', bgColor: 'rgba(76, 175, 80, 0.12)' },
  ready: { label: 'Listo', color: '#52525B', bgColor: 'rgba(82, 82, 91, 0.12)' },
  onTheWay: { label: 'En camino', color: '#7C4DFF', bgColor: 'rgba(124, 77, 255, 0.12)' },
  delivered: { label: 'Entregado', color: '#00897B', bgColor: 'rgba(0, 137, 123, 0.12)' },
  completed: { label: 'Finalizado', color: '#10B981', bgColor: 'rgba(16, 185, 129, 0.12)' },
  cancelled: { label: 'Cancelado', color: '#EF5350', bgColor: 'rgba(239, 83, 80, 0.12)' },
};

// Determina si un pedido debe considerarse "activo" en la pantalla
export const isActiveOrder = (order) => {
  if (order.status === 'cancelled') return false;
  
  // Cláusula de retrocompatibilidad: A partir del 23 de Jun a las 12am (medianoche)
  const orderDate = new Date(order.created_at || order.createdAt || 0);
  const isNewFlow = orderDate >= new Date('2026-06-23T00:00:00-06:00');
  
  if (isNewFlow) {
    return order.status !== 'completed';
  } else {
    return order.status !== 'completed' && order.status !== 'delivered';
  }
};

export const paymentStatuses = {
  paid: { label: 'Pagado', color: '#4CAF50', bgColor: 'rgba(76, 175, 80, 0.12)' },
  unpaid: { label: 'No pagado', color: '#FB8C00', bgColor: 'rgba(251, 140, 0, 0.12)' },
  partial: { label: 'Pago parcial', color: '#29B6F6', bgColor: 'rgba(41, 182, 246, 0.12)' },
};

export const paymentMethods = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
};

export const orderSources = {
  pdv: { label: 'PDV', color: '#64748B', bgColor: 'rgba(100, 116, 139, 0.12)' },
  web: { label: 'WEB', color: '#64748B', bgColor: 'rgba(100, 116, 139, 0.12)' },
  whatsapp: { label: 'WhatsApp', color: '#25D366', bgColor: 'rgba(37, 211, 102, 0.12)' },
};

export const sampleOrders = [
  {
    id: 'order-1',
    orderNumber: 1,
    type: 'domicilio',
    status: 'preparation',
    source: 'web',
    reference: 'MX-7817',
    createdAt: '2026-03-27T09:22:00',
    scheduledAt: '2026-03-27T14:00:00',
    timerMinutes: 60,
    total: 188.00,
    currency: 'MXN',
    paymentStatus: 'unpaid',
    paymentMethod: 'cash',
    paymentAmount: 163.00,
    customer: {
      name: 'Lucía Noemí Dzul Carrillo',
      phone: '+52 9983224134',
      address: 'Preparatoria CETIS 82 #9983224134',
      addressNotes: 'En puerta de entrada',
    },
    deliveryPerson: null,
    items: [
      { name: 'Combo 3 Guisos + Arroz', qty: 1, price: 188.00 },
    ],
  },
  {
    id: 'order-2',
    orderNumber: 2,
    type: 'mostrador',
    status: 'pending',
    source: 'pdv',
    reference: 'PV-0021',
    createdAt: '2026-03-27T10:15:00',
    scheduledAt: null,
    timerMinutes: 30,
    total: 335.00,
    currency: 'MXN',
    paymentStatus: 'paid',
    paymentMethod: 'card',
    paymentAmount: 335.00,
    customer: {
      name: 'Carlos Mendoza',
      phone: '+52 9981234567',
      address: null,
      addressNotes: null,
    },
    deliveryPerson: null,
    items: [
      { name: 'MAMALON ROLL', qty: 1, price: 335.00 },
    ],
  },
  {
    id: 'order-3',
    orderNumber: 3,
    type: 'domicilio',
    status: 'pending',
    source: 'whatsapp',
    reference: 'WA-3312',
    createdAt: '2026-03-27T11:00:00',
    scheduledAt: '2026-03-27T13:30:00',
    timerMinutes: 45,
    total: 520.00,
    currency: 'MXN',
    paymentStatus: 'unpaid',
    paymentMethod: 'cash',
    paymentAmount: 520.00,
    customer: {
      name: 'María Fernanda López',
      phone: '+52 9987654321',
      address: 'Col. Centro, Calle 10 #45',
      addressNotes: 'Casa blanca con portón negro',
    },
    deliveryPerson: null,
    items: [
      { name: 'Dragon Roll', qty: 2, price: 249.00 },
      { name: 'Agua Natural 600ml', qty: 1, price: 20.00 },
    ],
  },
  {
    id: 'order-4',
    orderNumber: 4,
    type: 'mesas',
    status: 'preparation',
    source: 'pdv',
    reference: 'MS-0004',
    createdAt: '2026-03-27T11:30:00',
    scheduledAt: null,
    timerMinutes: 20,
    total: 689.00,
    currency: 'MXN',
    paymentStatus: 'unpaid',
    paymentMethod: 'card',
    paymentAmount: 689.00,
    customer: {
      name: 'Mesa 3 - Roberto García',
      phone: null,
      address: null,
      addressNotes: 'Mesa junto a la ventana',
    },
    deliveryPerson: null,
    items: [
      { name: 'Combo Familiar', qty: 1, price: 499.00 },
      { name: 'Gyozas (5 pz)', qty: 1, price: 89.00 },
      { name: 'Refresco 600ml', qty: 2, price: 30.00 },
      { name: 'Mochi de Fresa', qty: 1, price: 45.00 },
    ],
  },
];
