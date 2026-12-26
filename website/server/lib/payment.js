import { cardHolderError, expiryError } from '../../shared/rules.js'
import { cardBrand, cardNumberError, cvcError, digits } from '../../shared/card.js'
import { checkFields, choice, string } from './http.js'

// Only the brand and the last four digits leave this function.
export function payment(input) {
  const method = choice(input?.method, ['cash', 'card'])
  if (method === 'cash') return { method }
  const number = digits(string(input.number))
  checkFields({
    number: cardNumberError(number),
    holder: cardHolderError(string(input.holder)),
    expiry: expiryError(string(input.expiry)),
    cvc: cvcError(string(input.cvc), number)
  })
  return { method, brand: cardBrand(number), last4: number.slice(-4) }
}
