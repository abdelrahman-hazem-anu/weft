// Everything WEFT sells. The server reads this once, when it builds a new database.
// After that the admin pages are the place to change products, prices and stock.

const all = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
export const sizeOrder = all;

export const categories = [
  { slug: 'coats', name: 'Coats and jackets', blurb: 'The last thing on, the first thing anyone sees.', sort: 1 },
  { slug: 'blazers', name: 'Tailoring', blurb: 'Shoulders, buttons, and nothing you need to explain.', sort: 2 },
  { slug: 'knitwear', name: 'Knitwear', blurb: 'Wool and cotton in loops, from fine to very thick.', sort: 3 },
  { slug: 'sweats', name: 'Sweats', blurb: 'Brushed on the inside. Good on a Sunday.', sort: 4 },
  { slug: 'tops', name: 'Tees and shirts', blurb: 'The layer that touches your skin, so the cotton matters.', sort: 5 },
  { slug: 'trousers', name: 'Trousers and skirts', blurb: 'Cut wide, straight or short.', sort: 6 },
];

// The lists are written in rough numbers. This spreads them, so only a few sizes run low.
const shelf = (n, i) => n > 1 ? n * 2 + i % 2 : n && i % 2 ? 4 : n;

/** `views` says what each extra picture shows. The files are named after the piece: x.webp, x-2.webp, x-3.webp. */
function piece({ stock, colour, hex, views = [], cloth, weight, fit, care, half = null, facts = {}, colours, ...rest }) {
  const list = colours || [{ file: rest.slug, name: colour, hex, stock }];
  return {
    was: null, featured: false, maker: 'WEFT',
    ...rest,
    specs: [{ label: 'Cloth', value: cloth }, ...(weight ? [{ label: 'Weight', value: `${weight} g per square metre` }] : []), { label: 'Fit', value: fit }, ...Object.entries(facts).map(([label, value]) => ({ label, value }))],
    model: { cloth, fit, care, half },
    images: list.flatMap(c => [
      { file: `/pieces/${c.file}.webp`, alt: `${rest.name} in ${c.name.toLowerCase()}, worn`, role: 'main', colour: c.name },
      ...views.map(([role, seen], i) => ({ file: `/pieces/${c.file}-${i + 2}.webp`, alt: `${rest.name} in ${c.name.toLowerCase()}, ${seen}`, role, colour: c.name })),
    ]),
    colours: list.map(c => ({ name: c.name, hex: c.hex, sizes: all.map((size, i) => [size, shelf(c.stock[i], i)]) })),
  };
}
const close = ['detail', 'close up'], whole = ['alt', 'from head to toe'];

