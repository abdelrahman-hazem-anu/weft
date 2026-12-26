// Body measurements in centimetres for each size. The finder, the table and the product page all read these.
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
export const CHART = {
  women: { chest: [80, 84, 88, 94, 100, 108, 116], waist: [62, 66, 70, 76, 82, 90, 98] },
  men: { chest: [84, 88, 94, 100, 106, 114, 122], waist: [70, 74, 80, 86, 92, 100, 108] },
};
export const spread = (who, part) => [CHART[who][part][0], CHART[who][part].at(-1)];
/** The smallest size whose measurement still covers this many centimetres. */
export const sizeFor = (who, part, cm) => SIZES.find((_, i) => cm <= CHART[who][part][i + 1]) || SIZES.at(-1);
export const range = (who, part, i) => `${CHART[who][part][i]} to ${CHART[who][part][i + 1]}`;

const KEY = 'weft.size';
export const knownSize = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const keepSize = s => { try { localStorage.setItem(KEY, s); } catch { /* private window */ } };
