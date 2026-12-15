import { validateHardwarePacket } from '../src/data/hardware.ts';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function createHardwareStore({ dataDir = null } = {}) {
  const file = dataDir ? join(dataDir, 'hardware.json') : null;
  const saved = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  let device = saved?.device ?? null;
  const retiredBoots = new Set(saved?.retiredBoots ?? []);
  let highestSOS = saved?.highestSOS ?? 0;
  let incidents = saved?.incidents ?? [];
  function persist(nextDevice, nextHighest, nextBoots, nextIncidents) {
    if (!file) return;
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(
      `${file}.tmp`,
      JSON.stringify({
        device: nextDevice,
        highestSOS: nextHighest,
        retiredBoots: [...nextBoots],
        incidents: nextIncidents,
      }),
      { mode: 0o600 },
    );
    renameSync(`${file}.tmp`, file);
  }
  return {
    receive(input, now = Date.now()) {
      const p = validateHardwarePacket(input);
      if (retiredBoots.has(p.boot)) return { accepted: false, reason: 'Arranque anterior' };
      if (device?.boot === p.boot && p.seq <= device.seq)
        return { accepted: true, duplicate: true, boot: p.boot, seq: p.seq };
      if (device?.boot === p.boot && p.sosCount < device.sosCount)
        throw new Error('Contador SOS regresivo');
      const nextBoots = new Set(retiredBoots);
      if (device && device.boot !== p.boot) {
        nextBoots.add(device.boot);
        if (nextBoots.size > 64) nextBoots.delete(nextBoots.values().next().value);
      }
      const newSOS = p.sosPending && p.sosCount > highestSOS;
      let position = device?.position ?? null;
      const observedAt = now - p.gpsAgeMs - p.sampleAgeMs;
      if (p.fix && (!position || observedAt >= position.observedAt))
        position = { lat: p.lat, lng: p.lng, observedAt };
      const nextDevice = {
        ...p,
        receivedAt: now,
        position,
        lastSOSAt: newSOS ? now : (device?.lastSOSAt ?? null),
      };
      const newIncidents = [];
      if (newSOS) {
        // On the first packet we only know the latest pending SOS. Once a
        // baseline exists, every counter increment represents a separate press.
        const first = device ? highestSOS + 1 : p.sosCount;
        for (let counter = first; counter <= p.sosCount; counter++) {
          newIncidents.push({
            id: `hw-${p.id}-${counter}`,
            counter,
            timestamp: now,
            link: p.link,
            position: position ? [position.lat, position.lng] : null,
          });
        }
      }
      const nextIncidents = [...incidents, ...newIncidents];
      const nextHighest = Math.max(highestSOS, p.sosCount);
      // Persist before acknowledging: a failed write must remain retryable.
      persist(nextDevice, nextHighest, nextBoots, nextIncidents);
      device = nextDevice;
      highestSOS = nextHighest;
      incidents = nextIncidents;
      retiredBoots.clear();
      for (const boot of nextBoots) retiredBoots.add(boot);
      return { accepted: true, duplicate: false, boot: p.boot, seq: p.seq, newSOS };
    },
    history() {
      return structuredClone(incidents);
    },
    syncAlerts(alerts) {
      const next = incidents.map((record) => {
        const alert = alerts.find((item) => item.id === record.id);
        return alert
          ? {
              ...record,
              acknowledgedAt: alert.acknowledgedAt,
              acknowledgedBy: alert.acknowledgedBy,
              resolvedAt: alert.resolvedAt,
            }
          : record;
      });
      persist(device, highestSOS, retiredBoots, next);
      incidents = next;
    },
    snapshot(now = Date.now()) {
      return {
        serverTime: now,
        devices: device
          ? [
              {
                ...device,
                position: device.position ? { ...device.position } : null,
                online: now - device.receivedAt <= 20000,
                gpsFresh: !!device.position && now - device.position.observedAt <= 15000,
              },
            ]
          : [],
      };
    },
  };
}
