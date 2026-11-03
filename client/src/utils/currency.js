const ariaryFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export function formatMoney(value) {
  return `${ariaryFormatter.format(Number(value) || 0)} Ar`;
}