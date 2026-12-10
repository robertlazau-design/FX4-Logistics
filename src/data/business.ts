// FX4 Logistics contact and carrier details. Change them here and every page picks them up.
// Sources: FMCSA (USDOT, MC, phone, authority, liability) and CarrierSource (safety numbers),
// checked Sept–Nov 2026; everything else is Daniel's answers on the Nov 11, 2026 call and its follow-ups.
// Safety numbers re-checked on FMCSA SAFER on Nov 23, 2026 (24 months to Nov 17, 2026).

// Draft mode: shows the draft banner and any yellow placeholders,
// and keeps search engines out (noindex + robots.txt). Set to false only when every
// <Ph> is replaced with a real answer; the build stops if any are left.
export const DRAFT = false;

export const BUSINESS = {
  name: 'FX4 Logistics Inc.',
  shortName: 'FX4 Logistics',
  phoneDisplay: '(971) 380-0602',
  phoneHref: 'tel:+19713800602',
  street: '23605 NE Halsey St, Ste C',
  city: 'Wood Village',
  region: 'OR',
  zip: '97060',
  usdot: '3783174',
  mc: '1355029',
  authoritySince: '2022',
  liability: '$1,000,000',
  exit: 'I-84 exit 16',
  sister: 'Bridgetown Industries',
  owner: 'Daniel Korotkikh',
  ownerTitle: 'President',
  days: 'Mon–Fri',
  hours: '8 am – 5 pm',
  email: 'dispatch@fx4logistics.com',
  emailHref: 'mailto:dispatch@fx4logistics.com',
  dispatcher: 'David',
  dispatchDisplay: '(503) 320-4703',
  dispatchHref: 'tel:+15033204703',
  reply: 'the same business day',
  cargo: '$250,000',
  fleet: '12',
  fleetText: '12 trucks and trailers',
  fmcsaUrl:
    'https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&query_type=queryCarrierSnapshot&query_param=USDOT&query_string=3783174',
};

// FMCSA data from SAFER, re-checked Nov 23, 2026 (24-month window). Re-check every few months.
export const SAFETY = {
  crashes: '0',
  driverOos: '0',
  inspections: '33',
  trucksOnRecord: '8',
  source: 'Federal FMCSA data (SAFER), 24 months to November 17, 2026.',
  // FMCSA safety rating on SAFER (re-checked Nov 23, 2026): Satisfactory, compliance review,
  // rated April 9, 2024. It's the best rating FMCSA gives; shown on Trucking and About.
  rating: 'Satisfactory',
  ratingNote: 'FMCSA compliance review, April 2024',
};

export const STATES: { name: string; code: string; home?: boolean; confirm?: string }[] = [
  { name: 'Oregon', code: 'OR', home: true },
  { name: 'Washington', code: 'WA' },
  { name: 'California', code: 'CA' },
  { name: 'Idaho', code: 'ID' },
  { name: 'Montana', code: 'MT' },
  { name: 'Utah', code: 'UT' },
  { name: 'Wyoming', code: 'WY' },
  { name: 'Colorado', code: 'CO' },
  { name: 'Nevada', code: 'NV' },
];

// Daniel's top regular lanes (Nov 11 call).
export const LANES = ['Jackson, WY', 'Reno, NV', 'San Francisco, CA', 'Salt Lake City, UT'];

// The warehouse, at the home base (Nov 11 call).
export const WAREHOUSE = {
  street: '23605 NE Halsey St',
  cityLine: 'Wood Village, OR 97060',
  size: '25,000 sq ft',
  doors: '3 dock doors, 4 drive-in doors',
  storage: 'Racked and floor pallet space',
  services: 'Pallet storage, short and long-term, local delivery and cross-docking',
  security: 'Cameras, a fenced yard and an alarm',
  days: 'Mon–Fri',
  hours: '6 am – 10 pm, weekends and after hours on request',
};

// Driver pay and home time (Nov 11 call).
// `hiring` puts the job in Google's job listings (the JobPosting in src/seo.ts). Google's rules
// say a filled job must come down: when FX4 stops hiring, set it to false (and update the
// Driver Jobs page). `posted` is when the job went public: the site launch, Nov 23, 2026.
// `payWeekMin`/`payWeekMax` are the same numbers as `payWeek`, for the job listing.
export const DRIVERS = {
  hiring: true,
  posted: '2026-11-23',
  title: 'Class A CDL truck driver',
  payMile: '$0.80–$0.90 a mile',
  payWeek: '$2,000–$3,000 a week',
  payWeekMin: 2000,
  payWeekMax: 3000,
  home: 'Home on weekends',
};

export const LOCAL_TOWNS = ['Portland', 'Gresham', 'Troutdale', 'Fairview', 'Wood Village'];

export const HAULS = [
  'Lumber & logs',
  'Steel & metal coils',
  'Machinery',
  'Building materials',
  'Construction loads',
  'Utility equipment',
  'General freight',
];

export const SERVICE_OPTIONS = [
  'Trucking (one load)',
  'Trucking (recurring lane)',
  'Warehousing / storage',
  'Trucking and storage',
  'Driver job',
] as const;

export const TRAILERS = ['Flatbed', 'Step deck', 'Dry van', 'Not sure'] as const;
