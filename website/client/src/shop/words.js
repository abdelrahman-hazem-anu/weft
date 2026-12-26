// The words and addresses the shared pages (bag, checkout, account) need from this shop.
import config from '../../../shop.config.js';

export default {
  id: config.id, name: config.name, prefix: config.orderPrefix,
  shop: '/clothes', shopLabel: 'See the clothes', path: slug => '/clothes/' + slug,
  kind: (colour, size) => `${colour}, size ${size}`,
  bag: 'Your bag', bagEmpty: 'Nothing in here yet', bagEmptyMore: 'Pieces you add wait here, even after you close the page.',
  thanks: 'Thank you. We are folding it now.',
  signTitle: 'Welcome back', signMore: 'See where your orders are, and find the pieces you saved.',
  joinTitle: 'Make an account', joinMore: 'Your address is filled in at the checkout, and your orders and saved pieces stay in one place.',
  trackTitle: 'Where are my clothes?',
};
