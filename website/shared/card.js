// Bank card checks used by the checkout form and by the server. Nothing here is ever stored.
export const digits = raw => String(raw ?? '').replace(/[\s-]/g, '');

export function cardBrand(raw) {
  const number = digits(raw);
  if (/^3[47]/.test(number)) return 'American Express';
  if (/^4/.test(number)) return 'Visa';
  const prefix = Number(number.slice(0, 4));
  if (/^5[1-5]/.test(number) || (prefix >= 2221 && prefix <= 2720)) return 'Mastercard';
  if (/^(5078|5081|603\d|6040|639\d)/.test(number)) return 'Meeza';
  return '';
}

/** The last digit of a real card number is worked out from the others (Luhn), so typing slips show up. */
function addsUp(number) {
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    const n = Number(number[i]) * ((number.length - i) % 2 ? 1 : 2);
    sum += n > 9 ? n - 9 : n;
  }
  return sum % 10 === 0;
}

export function cardNumberError(raw) {
  const number = digits(raw), brand = cardBrand(number);
  if (!number) return 'Enter the card number.';
  if (!/^\d+$/.test(number)) return 'A card number only has digits.';
  if (!brand) return 'We take Visa, Mastercard, Meeza and American Express.';
  if (number.length !== (brand === 'American Express' ? 15 : 16)) return `A ${brand} number has ${brand === 'American Express' ? 15 : 16} digits.`;
  return addsUp(number) ? '' : 'Check the card number, one digit looks wrong.';
}
export function cvcError(raw, number) {
  const long = cardBrand(number) === 'American Express' ? 4 : 3;
  return new RegExp(`^\\d{${long}}$`).test(String(raw ?? '').trim()) ? '' : `Enter the ${long} digits of the security code.`;
}
