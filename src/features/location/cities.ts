export const CITIES = ["Santo Domingo (Distrito Nacional)", "Santo Domingo Este", "Santo Domingo Norte", "Santo Domingo Oeste", "Santiago", "Azua", "Baní", "Barahona", "Boca Chica", "Bonao", "Cotuí", "Higüey", "La Romana", "La Vega", "Los Alcarrizos", "Mao", "Moca", "Monte Cristi", "Nagua", "Puerto Plata", "Punta Cana / Bávaro", "Samaná", "San Cristóbal", "San Francisco de Macorís", "San Juan de la Maguana", "San Pedro de Macorís", "Otra localidad"] as const;

// "  los   PRADOS " y "Los Prados" deben contar como el mismo sector.
export const tidySector = (value: string) => value.replace(/\s+/g, " ").trim().slice(0, 40).toLocaleLowerCase("es").replace(/(^|[\s.\-/(])(\p{L})/gu, (_, before, letter) => before + letter.toLocaleUpperCase("es"));
