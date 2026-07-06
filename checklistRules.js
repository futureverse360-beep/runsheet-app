// ============================================================
// CHECKLIST RULES ENGINE
// BASE_ITEMS always get added for a selected occasion.
// CONDITIONAL_RULES only fire when their "test" function returns true
// against the questionnaire answers. Add more rules here any time —
// nothing else in the app needs to change.
// ============================================================

export const BASE_ITEMS = [
  { occasion: 'mehendi', category: 'Vendors', title: 'Book mehendi artist team' },
  { occasion: 'mehendi', category: 'Vendors', title: 'Confirm dhol / live music for the entry' },
  { occasion: 'mehendi', category: 'Décor', title: 'Arrange floor seating and low-table setup' },

  { occasion: 'sangeet', category: 'Production', title: 'Book choreographer for family performances' },
  { occasion: 'sangeet', category: 'Production', title: 'Arrange stage, mic and speaker setup' },

  { occasion: 'wedding', category: 'Vendors', title: 'Finalize priest and ritual sequence' },
  { occasion: 'wedding', category: 'Décor', title: 'Confirm mandap and floral décor' },
  { occasion: 'wedding', category: 'Logistics', title: 'Brief pickup drivers on the guest manifest' },

  { occasion: 'reception', category: 'Guest Experience', title: 'Finalize seating chart' },
  { occasion: 'reception', category: 'Vendors', title: 'Confirm catering headcount with the caterer' },
];

export const CONDITIONAL_RULES = [
  {
    id: 'destination_transport',
    occasion: 'wedding',
    category: 'Logistics',
    title: 'Arrange a destination transport coordinator for guest transfers',
    test: (a) => a.venueType === 'destination',
  },
  {
    id: 'large_guest_transport',
    occasion: 'wedding',
    category: 'Logistics',
    title: 'Book additional shuttle buses for guest pickup',
    test: (a) => Number(a.expectedGuestCount) > 150,
  },
  {
    id: 'outdoor_backup',
    occasion: 'sangeet',
    category: 'Production',
    title: 'Arrange a tent / weather backup plan for the outdoor Sangeet',
    test: (a) => a.venueType === 'outdoor',
  },
  {
    id: 'royal_theme_decor',
    occasion: 'wedding',
    category: 'Décor',
    title: 'Source royal-theme props and heritage décor elements',
    test: (a) => Array.isArray(a.theme) && a.theme.includes('royal'),
  },
  {
    id: 'beach_theme_decor',
    occasion: 'wedding',
    category: 'Décor',
    title: 'Arrange beach-appropriate décor and wind-safe setup',
    test: (a) => Array.isArray(a.theme) && a.theme.includes('beach'),
  },
  {
    id: 'dietary_jain',
    occasion: 'reception',
    category: 'Vendors',
    title: 'Confirm Jain / no onion-garlic meal counts with the caterer',
    test: (a) => Array.isArray(a.dietary) && a.dietary.includes('jain'),
  },
  {
    id: 'dietary_vegan',
    occasion: 'reception',
    category: 'Vendors',
    title: 'Confirm vegan meal counts with the caterer',
    test: (a) => Array.isArray(a.dietary) && a.dietary.includes('vegan'),
  },
  {
    id: 'fireworks_permit',
    occasion: 'wedding',
    category: 'Logistics',
    title: 'Apply for a fireworks / pyrotechnics permit',
    test: (a) => a.fireworks === true,
  },
  {
    id: 'live_band',
    occasion: 'sangeet',
    category: 'Vendors',
    title: 'Book a live band in addition to the DJ',
    test: (a) => a.liveBand === true,
  },
  {
    id: 'kids_zone',
    occasion: 'reception',
    category: 'Guest Experience',
    title: 'Set up a kids activity zone',
    test: (a) => a.hasKids === true,
  },
];

// answers: the questionnaire answers object
// selectedOccasions: array like ['mehendi','wedding','reception']
export function generateChecklist(answers, selectedOccasions) {
  const items = [];

  BASE_ITEMS.forEach((item) => {
    if (selectedOccasions.includes(item.occasion)) {
      items.push({ ...item, source: 'base' });
    }
  });

  CONDITIONAL_RULES.forEach((rule) => {
    if (selectedOccasions.includes(rule.occasion) && rule.test(answers)) {
      items.push({
        occasion: rule.occasion,
        category: rule.category,
        title: rule.title,
        source: 'rule:' + rule.id,
      });
    }
  });

  return items;
}
