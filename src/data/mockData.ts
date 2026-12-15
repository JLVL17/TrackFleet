export type VehicleStatus = 'route' | 'lora' | 'sos' | 'offline';
export const managerProfile = { name: 'Jorge Valencia', initials: 'JV', role: 'Administrador' };
export interface WorkspaceSettings {
  name: string;
  email: string;
  alerts: boolean;
  lora: boolean;
}
export const defaultSettings: WorkspaceSettings = {
  name: 'Andes Logistics',
  email: 'operaciones@andeslogistics.bo',
  alerts: true,
  lora: true,
};
export interface DriverProfile {
  phone: string;
}
export const driverDetails = {
  employeeId: 'COND-001',
  license: 'LP-458217',
  category: 'C · Profesional',
  validUntil: '15/08/2028',
};
export const defaultDriverProfile: DriverProfile = {
  phone: '+591 700 12345',
};
export interface Vehicle {
  image?: string;
  catalogRouteId?: string;
  id: string;
  plate: string;
  model: string;
  driver: string;
  initials: string;
  origin: string;
  destination: string;
  cargo: string;
  status: VehicleStatus;
  progress: number;
  speed: number;
  battery: number;
  distance: number;
  eta: string;
  x: number;
  y: number;
}
export interface FleetEvent {
  id: string;
  vehicle: string;
  title: string;
  detail: string;
  time: string;
  type: 'success' | 'warning' | 'danger' | 'info';
}
export const statusLabels: Record<VehicleStatus, string> = {
  route: 'En ruta',
  lora: 'Zona ciega',
  sos: 'SOS / Alerta',
  offline: 'Offline',
};
export const vehicles: Vehicle[] = [
  {
    id: 'TF-001',
    plate: '4521-KTX',
    model: 'Volvo FH 540',
    driver: 'Carlos Mendoza',
    initials: 'CM',
    origin: 'La Paz',
    destination: 'Santa Cruz',
    cargo: 'Material de construcción',
    status: 'route',
    progress: 64,
    speed: 72,
    battery: 92,
    distance: 853,
    eta: '18:45',
    x: 56,
    y: 46,
  },
  {
    id: 'TF-002',
    plate: '3892-PBR',
    model: 'Scania R 450',
    driver: 'Luis Fernández',
    initials: 'LF',
    origin: 'Cochabamba',
    destination: 'Santa Cruz',
    cargo: 'Productos agrícolas',
    status: 'route',
    progress: 42,
    speed: 65,
    battery: 86,
    distance: 475,
    eta: '19:20',
    x: 72,
    y: 40,
  },
  {
    id: 'TF-003',
    plate: '5620-HTL',
    model: 'Mercedes-Benz Actros',
    driver: 'Miguel Rojas',
    initials: 'MR',
    origin: 'Oruro',
    destination: 'Cochabamba',
    cargo: 'Insumos industriales',
    status: 'lora',
    progress: 38,
    speed: 38,
    battery: 74,
    distance: 214,
    eta: '17:10',
    x: 43,
    y: 58,
  },
  {
    id: 'TF-004',
    plate: '2914-FDG',
    model: 'Volvo FH 460',
    driver: 'Pedro Vargas',
    initials: 'PV',
    origin: 'La Paz',
    destination: 'Oruro',
    cargo: 'Carga general',
    status: 'sos',
    progress: 71,
    speed: 0,
    battery: 81,
    distance: 229,
    eta: 'En revisión',
    x: 31,
    y: 43,
  },
  {
    id: 'TF-005',
    plate: '6103-NXA',
    model: 'Scania G 410',
    driver: 'Jorge Salinas',
    initials: 'JS',
    origin: 'Santa Cruz',
    destination: 'Sucre',
    cargo: 'Alimentos no perecederos',
    status: 'route',
    progress: 26,
    speed: 58,
    battery: 95,
    distance: 486,
    eta: '21:30',
    x: 68,
    y: 65,
  },
  {
    id: 'TF-006',
    plate: '4735-RMC',
    model: 'Volvo FM 440',
    driver: 'Andrés López',
    initials: 'AL',
    origin: 'Potosí',
    destination: 'Tarija',
    cargo: 'Equipamiento minero',
    status: 'offline',
    progress: 18,
    speed: 0,
    battery: 34,
    distance: 348,
    eta: 'Sin señal',
    x: 51,
    y: 80,
  },
];
export const initialEvents: FleetEvent[] = [
  {
    id: 'e1',
    vehicle: 'TF-004',
    title: 'Alerta SOS recibida',
    detail: 'Pedro Vargas · Ruta La Paz – Oruro',
    time: '14:32',
    type: 'danger',
  },
  {
    id: 'e2',
    vehicle: 'TF-003',
    title: 'Red de contingencia activada',
    detail: 'Conexión LoRa · Sin cobertura celular',
    time: '14:28',
    type: 'warning',
  },
  {
    id: 'e3',
    vehicle: 'TF-002',
    title: 'Punto de control completado',
    detail: 'Luis Fernández · Puesto de Bulo Bulo',
    time: '14:15',
    type: 'success',
  },
  {
    id: 'e4',
    vehicle: 'TF-001',
    title: 'Viaje en curso',
    detail: 'Carlos Mendoza · Rumbo a Santa Cruz',
    time: '13:50',
    type: 'info',
  },
];
export const mockRoutes = [
  {
    id: 'RT-001',
    origin: 'La Paz',
    destination: 'Santa Cruz',
    distance: 853,
    time: '12 h 30 min',
    vehicles: 1,
    progress: 64,
  },
  {
    id: 'RT-002',
    origin: 'Cochabamba',
    destination: 'Santa Cruz',
    distance: 475,
    time: '7 h 15 min',
    vehicles: 1,
    progress: 42,
  },
  {
    id: 'RT-003',
    origin: 'Oruro',
    destination: 'Cochabamba',
    distance: 214,
    time: '4 h 10 min',
    vehicles: 1,
    progress: 38,
  },
  {
    id: 'RT-004',
    origin: 'La Paz',
    destination: 'Oruro',
    distance: 229,
    time: '3 h 45 min',
    vehicles: 1,
    progress: 71,
  },
  {
    id: 'RT-005',
    origin: 'Santa Cruz',
    destination: 'Sucre',
    distance: 486,
    time: '8 h 20 min',
    vehicles: 1,
    progress: 26,
  },
  {
    id: 'RT-006',
    origin: 'Potosí',
    destination: 'Tarija',
    distance: 348,
    time: '6 h 40 min',
    vehicles: 1,
    progress: 18,
  },
];
