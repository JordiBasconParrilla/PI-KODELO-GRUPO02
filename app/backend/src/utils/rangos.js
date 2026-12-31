const RANGOS = [
  [1700, 'Diamante'],
  [1500, 'Platino'],
  [1400, 'Oro II'],
  [1300, 'Oro I'],
  [1200, 'Plata II'],
  [1100, 'Plata I'],
  [1000, 'Bronce II'],
  [0, 'Bronce I'],
];

export function rangoDeElo(elo) {
  return RANGOS.find(([minimo]) => elo >= minimo)?.[1] ?? null;
}