export const products = [
  // ------------------------------------------------------------------ Coats and jackets
  piece({
    slug: 'zip-gilet', name: 'Denim gilet', category: 'coats', audience: 'men', price: 3450,
    short: 'Raw denim, a collar that stands up, and one crooked zip.',
    description: 'A sleeveless jacket cut from one wide panel that wraps across the front. The white stitching is there to be seen, and the zip pocket is set at the angle your hand comes in.',
    cloth: 'Raw cotton denim', weight: 410, fit: 'Boxy, ends at the waist', care: ['w30', 'nobleach', 'notumble', 'iron2', 'nodry'], half: 'top', facts: { Closing: 'Hidden snaps' },
    colour: 'Black denim', hex: '#17171c', stock: [2, 5, 7, 6, 3, 1], views: [close], featured: true, popularity: 9, addedDaysAgo: 4,
  }),
  piece({
    slug: 'red-trench', name: 'Red trench', category: 'coats', audience: 'women', price: 5900,
    short: 'You will be easy to find in a crowd.',
    description: 'A double-breasted trench in dense cotton gabardine, with a belt you tie instead of buckle when nobody is looking. Two deep pockets, a back vent and buttons sewn on with a shank.',
    cloth: 'Cotton gabardine', weight: 280, fit: 'Regular, belted', care: ['nowash', 'nobleach', 'notumble', 'iron2', 'dry'], facts: { Closing: 'Buttons and belt' },
    colour: 'Red', hex: '#d3222c', stock: [3, 6, 6, 4, 2, 1], views: [close], featured: true, popularity: 8, addedDaysAgo: 9,
  }),
  piece({
    slug: 'wool-coat', name: 'Car coat', category: 'coats', audience: 'men', price: 6400, was: 7200,
    short: 'Ends above the knee, so you can sit down in it.',
    description: 'A straight coat in brushed wool with a wide collar and a loose belt. The body is lined and the sleeves are lined in something smoother, so a jumper slides in without a fight.',
    cloth: 'Brushed wool blend', weight: 520, fit: 'Straight, room for a jumper', care: ['nowash', 'nobleach', 'notumble', 'iron1', 'dry'], facts: { Closing: 'Three buttons' },
    colour: 'Charcoal', hex: '#3a3638', stock: [1, 4, 6, 6, 4, 2], views: [whole, close], featured: true, popularity: 7, addedDaysAgo: 41,
  }),
  piece({
    slug: 'puffer-black', name: 'Gloss puffer', category: 'coats', audience: 'unisex', price: 4800,
    short: 'Shiny, short and warm as a radiator.',
    description: 'Wide quilted channels filled with recycled down, in a nylon that shines like it has been raining. The hood zips off and the waist pulls in with a cord.',
    cloth: 'Glossed nylon, recycled down', weight: null, fit: 'Short and round', care: ['w30', 'nobleach', 'tumble', 'noiron', 'nodry'], facts: { Closing: 'Two-way zip', Filling: '90% down, 10% feather' },
    colour: 'Black', hex: '#141416', stock: [3, 6, 8, 7, 4, 2], views: [close], popularity: 9, addedDaysAgo: 22,
  }),
  piece({
    slug: 'puffer-white', name: 'Matt puffer', category: 'coats', audience: 'unisex', price: 4600, was: 5300,
    short: 'The same idea with the lights turned down.',
    description: 'A matt shell the colour of chalk with a high collar and a slanted chest pocket. Light enough to roll into its own sleeve.',
    cloth: 'Matt nylon, recycled filling', weight: null, fit: 'Short and round', care: ['w30', 'nobleach', 'tumble', 'noiron', 'nodry'], facts: { Closing: 'Zip', Filling: 'Recycled polyester' },
    colour: 'Chalk', hex: '#d9d6c8', stock: [2, 4, 5, 5, 3, 0], views: [close], popularity: 6, addedDaysAgo: 63,
  }),

  // ------------------------------------------------------------------ Tailoring
  piece({
    slug: 'long-blazer', name: 'Long blazer', category: 'blazers', audience: 'women', price: 4200,
    short: 'Borrowed shoulders, two buttons, pockets that work.',
    description: 'Cut from a men\'s block and then left alone. It falls past the hip, holds its shape with the sleeves pushed up, and has an inside pocket big enough for a phone.',
    cloth: 'Wool twill', weight: 270, fit: 'Oversized', care: ['nowash', 'nobleach', 'notumble', 'iron1', 'dry'], facts: { Closing: 'Two buttons' },
    colour: 'Charcoal', hex: '#2f2e34', stock: [3, 6, 7, 5, 2, 1], views: [close], featured: true, popularity: 8, addedDaysAgo: 13,
  }),
  piece({
    slug: 'grey-blazer', name: 'Grey blazer', category: 'blazers', audience: 'men', price: 3900,
    short: 'Goes with the trousers you already have.',
    description: 'A soft jacket with almost no padding, in a grey that has a little of every other grey in it. Wear it over a tee and nobody will ask where the tie is.',
    cloth: 'Wool and linen', weight: 240, fit: 'Slim', care: ['nowash', 'nobleach', 'notumble', 'iron1', 'dry'], half: 'top', facts: { Closing: 'Two buttons' },
    colour: 'Mid grey', hex: '#8f8f93', stock: [2, 5, 7, 7, 4, 2], views: [whole, close], popularity: 7, addedDaysAgo: 55,
  }),
  piece({
    slug: 'red-crop-blazer', name: 'Cropped dinner jacket', category: 'blazers', audience: 'unisex', price: 5200,
    short: 'For the person who is asked to give the speech.',
    description: 'A short jacket in red wool with a wide black velvet collar. It stops at the waist, so wear it with something high.',
    cloth: 'Wool, velvet collar', weight: 330, fit: 'Cropped and sharp', care: ['nowash', 'nobleach', 'notumble', 'iron1', 'dry'], facts: { Closing: 'Six buttons, all for show' },
    colour: 'Red and black', hex: '#c9202f', stock: [1, 3, 4, 3, 1, 0], views: [close], popularity: 5, addedDaysAgo: 18,
  }),
  piece({
    slug: 'grey-suit', name: 'Double-breasted jacket', category: 'blazers', audience: 'men', price: 4700,
    short: 'Six buttons and a very straight back.',
    description: 'Peaked lapels, a firm shoulder and a cloth heavy enough to hang without creasing. Ask us for the trousers and we will cut them from the same roll.',
    cloth: 'Wool sharkskin', weight: 290, fit: 'Regular', care: ['nowash', 'nobleach', 'notumble', 'iron1', 'dry'], facts: { Closing: 'Six buttons, two in use' },
    colour: 'Light grey', hex: '#b9b9bc', stock: [1, 3, 5, 5, 3, 2], views: [close], popularity: 5, addedDaysAgo: 74,
  }),

  // ------------------------------------------------------------------ Knitwear
  piece({
    slug: 'red-cable', name: 'Red cable jumper', category: 'knitwear', audience: 'women', price: 2650,
    short: 'Every cable crosses by hand. It takes a day and a half.',
    description: 'Thick wool, loose tension and sleeves you can hide your hands in. It grows a little in the first week and then stays where it is.',
    cloth: 'Lambswool, hand knitted', weight: 640, fit: 'Loose, long sleeves', care: ['hand', 'nobleach', 'notumble', 'flat', 'dry'],
    colour: 'Red', hex: '#d62333', stock: [2, 5, 6, 4, 2, 1], views: [close], featured: true, popularity: 9, addedDaysAgo: 7,
  }),
  piece({
    slug: 'roll-neck', name: 'Cable roll neck', category: 'knitwear', audience: 'women', price: 2300,
    short: 'The collar folds twice and stays up.',
    description: 'A quiet cable that only shows when the light comes from the side. Merino, so it does not itch, even on the neck.',
    cloth: 'Merino wool', weight: 380, fit: 'Close, not tight', care: ['hand', 'nobleach', 'notumble', 'flat', 'dry'], half: 'top',
    colour: 'Black', hex: '#1c1b1e', stock: [4, 7, 8, 5, 3, 1], views: [close], popularity: 8, addedDaysAgo: 30,
  }),
  piece({
    slug: 'black-knit', name: 'Fine black crew', category: 'knitwear', audience: 'men', price: 1850,
    short: 'Thin enough for a jacket, good enough without one.',
    description: 'A fine knit with a clean neck and no visible seams on the shoulder. It keeps its black through forty washes, because the yarn is dyed before it is knitted.',
    cloth: 'Cotton and cashmere', weight: 220, fit: 'Close', care: ['w30', 'nobleach', 'notumble', 'flat', 'dry'], half: 'top',
    colour: 'Black', hex: '#17171a', stock: [3, 7, 9, 8, 5, 3], views: [whole, close], popularity: 10, addedDaysAgo: 48,
  }),
  piece({
    slug: 'knit-dress', name: 'Column dress', category: 'knitwear', audience: 'women', price: 3100, was: 3650,
    short: 'One long tube of rib, from chin to calf.',
    description: 'Knitted in the round, so there is no side seam to twist. It stretches when you walk and goes back when you stop.',
    cloth: 'Viscose rib', weight: 330, fit: 'Close, below the knee', care: ['hand', 'nobleach', 'notumble', 'flat', 'dry'],
    colour: 'Black', hex: '#161514', stock: [3, 5, 6, 4, 2, 0], views: [whole, close], popularity: 7, addedDaysAgo: 26,
  }),
  piece({
    slug: 'grey-sweatshirt', name: 'Rib crew', category: 'knitwear', audience: 'men', price: 1950,
    short: 'Heavy ribs, two bands across the chest.',
    description: 'A fisherman\'s rib in thick cotton that gets better the worse you treat it. Push the sleeves up and they will stay up.',
    cloth: 'Heavy cotton rib', weight: 560, fit: 'Relaxed', care: ['w30', 'nobleach', 'notumble', 'flat', 'nodry'],
    colour: 'Stone grey', hex: '#8d8d8d', stock: [2, 5, 7, 6, 4, 2], views: [close], popularity: 6, addedDaysAgo: 82,
  }),

  // ------------------------------------------------------------------ Sweats
  piece({
    slug: 'red-track-top', name: 'Track top', category: 'sweats', audience: 'unisex', price: 1750,
    short: 'White piping down both arms, zipped to the chin.',
    description: 'A light shell with a mesh lining and a collar that stands on its own. It packs down to the size of a loaf of bread.',
    cloth: 'Recycled nylon', weight: 110, fit: 'Loose', care: ['w40', 'nobleach', 'notumble', 'noiron', 'nodry'], facts: { Closing: 'Full zip' },
    colour: 'Red and white', hex: '#c32230', stock: [3, 6, 7, 6, 4, 2], views: [close], featured: true, popularity: 8, addedDaysAgo: 11,
  }),
  piece({
    slug: 'hoodie', name: 'Heavy hoodie', category: 'sweats', audience: 'unisex', price: 1650,
    short: 'Stands up by itself. We tried.',
    description: 'Half a kilo of brushed cotton with a double hood and thick cords. The front pocket is one piece, so your hands meet in the middle.',
    cloth: 'Brushed cotton fleece', weight: 500, fit: 'Oversized', care: ['w30', 'nobleach', 'notumble', 'iron1', 'nodry'],
    colour: 'Faded black', hex: '#403f41', stock: [4, 8, 9, 8, 6, 3], views: [close], popularity: 10, addedDaysAgo: 36,
  }),
  piece({
    slug: 'quarter-zip', name: 'Quarter zip', category: 'sweats', audience: 'men', price: 1550,
    short: 'A sweatshirt with the manners of a shirt.',
    description: 'Soft inside, smooth outside, with a collar that lies flat when the zip is open. The hem sits on the hip and does not ride up.',
    cloth: 'Loopback cotton', weight: 360, fit: 'Relaxed', care: ['w40', 'nobleach', 'tumble', 'iron2', 'nodry'], half: 'top',
    colour: 'White', hex: '#f1f0ee', stock: [2, 5, 8, 7, 5, 2], views: [close], popularity: 7, addedDaysAgo: 20,
  }),
  piece({
    slug: 'stripe-sweatshirt', name: 'Band sweatshirt', category: 'sweats', audience: 'unisex', price: 1450, was: 1800,
    short: 'One red band, straight across.',
    description: 'The band is a separate piece, sewn in with a pale cord on both edges. Washed before we cut it, so it does not shrink on you.',
    cloth: 'Washed cotton fleece', weight: 340, fit: 'Regular', care: ['w40', 'nobleach', 'tumble', 'iron2', 'nodry'],
    colour: 'Charcoal and red', hex: '#3b3b3d', stock: [2, 3, 5, 4, 1, 0], views: [close], popularity: 5, addedDaysAgo: 96,
  }),
  piece({
    slug: 'joggers', name: 'Joggers', category: 'sweats', audience: 'women', price: 1250,
    short: 'Grey marl, high waist, ribbed ankles.',
    description: 'The classic, cut a little higher at the waist and a little narrower at the ankle. Two side pockets that do not gape.',
    cloth: 'Loopback cotton', weight: 320, fit: 'Regular, high waist', care: ['w40', 'nobleach', 'tumble', 'iron2', 'nodry'], half: 'bottom',
    colour: 'Grey marl', hex: '#b7b8bd', stock: [5, 8, 8, 6, 4, 2], views: [whole], popularity: 8, addedDaysAgo: 58,
  }),

  // ------------------------------------------------------------------ Tees and shirts
  piece({
    slug: 'white-shirt', name: 'White shirt', category: 'tops', audience: 'men', price: 1450,
    short: 'The one you iron on Saturday and wear on Sunday.',
    description: 'Two-ply cotton poplin with a collar that has a spine. The tail is curved, so it looks right tucked in or not.',
    cloth: 'Cotton poplin', weight: 120, fit: 'Regular', care: ['w40', 'nobleach', 'notumble', 'iron3', 'dry'], half: 'top', facts: { Closing: 'Mother-of-pearl buttons' },
    colour: 'White', hex: '#f6f6f6', stock: [3, 7, 9, 9, 6, 3], views: [close], featured: true, popularity: 9, addedDaysAgo: 66,
  }),
  piece({
    slug: 'big-tee', name: 'Big tee', category: 'tops', audience: 'unisex', price: 690,
    short: 'Heavy cotton with sleeves to the elbow.',
    description: 'Cut wide and long on purpose. The neck is narrow and doubled, so it does not turn into a boat neck by the summer.',
    cloth: 'Heavy cotton jersey', weight: 240, fit: 'Oversized', care: ['w40', 'nobleach', 'tumble', 'iron2', 'nodry'],
    colours: [{ file: 'big-tee-black', name: 'Black', hex: '#1a1a1c', stock: [6, 9, 9, 9, 7, 4] }, { file: 'big-tee-white', name: 'White', hex: '#f5f5f5', stock: [5, 8, 9, 7, 5, 1] }],
    views: [close], popularity: 10, addedDaysAgo: 88,
  }),
  piece({
    slug: 'red-tee', name: 'Red tee', category: 'tops', audience: 'women', price: 620,
    short: 'Short, soft and very red.',
    description: 'A light jersey that ends at the top of your trousers. The red is dyed twice, so it fades evenly instead of going pink at the seams.',
    cloth: 'Combed cotton jersey', weight: 160, fit: 'Short, regular', care: ['w30', 'nobleach', 'notumble', 'iron2', 'nodry'],
    colour: 'Red', hex: '#dc2b2a', stock: [5, 8, 9, 6, 3, 1], views: [['detail', 'from behind']], popularity: 7, addedDaysAgo: 15,
  }),
  piece({
    slug: 'stripe-tee', name: 'Stripe tee', category: 'tops', audience: 'women', price: 780,
    short: 'Wide shoulders, short sleeves, black lines.',
    description: 'The stripes run straight through the shoulder seam, which is the hard part. Washed linen and cotton, cool in August.',
    cloth: 'Cotton and linen', weight: 170, fit: 'Boxy', care: ['w30', 'nobleach', 'notumble', 'iron2', 'nodry'],
    colour: 'White and black', hex: '#e9e6df', stock: [4, 7, 7, 5, 3, 2], views: [close], popularity: 6, addedDaysAgo: 44,
  }),
  piece({
    slug: 'henley', name: 'Henley', category: 'tops', audience: 'men', price: 890,
    short: 'Three buttons. Undo one.',
    description: 'A fine rib with a buttoned neck, long sleeves and soft cuffs. It is an undershirt that was promoted.',
    cloth: 'Cotton rib', weight: 210, fit: 'Close', care: ['w40', 'nobleach', 'tumble', 'iron2', 'nodry'],
    colour: 'Navy black', hex: '#1b1c26', stock: [2, 5, 8, 7, 4, 2], views: [close], popularity: 6, addedDaysAgo: 71,
  }),

  // ------------------------------------------------------------------ Trousers and skirts
  piece({
    slug: 'dark-jeans', name: 'Straight jeans', category: 'trousers', audience: 'unisex', price: 1890,
    short: 'Dark, washed once, straight from hip to hem.',
    description: 'Thirteen-ounce denim with no stretch in it. They are stiff for a week and then they are yours.',
    cloth: 'Rigid denim', weight: 440, fit: 'Straight', care: ['w30', 'nobleach', 'notumble', 'iron3', 'nodry'], half: 'bottom', facts: { Closing: 'Zip and button' },
    colour: 'Dark blue', hex: '#22384a', stock: [3, 7, 9, 8, 5, 2], views: [close], featured: true, popularity: 9, addedDaysAgo: 33,
  }),
  piece({
    slug: 'wide-trousers', name: 'Wide trousers', category: 'trousers', audience: 'women', price: 1690,
    short: 'They move half a second after you do.',
    description: 'A heavy crepe that swings, with an elastic back you cannot see from the front. Long enough for a heel, easy to take up for a flat shoe.',
    cloth: 'Viscose crepe', weight: 250, fit: 'Wide, high waist', care: ['w30', 'nobleach', 'notumble', 'iron1', 'dry'], half: 'bottom',
    colour: 'Black', hex: '#1d1c20', stock: [4, 7, 8, 6, 3, 1], views: [whole], popularity: 8, addedDaysAgo: 10,
  }),
  piece({
    slug: 'cargo', name: 'Cargo trousers', category: 'trousers', audience: 'women', price: 1590,
    short: 'Six pockets and a drawstring waist.',
    description: 'Light cotton twill with flat pockets on the leg, so they do not fill with air. The ankle pulls in with a hidden elastic.',
    cloth: 'Cotton twill', weight: 200, fit: 'Relaxed', care: ['w40', 'nobleach', 'tumble', 'iron2', 'nodry'], half: 'bottom',
    colour: 'White', hex: '#eeeeea', stock: [3, 6, 6, 4, 2, 0], views: [close], popularity: 6, addedDaysAgo: 28,
  }),
  piece({
    slug: 'palm-trousers', name: 'Palm trousers', category: 'trousers', audience: 'women', price: 1490, was: 1850,
    short: 'A whole garden, printed on something thin.',
    description: 'A loose trouser in printed viscose with a flat front. The leaves are large, so no two pairs come out of the cutting room the same.',
    cloth: 'Printed viscose', weight: 130, fit: 'Loose', care: ['w30', 'nobleach', 'notumble', 'iron1', 'nodry'], half: 'bottom',
    colour: 'Rust and white', hex: '#b5452f', stock: [2, 4, 5, 3, 1, 1], views: [close], popularity: 5, addedDaysAgo: 52,
  }),
  piece({
    slug: 'slate-trousers', name: 'Slate pleats', category: 'trousers', audience: 'women', price: 1950,
    short: 'Two deep pleats and a leg with room in it.',
    description: 'High at the waist, wide at the thigh, narrower at the ankle. The pleats are pressed in and stitched for the first five centimetres.',
    cloth: 'Wool blend', weight: 230, fit: 'Tapered, high waist', care: ['nowash', 'nobleach', 'notumble', 'iron1', 'dry'],
    colour: 'Slate', hex: '#4c4b58', stock: [2, 5, 6, 5, 2, 1], views: [whole], popularity: 6, addedDaysAgo: 17,
  }),
  piece({
    slug: 'check-trousers', name: 'Check trousers', category: 'trousers', audience: 'men', price: 1790,
    short: 'A check so small it looks grey from across the street.',
    description: 'A slim trouser with a clean front and a cuff at the ankle. The cloth has a little stretch, which nobody needs to know.',
    cloth: 'Wool and cotton check', weight: 240, fit: 'Slim', care: ['w30', 'nobleach', 'notumble', 'iron2', 'dry'],
    colour: 'Grey check', hex: '#9a999d', stock: [1, 4, 6, 6, 4, 2], views: [whole], popularity: 5, addedDaysAgo: 60,
  }),
  piece({
    slug: 'button-skirt', name: 'Button skirt', category: 'trousers', audience: 'women', price: 1150,
    short: 'Four buttons and a raw hem.',
    description: 'White denim with a slanted front and a hem we cut and left. It frays for two washes and then stops.',
    cloth: 'White cotton denim', weight: 380, fit: 'Short, regular', care: ['w40', 'nobleach', 'notumble', 'iron3', 'nodry'], half: 'bottom', facts: { Closing: 'Four buttons' },
    colour: 'White', hex: '#f3f2ef', stock: [4, 6, 5, 3, 1, 1], views: [close], popularity: 6, addedDaysAgo: 24,
  }),
];

