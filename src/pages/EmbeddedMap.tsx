import { useState } from 'react';
import GeoFleetMap from '../components/GeoFleetMap';
import { useSimulation } from '../hooks/useSimulation';

export default function EmbeddedMap() {
  const { state, connected } = useSimulation();
  const requested = new URLSearchParams(window.location.search).get('vehicle') || 'TF-001';
  const [selected, setSelected] = useState<string | null>(requested);
  return (
    <main className="embedded-map">
      <GeoFleetMap
        vehicles={state.vehicles.filter((vehicle) => vehicle.id === requested)}
        selected={selected}
        onSelect={setSelected}
      />
      {!connected && (
        <div className="embedded-map-offline">Sin conexión con el coordinador local</div>
      )}
    </main>
  );
}
