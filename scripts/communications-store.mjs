import { randomUUID } from 'node:crypto';

export function createCommunicationsStore(
  vehicleIds,
  onMessage = () => {},
  initialAssignments = [],
) {
  const conversations = new Map();
  let assignments = new Map(initialAssignments);
  const conversation = (vehicleId) => {
    const key = `${vehicleId}:${assignments.get(vehicleId) || 'unassigned'}`;
    if (!conversations.has(key)) conversations.set(key, []);
    return conversations.get(key);
  };
  return {
    syncVehicles(ids, nextAssignments) {
      vehicleIds = ids;
      assignments = new Map(nextAssignments);
    },
    allowed(identity, vehicleId) {
      if (
        !vehicleIds.includes(vehicleId) ||
        (identity.role !== 'admin' &&
          (identity.vehicleId !== vehicleId || assignments.get(vehicleId) !== identity.id))
      )
        throw new Error('Conversación no disponible para esta identidad');
      return conversation(vehicleId);
    },
    threads(identity) {
      return vehicleIds
        .filter((id) => identity.role === 'admin' || identity.vehicleId === id)
        .map((vehicleId) => {
          const messages = conversation(vehicleId);
          return {
            vehicleId,
            unread: messages.filter((m) => m.sender !== identity.role && !m.readAt).length,
            last: messages.at(-1) ?? null,
          };
        });
    },
    messages(identity, vehicleId) {
      return this.allowed(identity, vehicleId);
    },
    send(identity, input) {
      const messages = this.allowed(identity, input.vehicleId);
      if (!assignments.has(input.vehicleId))
        throw new Error('Asigna un conductor activo antes de enviar mensajes');
      if (
        typeof input.text !== 'string' ||
        !input.text.trim() ||
        input.text.trim().length > 2000 ||
        typeof input.clientId !== 'string' ||
        !/^[\w-]{8,100}$/.test(input.clientId)
      )
        throw new Error('Mensaje inválido (máximo 2000 caracteres)');
      const duplicate = messages.find(
        (m) => m.clientId === input.clientId && m.sender === identity.role,
      );
      if (duplicate) return duplicate;
      if (messages.length >= 2000) throw new Error('Conversación de demostración llena');
      const message = {
        id: randomUUID(),
        clientId: input.clientId,
        vehicleId: input.vehicleId,
        sender: identity.role,
        text: input.text.trim(),
        createdAt: Date.now(),
        readAt: null,
      };
      messages.push(message);
      onMessage(message);
      return message;
    },
    read(identity, input) {
      const messages = this.allowed(identity, input.vehicleId);
      if (
        !Array.isArray(input.ids) ||
        input.ids.length > 2000 ||
        input.ids.some((id) => typeof id !== 'string')
      )
        throw new Error('Confirmación de lectura inválida');
      const ids = new Set(input.ids);
      for (const message of messages)
        if (ids.has(message.id) && message.sender !== identity.role && !message.readAt)
          message.readAt = Date.now();
      return { ok: true };
    },
  };
}
