export type BotData = {
  name: string;
  address: string | null;
  phone: string | null;
  mapsUrl: string | null;
  bookingUrl: string;
  services: { name: string; price: number; minutes: number }[];
};

const has = (text: string, words: string[]) => words.some((word) => text.includes(word));

export function buildReply(message: string, data: BotData) {
  const text = message.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const list = data.services.length
    ? data.services.map((s) => `• ${s.name}: RD$${Number(s.price).toLocaleString("es-DO")} (${s.minutes} min)`).join("\n")
    : "Todavía no hay servicios publicados.";
  const contact = data.phone ? `Puedes llamar al ${data.phone}.` : "Escribe tu consulta y el negocio te contactará.";

  if (has(text, ["persona", "humano", "hablar con", "llamar", "queja", "reclamo"])) return `Este es un asistente automático. ${contact}`;
  if (has(text, ["cancel", "cambiar mi cita", "reprogram"])) return `Para ver o cancelar tu cita usa el enlace privado que recibiste al reservar. ${contact}`;
  if (has(text, ["precio", "cuanto", "servicio", "cuesta", "costo"])) return `Servicios de ${data.name}:\n${list}\n\nReserva aquí: ${data.bookingUrl}`;
  if (has(text, ["donde", "direccion", "ubica", "llegar"])) return [data.address ?? "El negocio no ha publicado su dirección.", data.mapsUrl].filter(Boolean).join("\n");
  if (has(text, ["cita", "reserv", "agendar", "turno", "horario", "disponib", "hora"])) return `Elige servicio, día y hora disponible aquí:\n${data.bookingUrl}`;
  return `¡Hola! Soy el asistente automático de ${data.name}. Escribe:\n• "precios" para ver los servicios\n• "cita" para reservar\n• "dirección" para saber cómo llegar\n• "persona" para hablar con alguien`;
}
