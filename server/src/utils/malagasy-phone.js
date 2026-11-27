import { z } from 'zod';

export const malagasyPhoneSchema = z.preprocess((value) => {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;

  const input = String(value).trim();
  if (!/^[+\d\s().-]+$/.test(input)) return input;

  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('00261')) {
    digits = digits.slice(5);
  } else if (digits.startsWith('261')) {
    digits = digits.slice(3);
  } else if (digits.length === 10 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits.length === 9 ? `+261${digits}` : input;
}, z.string()
  .regex(/^\+261[1-9]\d{8}$/, 'Le numéro doit contenir 9 chiffres après +261.')
  .nullable()
  .optional());
