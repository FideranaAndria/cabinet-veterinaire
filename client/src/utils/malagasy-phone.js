export function getMadagascarPhoneDigits(value) {
  let digits = String(value ?? '').replace(/\D/g, '');

  if (digits.startsWith('00261')) {
    digits = digits.slice(5);
  } else if (digits.startsWith('261')) {
    digits = digits.slice(3);
  } else if (digits.length === 10 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits.slice(0, 9);
}

export function normalizeMadagascarPhone(value) {
  const digits = getMadagascarPhoneDigits(value);
  return digits.length === 9 ? `+261${digits}` : '';
}
