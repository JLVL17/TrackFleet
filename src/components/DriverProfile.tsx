import { useState } from 'react';
import { Check, IdCard, Truck, UserRound } from 'lucide-react';
import { driverDetails } from '../data/mockData';
import type { DriverProfile as Profile, Vehicle } from '../data/mockData';

export default function DriverProfile({
  vehicle,
  profile,
  organization,
  onSave,
}: {
  vehicle: Vehicle;
  profile: Profile;
  organization: string;
  onSave: (profile: Profile) => void;
}) {
  const [draft, setDraft] = useState(profile);
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile);
  return (
    <div className="driver-profile-page">
      <div className="driver-profile-heading">
        <span className="avatar">{vehicle.initials}</span>
        <h1>{vehicle.driver}</h1>
        <p>Conductor · {organization}</p>
        <span className="count-label">
          {vehicle.id === 'TF-001' ? driverDetails.employeeId : vehicle.id}
        </span>
      </div>
      <section className="driver-profile-card">
        <h2>
          <IdCard size={17} />
          Licencia de conducir
        </h2>
        <dl>
          <div>
            <dt>Número</dt>
            <dd>{vehicle.id === 'TF-001' ? driverDetails.license : 'Sin registrar'}</dd>
          </div>
          <div>
            <dt>Categoría</dt>
            <dd>{vehicle.id === 'TF-001' ? driverDetails.category : 'Sin registrar'}</dd>
          </div>
          <div>
            <dt>Vigente hasta</dt>
            <dd>{vehicle.id === 'TF-001' ? driverDetails.validUntil : 'Sin registrar'}</dd>
          </div>
        </dl>
      </section>
      <section className="driver-profile-card">
        <h2>
          <Truck size={17} />
          Vehículo asignado
        </h2>
        <strong>
          {vehicle.id} · {vehicle.plate}
        </strong>
        <p>{vehicle.model}</p>
      </section>
      <form
        className="driver-profile-card"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            phone: draft.phone.trim(),
          });
        }}
      >
        <h2>
          <UserRound size={17} />
          Datos de contacto
        </h2>
        <label>
          Mi teléfono
          <input
            type="tel"
            autoComplete="tel"
            required
            pattern="[+0-9 ()-]{7,25}"
            title="Ingresa un teléfono de 7 a 25 caracteres"
            value={draft.phone}
            onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
          />
        </label>
        <button type="submit" disabled={!dirty} className="primary-button w-full">
          <Check size={16} />
          Guardar perfil
        </button>
      </form>
    </div>
  );
}
