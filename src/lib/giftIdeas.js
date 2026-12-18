// Gift ideas by budget, shown when someone is stuck on a wishlist or on what to buy. Tiers are the largest price each list suits.
const TIERS = [
  { max: 300, label: 'Under ₹300', ideas: ['A good notebook and gel pens', 'Scented candle or incense set', 'Herbal or flavoured tea sampler', 'Desk plant in a small pot', 'Fridge magnets or a quirky mug', 'Homemade cookies in a nice tin'] },
  { max: 600, label: '₹300 to ₹600', ideas: ['Mini succulent or terrarium kit', 'Coffee beans or filter coffee pack', 'Hardcover journal and bookmark set', 'Board or card game for two', 'Earphone case with a cleaning kit', 'Ceramic mug with a small treat'] },
  { max: 1000, label: '₹600 to ₹1,000', ideas: ['A paperback bestseller and book light', 'Insulated steel bottle', 'Desk organiser or cable box', 'Gourmet snack hamper', 'Aromatherapy diffuser with oils', 'Jigsaw puzzle (500 pieces)'] },
  { max: 2000, label: '₹1,000 to ₹2,000', ideas: ['Wireless mouse or laptop stand', 'Cosy throw blanket or scarf', 'Premium tea or chocolate gift box', 'Portable speaker (basic)', 'Indoor herb-garden kit', 'Photo frame set with a printed photo'] },
  { max: Infinity, label: '₹2,000 and up', ideas: ['Noise-cancelling earbuds', 'Handmade leather wallet or bag', 'Instant-print photo kit', 'Spa or experience voucher', 'Smart plug or desk lamp set', 'A curated book bundle'] },
];

export function ideasFor(budget) {
  return TIERS.find((t) => budget <= t.max) || TIERS[TIERS.length - 1];
}
