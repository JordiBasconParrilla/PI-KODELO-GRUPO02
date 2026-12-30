export const formatoNumero = (numero) => String(Math.round(Number(numero))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
