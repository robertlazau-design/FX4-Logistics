// FX4's starter handbook: standard wording for Daniel to check, change and publish one rule at a
// time from Handbook and sign-offs. Drivers see none of it until a rule is published, and FX4's
// lawyer should read it first. Each rule names its source; check a fact there before changing it.
// Federal rules and common fleet practice only: never a guess about how FX4 runs. Anything only
// FX4 can answer goes in `ask`, shown to the office beside the rule and never published.
// No pay in the portal (Robert, Nov 30, 2026): no pay rates, payday, time off or pay-back rules.

export type StarterRule = {
  id: string;
  title: string;
  points: string[];
  source: string;
  ask?: string[];
};

export const STARTER_HANDBOOK: StarterRule[] = [
  {
    id: 'about',
    title: 'About this handbook',
    points: [
      'These are FX4’s rules for everyone who drives for us. Read each one, then tap “I’ve read this and I agree.”',
      'When FX4 changes a rule, you’ll see what changed and sign the new version.',
      'The law comes first. If a rule here ever seems to clash with a federal or state rule, follow the law and tell Daniel.',
      'This handbook isn’t a contract, and it doesn’t promise work for any length of time.',
      'Questions? Ask Daniel or David.',
    ],
    source: 'Follow the laws where you drive: 49 CFR 392.2. Sign-off on each version: common handbook practice.',
    ask: ['Lawyer: is “isn’t a contract” the right wording for FX4?'],
  },
  {
    id: 'fit',
    title: 'Fit to drive',
    points: [
      'Don’t drive when you’re too tired or sick to drive safely. Stop somewhere safe and call David.',
      'Snow, ice, fog or smoke: slow down. If it gets too dangerous, park somewhere safe until it’s better. That call is yours.',
      'FX4 will never ask you to drive tired, sick or against a safety rule. Federal law protects a driver who refuses.',
      'Keep your DOT medical certification current. It lasts up to 24 months. Book your next exam before it runs out and tell David the date.',
    ],
    source: 'Tired or sick: 49 CFR 392.3. Bad weather: 49 CFR 392.14. Refusing to break a safety rule: 49 U.S.C. 31105. Medical exam every 24 months at most: 49 CFR 391.45.',
  },
  {
    id: 'phones',
    title: 'Phones while driving',
    points: [
      'Never hold your phone while you drive. That includes stopped at a light or in traffic.',
      'No texting, email or portal while you drive. Pull off the road somewhere safe first.',
      'Hands-free calls are OK: the phone mounted within easy reach with your seat belt on, and one touch to call or answer.',
      'Calling 911 or the police in an emergency is always allowed.',
      'FX4 will never ask you to reply while you’re driving.',
    ],
    source: 'Texting: 49 CFR 392.80. Hand-held phones: 49 CFR 392.82.',
  },
  {
    id: 'belts',
    title: 'Seat belts and riders',
    points: [
      'Wear your seat belt whenever the truck moves. Anyone riding with you wears theirs too.',
      'No riders unless FX4 gives you a written OK first. It names the rider, where the ride starts and ends, and when the OK runs out.',
      'No OK is needed to help people after a crash.',
    ],
    source: 'Seat belts: 49 CFR 392.16. Riders: 49 CFR 392.60.',
    ask: ['Who can give a rider OK in writing: only you, or David too?', 'Pets in the truck: allowed? Any rules?'],
  },
  {
    id: 'alcohol-drugs',
    title: 'Alcohol and drugs',
    points: [
      'No alcohol within 4 hours before you go on duty, and none at all while you’re on duty. Don’t keep alcohol in the cab.',
      'No marijuana, on duty or off. Oregon law and medical cards don’t change that for CDL drivers.',
      'On a prescription? Drive only if your doctor knows you drive a truck and says the medicine is safe for it. Tell David about any medicine that could make you drowsy.',
      'FX4 tests the way federal rules require: before you start, at random, after certain crashes, when there’s reason to suspect use, and before and after a return to duty.',
      'Refusing a required test breaks the rules, the same as a failed test.',
      'FX4 checks the federal Drug and Alcohol Clearinghouse before you start and at least once a year. You’ll be asked to OK it.',
    ],
    source:
      'Alcohol: 49 CFR 392.5 and 382.201–382.207. Drugs and prescriptions: 49 CFR 382.213. Tests: 49 CFR 382.301–382.311. Refusals: 49 CFR 382.211. Clearinghouse: 49 CFR 382.701. Marijuana: U.S. DOT notices (still in force in 2026).',
    ask: [
      'Who runs FX4’s testing (a consortium or third-party administrator), and where do drivers go to test?',
      'Lawyer: FX4 also owes drivers a written drug and alcohol policy (49 CFR 382.601). Make sure this rule matches it.',
    ],
  },
  {
    id: 'crash',
    title: 'After a crash',
    points: [
      'Stop and turn on your flashers. Call 911 if anyone is hurt.',
      'Triangles out within 10 minutes.',
      'Call David right away, even for a small crash.',
      'You may need a drug and alcohol test, so stay where David can reach you. No alcohol for 8 hours after a crash, or until you’ve been tested.',
      'Send a crash report in the portal the same day, with photos. The After a crash guide walks you through every step.',
    ],
    source: 'Flashers and triangles: 49 CFR 392.22. No alcohol after a crash: 49 CFR 382.209. Testing after a crash: 49 CFR 382.303.',
    ask: ['What drivers should say at the scene: your insurer’s wording. (The After a crash guide asks for it too.)'],
  },
  {
    id: 'equipment',
    title: 'Inspections, problems and breakdowns',
    points: [
      'Before you drive: read the last report for the truck and trailer, walk the rig, and check the fire extinguisher and triangles.',
      'At the end of the day, write up any problem you found or were told about, for each truck and trailer you drove.',
      'Never drive a truck or trailer that isn’t safe. Report the problem in the portal with photos and call David.',
      'Broken down? Get as far off the road as you can, flashers on, triangles out within 10 minutes. Call David before you OK any repair or tow.',
      'Roadside inspection? Send it in the portal the same day, with a photo of the officer’s report.',
    ],
    source:
      'Safe equipment: 49 CFR 392.7. Emergency gear: 49 CFR 393.95. Daily reports: 49 CFR 396.11 and 396.13. Inspection reports: 49 CFR 396.9(d). Triangles: 49 CFR 392.22. Repairs through dispatch: common fleet practice.',
  },
  {
    id: 'hours',
    title: 'Hours of service and logs',
    points: [
      'Run legal on your ELD every day: 10 hours off before you drive, no driving after hour 14 on duty, at most 11 hours of driving, and a 30-minute break after 8 hours of driving.',
      'Stay inside your weekly limit. David can tell you which one FX4 runs.',
      'Log your time honestly. FX4 will never ask you to change your logs, and federal law protects a driver who reports hours truthfully.',
      'Keep the ELD packet in the cab: how to send your logs to an officer, what to do if the ELD breaks, and 8 days of blank paper logs.',
      'ELD stopped working? Tell David in writing within 24 hours and switch to paper logs.',
      'Send bills of lading, receipts and other trip papers the same day. Federal rules allow 13 days at most.',
    ],
    source: 'Limits: 49 CFR 395.3. Trip papers: 49 CFR 395.11. ELD packet: 49 CFR 395.22(h). ELD malfunctions: 49 CFR 395.34. Honest logs: 49 U.S.C. 31105.',
    ask: ['Weekly limit: 60 hours in 7 days, or 70 in 8? (The Hours of service guide asks too.)'],
  },
  {
    id: 'loads',
    title: 'Loads and tiedowns',
    points: [
      'Check the load and every tiedown before you leave, again within the first 50 miles, then every 3 hours or 150 miles, and whenever your duty status changes.',
      'Use at least the federal minimum number of tiedowns. The Secure the load calculator shows it.',
      'Logs, metal coils and heavy machinery have their own federal rules. Call David before a kind of load you haven’t hauled.',
      'Sealed van? Don’t break the seal unless the shipper, receiver or David says so.',
      'Never take a load with hazmat placards or hazmat papers unless David booked it as hazmat.',
      'Watch the weight: 80,000 lb gross on the interstate unless there’s a permit. Close to the limit? Scale it.',
    ],
    source:
      'Checks: 49 CFR 392.9. Tiedowns: 49 CFR 393.106(d) and 393.110. Special loads: 49 CFR part 393, subpart I. Weight: 23 U.S.C. 127. Hazmat booked through dispatch: common fleet practice.',
    ask: ['Does FX4 ever haul hazmat?'],
  },
  {
    id: 'license',
    title: 'Your license and tickets',
    points: [
      'Convicted of a traffic ticket in any vehicle, even your own car? Tell FX4 in writing within 30 days. Parking tickets don’t count.',
      'Write your name, license number, the date, what it was for, where it happened and whether you were in a truck, then sign it.',
      'License suspended, revoked, canceled or disqualified? Tell FX4 by the end of the next business day.',
    ],
    source: 'Tickets, and what the written notice says: 49 CFR 383.31. Suspensions: 49 CFR 383.33.',
    ask: ['Who gets these notices: you, David, or both? On paper, or a signed photo sent in?'],
  },
  {
    id: 'road',
    title: 'On the road',
    points: [
      'Follow the truck speed limits and traffic laws in every state you drive.',
      'No radar detectors in an FX4 truck, plugged in or not.',
      'Carry chains when the state requires them, and chain up when the signs say so. The Chains and snow guide has the rules.',
    ],
    source: 'Laws where you drive: 49 CFR 392.2. Radar detectors: 49 CFR 392.71. Chains: ODOT.',
  },
  {
    id: 'codes',
    title: 'Lock codes, keys and fuel card',
    points: [
      'Lock codes and the fuel card PIN come from Daniel or David by phone, every time. They’re never in the portal.',
      'Never write a code down, text it or share it, even with another FX4 driver.',
      'Lost a key or the fuel card, or think a code got out? Call David right away.',
      'The fuel card is for FX4 trucks only: diesel and DEF.',
    ],
    source: 'Codes by phone only: FX4’s portal rule. Fuel card for diesel and DEF: common fleet practice.',
    ask: ['Fuel card: diesel and DEF only, or anything else?'],
  },
  {
    id: 'respect',
    title: 'Respect at work',
    points: [
      'Treat shippers, receivers, other drivers and each other with respect. Follow each site’s rules: vest, boots, where to wait.',
      'FX4 doesn’t allow harassment, discrimination or sexual assault, and won’t punish anyone for reporting it in good faith.',
      'FX4’s written policy says who to report it to. You get a copy when you start.',
      'Don’t post photos of customers’ freight, docks or paperwork online.',
    ],
    source: 'Written policy required: ORS 659A.375 (Oregon Workplace Fairness Act). Site rules and photos: common carrier practice.',
    ask: ['Lawyer: write FX4’s full policy. Oregon requires one that names who takes reports and an alternate, and every driver gets a copy.'],
  },
  {
    id: 'leaving',
    title: 'Leaving FX4',
    points: [
      'Turn in your keys, the fuel card, any FX4 gear and your paperwork on your last day.',
      'FX4 switches off your portal sign-in when you leave.',
    ],
    source: 'Common fleet practice. Switching off a phone: the portal’s leaving checklist.',
  },
];

// The whole starter handbook as plain text, to send to FX4's lawyer.
export function starterText(): string {
  const parts = STARTER_HANDBOOK.map((r, i) =>
    [
      `${i + 1}. ${r.title}`,
      ...r.points.map((p) => `   - ${p}`),
      `   Source: ${r.source}`,
      ...(r.ask?.length ? ['   Open questions:', ...r.ask.map((a) => `   * ${a}`)] : []),
    ].join('\n'),
  );
  return [
    'FX4 Logistics: starter driver handbook (draft)',
    'Standard wording from federal rules and common fleet practice, for FX4 and its lawyer to check before drivers sign it.',
    '',
    ...parts.flatMap((p) => [p, '']),
  ].join('\n');
}