/** Small things we can do to a piece before it leaves. One choice from each group. */
export const extras = [
  { slug: 'initials', group: 'Red thread', name: 'Your initials', detail: 'Stitched by hand inside, where only you see them.', price: 180, needs: 'text', category: null, sort: 1 },
  { slug: 'hem', group: 'Length', name: 'Hemmed for you', detail: 'Write the inside leg in centimetres.', price: 120, needs: 'text', category: 'trousers', sort: 2 },
  { slug: 'wool-comb', group: 'Care', name: 'Wool comb', detail: 'Cedar. Takes the bobbles off.', price: 220, needs: 'none', category: 'knitwear', sort: 3 },
  { slug: 'coat-hanger', group: 'Care', name: 'Wide wooden hanger', detail: 'Keeps the shoulders where they are.', price: 160, needs: 'none', category: 'coats', sort: 4 },
  { slug: 'blazer-hanger', group: 'Care', name: 'Wide wooden hanger', detail: 'Keeps the shoulders where they are.', price: 160, needs: 'none', category: 'blazers', sort: 5 },
  { slug: 'gift-note', group: 'Gift', name: 'Tied with red thread', detail: 'Grey paper, your words on the tag.', price: 90, needs: 'text', category: null, sort: 6 },
];

export const promos = [
  { code: 'THREAD10', kind: 'percent', value: 10, min_subtotal: 0, startsDaysAgo: 90, endsInDays: 60, max_uses: null, once_per_customer: false, note: '10% off everything' },
  { code: 'FIRSTSTITCH', kind: 'fixed', value: 200, min_subtotal: 1500, startsDaysAgo: 60, endsInDays: 90, max_uses: 200, once_per_customer: true, note: 'EGP 200 off your first order' },
  { code: 'DOORSTEP', kind: 'delivery', value: 0, min_subtotal: 1200, startsDaysAgo: 30, endsInDays: 30, max_uses: null, once_per_customer: false, note: 'Free delivery' },
  { code: 'LINEN25', kind: 'percent', value: 25, min_subtotal: 0, startsDaysAgo: 200, endsInDays: -60, max_uses: null, once_per_customer: false, note: '25% off, summer only' },
  { code: 'NEWYEAR', kind: 'percent', value: 15, min_subtotal: 3000, startsDaysAgo: -7, endsInDays: 21, max_uses: 150, once_per_customer: true, note: '15% off for the new year' },
];

// The sample team, for trying the shop. Their passwords are not in the code: see server/lib/logins.js.
export const staff = [
  { first_name: 'Salma', last_name: 'Naguib', email: 'owner@weft.test', role: 'owner' },
  { first_name: 'Omar', last_name: 'Shawky', email: 'manager@weft.test', role: 'manager' },
  { first_name: 'Laila', last_name: 'Hosny', email: 'staff@weft.test', role: 'staff' },
];
export const sampleNotes = { hem: ['74', '76', '78', '80', '82'], initials: ['N. F.', 'K. A.', 'M. S.', 'Y. H.', 'R. T.'], 'gift-note': ['Happy birthday', 'For you, from all of us', 'Congratulations'] };
export const extraShare = .2;                  // how often a made-up order line has an add-on

export const settings = { deliveryFee: 75, freeDeliveryFrom: 3000, announcement: 'Free delivery across Egypt from EGP 3,000' };
