export type RegionLevel = "country" | "state" | "municipality";

export interface RegionProfile {
  id: string;
  name: string;
  shortName: string;
  abbr?: string;
  fips?: string;
  stateFips?: string;
  level: RegionLevel;
  parentId: string | null;
  countryCode: string;
  populationLabel: string;
  /** Median adult comfortable reading grade (50th percentile). */
  medianGrade: number;
  /** Standard deviation in grade-level equivalents across local adults. */
  stdDevGrade: number;
  /** Share of adults at or below PIAAC Level 1 (~6th grade reading comfort). */
  lowLiteracyShare: number;
  /** Share of adults 25+ holding a bachelor's degree or higher. */
  bachelorsPlusShare: number;
  /** Concise factual context for editorial calibration. */
  contextNote: string;
  keywords: string[];
  usTile?: { col: number; row: number };
}

export const STATE_FIPS_TO_ID: Record<string, string> = {
  "01": "us-al", "02": "us-ak", "04": "us-az", "05": "us-ar", "06": "us-ca",
  "08": "us-co", "09": "us-ct", "10": "us-de", "11": "us-dc", "12": "us-fl",
  "13": "us-ga", "15": "us-hi", "16": "us-id", "17": "us-il", "18": "us-in",
  "19": "us-ia", "20": "us-ks", "21": "us-ky", "22": "us-la", "23": "us-me",
  "24": "us-md", "25": "us-ma", "26": "us-mi", "27": "us-mn", "28": "us-ms",
  "29": "us-mo", "30": "us-mt", "31": "us-ne", "32": "us-nv", "33": "us-nh",
  "34": "us-nj", "35": "us-nm", "36": "us-ny", "37": "us-nc", "38": "us-nd",
  "39": "us-oh", "40": "us-ok", "41": "us-or", "42": "us-pa", "44": "us-ri",
  "45": "us-sc", "46": "us-sd", "47": "us-tn", "48": "us-tx", "49": "us-ut",
  "50": "us-vt", "51": "us-va", "53": "us-wa", "54": "us-wv", "55": "us-wi",
  "56": "us-wy",
};

export const STATE_ID_TO_FIPS: Record<string, string> = Object.fromEntries(
  Object.entries(STATE_FIPS_TO_ID).map(([fips, id]) => [id, fips])
);

export const REGIONS: RegionProfile[] = [
  // Countries
  {
    id: "us",
    name: "United States",
    shortName: "United States",
    abbr: "US",
    level: "country",
    parentId: null,
    countryCode: "US",
    populationLabel: "334.9M",
    medianGrade: 8.2,
    stdDevGrade: 2.8,
    lowLiteracyShare: 21,
    bachelorsPlusShare: 35,
    contextNote:
      "Broad national readership spanning urban professionals, suburban families, and rural trades; over half of adults prefer 7th-to-8th grade prose for civic and consumer decisions.",
    keywords: ["usa", "america", "national", "federal"],
  },
  {
    id: "ca",
    name: "Canada",
    shortName: "Canada",
    abbr: "CA",
    level: "country",
    parentId: null,
    countryCode: "CA",
    populationLabel: "40.1M",
    medianGrade: 8.6,
    stdDevGrade: 2.7,
    lowLiteracyShare: 17,
    bachelorsPlusShare: 38,
    contextNote:
      "High post-secondary attainment paired with substantial immigrant and bilingual households; direct plain English outperforms bureaucratic phrasing.",
    keywords: ["canadian", "national"],
  },
  {
    id: "uk",
    name: "United Kingdom",
    shortName: "United Kingdom",
    abbr: "UK",
    level: "country",
    parentId: null,
    countryCode: "GB",
    populationLabel: "67.6M",
    medianGrade: 8.5,
    stdDevGrade: 2.6,
    lowLiteracyShare: 16,
    bachelorsPlusShare: 36,
    contextNote:
      "GOV.UK plain-language standards target roughly a 9-year-old to 11-year-old reading age for universal public reach.",
    keywords: ["britain", "england", "scotland", "wales", "gb"],
  },
  {
    id: "au",
    name: "Australia",
    shortName: "Australia",
    abbr: "AU",
    level: "country",
    parentId: null,
    countryCode: "AU",
    populationLabel: "26.6M",
    medianGrade: 8.7,
    stdDevGrade: 2.6,
    lowLiteracyShare: 15,
    bachelorsPlusShare: 37,
    contextNote:
      "Compulsory voting makes universal readability critical in political copy; readers favor direct language over corporate or policy jargon.",
    keywords: ["aussie", "national"],
  },

  // All 50 US States + DC (with standard 11x8 geographic tile-map coordinates)
  { id: "us-ak", name: "Alaska", shortName: "Alaska", abbr: "AK", level: "state", parentId: "us", countryCode: "US", populationLabel: "733K", medianGrade: 8.6, stdDevGrade: 2.5, lowLiteracyShare: 15, bachelorsPlusShare: 31, contextNote: "Urban Anchorage hub alongside remote rural communities; direct, practical prose travels best.", keywords: ["ak"], usTile: { col: 0, row: 0 } },
  { id: "us-me", name: "Maine", shortName: "Maine", abbr: "ME", level: "state", parentId: "us", countryCode: "US", populationLabel: "1.4M", medianGrade: 8.9, stdDevGrade: 2.3, lowLiteracyShare: 13, bachelorsPlusShare: 35, contextNote: "Older, civically active rural and coastal readership favoring plain, grounded language.", keywords: ["me"], usTile: { col: 10, row: 0 } },

  { id: "us-vt", name: "Vermont", shortName: "Vermont", abbr: "VT", level: "state", parentId: "us", countryCode: "US", populationLabel: "647K", medianGrade: 9.3, stdDevGrade: 2.3, lowLiteracyShare: 11, bachelorsPlusShare: 42, contextNote: "High civic literacy and town-meeting engagement; concise, factual prose resonates.", keywords: ["vt"], usTile: { col: 9, row: 1 } },
  { id: "us-nh", name: "New Hampshire", shortName: "New Hampshire", abbr: "NH", level: "state", parentId: "us", countryCode: "US", populationLabel: "1.4M", medianGrade: 9.4, stdDevGrade: 2.3, lowLiteracyShare: 11, bachelorsPlusShare: 40, contextNote: "Independent-minded primary electorate that rewards specifics and dislikes fluff.", keywords: ["nh"], usTile: { col: 10, row: 1 } },

  { id: "us-wa", name: "Washington", shortName: "Washington", abbr: "WA", level: "state", parentId: "us", countryCode: "US", populationLabel: "7.8M", medianGrade: 8.9, stdDevGrade: 2.5, lowLiteracyShare: 14, bachelorsPlusShare: 39, contextNote: "Puget Sound tech and maritime economy paired with agricultural Eastern Washington counties.", keywords: ["wa", "pacific northwest"], usTile: { col: 0, row: 2 } },
  { id: "us-id", name: "Idaho", shortName: "Idaho", abbr: "ID", level: "state", parentId: "us", countryCode: "US", populationLabel: "2.0M", medianGrade: 8.5, stdDevGrade: 2.4, lowLiteracyShare: 15, bachelorsPlusShare: 30, contextNote: "Fast-growing Boise suburbs alongside agricultural valleys; plain, concrete framing lands cleanly.", keywords: ["id"], usTile: { col: 1, row: 2 } },
  { id: "us-mt", name: "Montana", shortName: "Montana", abbr: "MT", level: "state", parentId: "us", countryCode: "US", populationLabel: "1.1M", medianGrade: 8.8, stdDevGrade: 2.3, lowLiteracyShare: 13, bachelorsPlusShare: 34, contextNote: "Independent rural and small-city voters who favor straightforward everyday speech.", keywords: ["mt"], usTile: { col: 2, row: 2 } },
  { id: "us-nd", name: "North Dakota", shortName: "North Dakota", abbr: "ND", level: "state", parentId: "us", countryCode: "US", populationLabel: "784K", medianGrade: 8.9, stdDevGrade: 2.2, lowLiteracyShare: 12, bachelorsPlusShare: 32, contextNote: "High baseline literacy across agricultural and energy counties.", keywords: ["nd"], usTile: { col: 3, row: 2 } },
  { id: "us-mn", name: "Minnesota", shortName: "Minnesota", abbr: "MN", level: "state", parentId: "us", countryCode: "US", populationLabel: "5.7M", medianGrade: 9.1, stdDevGrade: 2.3, lowLiteracyShare: 12, bachelorsPlusShare: 39, contextNote: "High baseline reading fluency and high voter turnout; readers appreciate specific numbers.", keywords: ["mn", "midwest"], usTile: { col: 4, row: 2 } },
  { id: "us-wi", name: "Wisconsin", shortName: "Wisconsin", abbr: "WI", level: "state", parentId: "us", countryCode: "US", populationLabel: "5.9M", medianGrade: 8.8, stdDevGrade: 2.4, lowLiteracyShare: 14, bachelorsPlusShare: 33, contextNote: "Tightly grouped reading distribution with high civic engagement across urban and rural counties.", keywords: ["wi", "swing", "midwest"], usTile: { col: 5, row: 2 } },
  { id: "us-mi", name: "Michigan", shortName: "Michigan", abbr: "MI", level: "state", parentId: "us", countryCode: "US", populationLabel: "10.0M", medianGrade: 8.3, stdDevGrade: 2.7, lowLiteracyShare: 19, bachelorsPlusShare: 32, contextNote: "Manufacturing, university towns, and rural northern districts reward grounded, kitchen-table phrasing.", keywords: ["mi", "swing", "midwest"], usTile: { col: 6, row: 2 } },
  { id: "us-ny", name: "New York", shortName: "New York", abbr: "NY", level: "state", parentId: "us", countryCode: "US", populationLabel: "19.6M", medianGrade: 8.1, stdDevGrade: 3.0, lowLiteracyShare: 25, bachelorsPlusShare: 39, contextNote: "Dense multilingual NYC boroughs plus upstate post-industrial and rural counties reward clear, jargon-free claims.", keywords: ["ny", "northeast"], usTile: { col: 8, row: 2 } },
  { id: "us-ma", name: "Massachusetts", shortName: "Massachusetts", abbr: "MA", level: "state", parentId: "us", countryCode: "US", populationLabel: "7.0M", medianGrade: 9.3, stdDevGrade: 2.6, lowLiteracyShare: 14, bachelorsPlusShare: 46, contextNote: "Highest average adult literacy in the US, yet Gateway Cities still need accessible 7th-to-8th grade copy.", keywords: ["ma", "new england"], usTile: { col: 9, row: 2 } },
  { id: "us-ri", name: "Rhode Island", shortName: "Rhode Island", abbr: "RI", level: "state", parentId: "us", countryCode: "US", populationLabel: "1.1M", medianGrade: 8.4, stdDevGrade: 2.7, lowLiteracyShare: 19, bachelorsPlusShare: 36, contextNote: "Compact urban-suburban state with significant multilingual communities in Providence and Pawtucket.", keywords: ["ri"], usTile: { col: 10, row: 2 } },

  { id: "us-or", name: "Oregon", shortName: "Oregon", abbr: "OR", level: "state", parentId: "us", countryCode: "US", populationLabel: "4.2M", medianGrade: 8.9, stdDevGrade: 2.5, lowLiteracyShare: 14, bachelorsPlusShare: 36, contextNote: "Vote-by-mail electorate reads voter pamphlets closely; clear plain language stands out.", keywords: ["or"], usTile: { col: 0, row: 3 } },
  { id: "us-nv", name: "Nevada", shortName: "Nevada", abbr: "NV", level: "state", parentId: "us", countryCode: "US", populationLabel: "3.2M", medianGrade: 7.7, stdDevGrade: 2.8, lowLiteracyShare: 25, bachelorsPlusShare: 27, contextNote: "Hospitality workforce and multilingual Clark County electorate reward short, direct sentences.", keywords: ["nv", "swing"], usTile: { col: 1, row: 3 } },
  { id: "us-wy", name: "Wyoming", shortName: "Wyoming", abbr: "WY", level: "state", parentId: "us", countryCode: "US", populationLabel: "584K", medianGrade: 8.6, stdDevGrade: 2.3, lowLiteracyShare: 13, bachelorsPlusShare: 29, contextNote: "Rural energy and ranching electorate favoring plain, unvarnished phrasing.", keywords: ["wy"], usTile: { col: 2, row: 3 } },
  { id: "us-sd", name: "South Dakota", shortName: "South Dakota", abbr: "SD", level: "state", parentId: "us", countryCode: "US", populationLabel: "919K", medianGrade: 8.7, stdDevGrade: 2.3, lowLiteracyShare: 14, bachelorsPlusShare: 31, contextNote: "Practical Plains readership where concise dollar-and-time language wins trust.", keywords: ["sd"], usTile: { col: 3, row: 3 } },
  { id: "us-ia", name: "Iowa", shortName: "Iowa", abbr: "IA", level: "state", parentId: "us", countryCode: "US", populationLabel: "3.2M", medianGrade: 8.8, stdDevGrade: 2.3, lowLiteracyShare: 13, bachelorsPlusShare: 30, contextNote: "Engaged small-town and suburban electorate accustomed to direct retail politics.", keywords: ["ia"], usTile: { col: 4, row: 3 } },
  { id: "us-il", name: "Illinois", shortName: "Illinois", abbr: "IL", level: "state", parentId: "us", countryCode: "US", populationLabel: "12.5M", medianGrade: 8.4, stdDevGrade: 2.7, lowLiteracyShare: 19, bachelorsPlusShare: 37, contextNote: "Chicago metro diversity balanced against downstate agricultural and mid-sized industrial communities.", keywords: ["il", "midwest"], usTile: { col: 5, row: 3 } },
  { id: "us-in", name: "Indiana", shortName: "Indiana", abbr: "IN", level: "state", parentId: "us", countryCode: "US", populationLabel: "6.9M", medianGrade: 8.1, stdDevGrade: 2.5, lowLiteracyShare: 19, bachelorsPlusShare: 29, contextNote: "Manufacturing and suburban Midwest electorate favoring concrete, plain speech.", keywords: ["in"], usTile: { col: 6, row: 3 } },
  { id: "us-oh", name: "Ohio", shortName: "Ohio", abbr: "OH", level: "state", parentId: "us", countryCode: "US", populationLabel: "11.8M", medianGrade: 8.3, stdDevGrade: 2.6, lowLiteracyShare: 18, bachelorsPlusShare: 31, contextNote: "Working-class metros and agricultural counties prioritize concrete dollar-and-time impacts.", keywords: ["oh", "midwest"], usTile: { col: 7, row: 3 } },
  { id: "us-pa", name: "Pennsylvania", shortName: "Pennsylvania", abbr: "PA", level: "state", parentId: "us", countryCode: "US", populationLabel: "13.0M", medianGrade: 8.4, stdDevGrade: 2.6, lowLiteracyShare: 18, bachelorsPlusShare: 34, contextNote: "Keystone swing electorate spanning Philadelphia and Pittsburgh metros, mid-sized industrial towns, and rural counties.", keywords: ["pa", "swing", "rust belt"], usTile: { col: 8, row: 3 } },
  { id: "us-nj", name: "New Jersey", shortName: "New Jersey", abbr: "NJ", level: "state", parentId: "us", countryCode: "US", populationLabel: "9.3M", medianGrade: 8.6, stdDevGrade: 2.8, lowLiteracyShare: 20, bachelorsPlusShare: 43, contextNote: "Dense commuter suburbs alongside multilingual urban corridors; scannable brevity works best.", keywords: ["nj"], usTile: { col: 9, row: 3 } },
  { id: "us-ct", name: "Connecticut", shortName: "Connecticut", abbr: "CT", level: "state", parentId: "us", countryCode: "US", populationLabel: "3.6M", medianGrade: 8.9, stdDevGrade: 2.7, lowLiteracyShare: 16, bachelorsPlusShare: 42, contextNote: "High-education suburbs paired with lower-literacy post-industrial cities.", keywords: ["ct"], usTile: { col: 10, row: 3 } },

  { id: "us-ca", name: "California", shortName: "California", abbr: "CA", level: "state", parentId: "us", countryCode: "US", populationLabel: "39.0M", medianGrade: 7.9, stdDevGrade: 3.2, lowLiteracyShare: 28, bachelorsPlusShare: 36, contextNote: "Extreme educational spread: coastal tech hubs alongside large Central Valley and multilingual working-class electorates.", keywords: ["ca", "west"], usTile: { col: 0, row: 4 } },
  { id: "us-ut", name: "Utah", shortName: "Utah", abbr: "UT", level: "state", parentId: "us", countryCode: "US", populationLabel: "3.4M", medianGrade: 9.0, stdDevGrade: 2.4, lowLiteracyShare: 13, bachelorsPlusShare: 37, contextNote: "Young, growing Wasatch Front families and high baseline literacy.", keywords: ["ut"], usTile: { col: 1, row: 4 } },
  { id: "us-co", name: "Colorado", shortName: "Colorado", abbr: "CO", level: "state", parentId: "us", countryCode: "US", populationLabel: "5.9M", medianGrade: 9.0, stdDevGrade: 2.5, lowLiteracyShare: 14, bachelorsPlusShare: 44, contextNote: "Educated Front Range suburbs alongside mountain resort and eastern plains counties.", keywords: ["co", "mountain west"], usTile: { col: 2, row: 4 } },
  { id: "us-ne", name: "Nebraska", shortName: "Nebraska", abbr: "NE", level: "state", parentId: "us", countryCode: "US", populationLabel: "2.0M", medianGrade: 8.8, stdDevGrade: 2.4, lowLiteracyShare: 14, bachelorsPlusShare: 34, contextNote: "Omaha/Lincoln metros paired with rural agricultural districts.", keywords: ["ne"], usTile: { col: 3, row: 4 } },
  { id: "us-mo", name: "Missouri", shortName: "Missouri", abbr: "MO", level: "state", parentId: "us", countryCode: "US", populationLabel: "6.2M", medianGrade: 8.2, stdDevGrade: 2.5, lowLiteracyShare: 18, bachelorsPlusShare: 32, contextNote: "Kansas City and St. Louis metros plus Ozarks and rural counties favor direct language.", keywords: ["mo"], usTile: { col: 4, row: 4 } },
  { id: "us-ky", name: "Kentucky", shortName: "Kentucky", abbr: "KY", level: "state", parentId: "us", countryCode: "US", populationLabel: "4.5M", medianGrade: 7.7, stdDevGrade: 2.5, lowLiteracyShare: 22, bachelorsPlusShare: 27, contextNote: "Louisville/Lexington urban hubs beside rural Appalachian counties; keep syntax crisp and direct.", keywords: ["ky"], usTile: { col: 5, row: 4 } },
  { id: "us-wv", name: "West Virginia", shortName: "West Virginia", abbr: "WV", level: "state", parentId: "us", countryCode: "US", populationLabel: "1.8M", medianGrade: 7.4, stdDevGrade: 2.5, lowLiteracyShare: 24, bachelorsPlusShare: 24, contextNote: "Rural Appalachian electorate where grounded, direct everyday speech builds trust.", keywords: ["wv", "appalachia"], usTile: { col: 6, row: 4 } },
  { id: "us-va", name: "Virginia", shortName: "Virginia", abbr: "VA", level: "state", parentId: "us", countryCode: "US", populationLabel: "8.7M", medianGrade: 8.9, stdDevGrade: 2.8, lowLiteracyShare: 17, bachelorsPlusShare: 41, contextNote: "Sharp contrast between Northern Virginia federal/tech corridors and rural Southside and Southwest communities.", keywords: ["va", "commonwealth"], usTile: { col: 7, row: 4 } },
  { id: "us-md", name: "Maryland", shortName: "Maryland", abbr: "MD", level: "state", parentId: "us", countryCode: "US", populationLabel: "6.2M", medianGrade: 8.9, stdDevGrade: 2.8, lowLiteracyShare: 17, bachelorsPlusShare: 43, contextNote: "DC/Baltimore suburbs alongside urban Baltimore and Eastern Shore communities.", keywords: ["md"], usTile: { col: 8, row: 4 } },
  { id: "us-de", name: "Delaware", shortName: "Delaware", abbr: "DE", level: "state", parentId: "us", countryCode: "US", populationLabel: "1.0M", medianGrade: 8.4, stdDevGrade: 2.6, lowLiteracyShare: 18, bachelorsPlusShare: 35, contextNote: "Wilmington suburbs and downstate coastal/rural counties.", keywords: ["de"], usTile: { col: 9, row: 4 } },
  { id: "us-dc", name: "District of Columbia", shortName: "Washington, DC", abbr: "DC", level: "state", parentId: "us", countryCode: "US", populationLabel: "679K", medianGrade: 9.8, stdDevGrade: 3.3, lowLiteracyShare: 19, bachelorsPlusShare: 63, contextNote: "Widest literacy spread in the country: policy-fluent professionals alongside neighborhoods needing plain language.", keywords: ["dc", "washington", "capital"], usTile: { col: 10, row: 4 } },

  { id: "us-az", name: "Arizona", shortName: "Arizona", abbr: "AZ", level: "state", parentId: "us", countryCode: "US", populationLabel: "7.4M", medianGrade: 8.1, stdDevGrade: 2.8, lowLiteracyShare: 21, bachelorsPlusShare: 32, contextNote: "Sun Belt commuters, retirees, and bilingual households respond best to short sentences.", keywords: ["az", "swing", "southwest"], usTile: { col: 1, row: 5 } },
  { id: "us-nm", name: "New Mexico", shortName: "New Mexico", abbr: "NM", level: "state", parentId: "us", countryCode: "US", populationLabel: "2.1M", medianGrade: 7.4, stdDevGrade: 2.9, lowLiteracyShare: 29, bachelorsPlusShare: 30, contextNote: "Large bilingual and rural readership; avoid dense subordinate clauses and insider jargon.", keywords: ["nm"], usTile: { col: 2, row: 5 } },
  { id: "us-ks", name: "Kansas", shortName: "Kansas", abbr: "KS", level: "state", parentId: "us", countryCode: "US", populationLabel: "2.9M", medianGrade: 8.6, stdDevGrade: 2.4, lowLiteracyShare: 15, bachelorsPlusShare: 35, contextNote: "Suburban Johnson County alongside rural Plains towns.", keywords: ["ks"], usTile: { col: 3, row: 5 } },
  { id: "us-ar", name: "Arkansas", shortName: "Arkansas", abbr: "AR", level: "state", parentId: "us", countryCode: "US", populationLabel: "3.1M", medianGrade: 7.5, stdDevGrade: 2.5, lowLiteracyShare: 24, bachelorsPlusShare: 25, contextNote: "Northwest growth corridor beside rural Delta counties; plain active verbs widen reach.", keywords: ["ar"], usTile: { col: 4, row: 5 } },
  { id: "us-tn", name: "Tennessee", shortName: "Tennessee", abbr: "TN", level: "state", parentId: "us", countryCode: "US", populationLabel: "7.1M", medianGrade: 7.9, stdDevGrade: 2.6, lowLiteracyShare: 22, bachelorsPlusShare: 31, contextNote: "Nashville suburbs alongside rural East and West Tennessee counties.", keywords: ["tn"], usTile: { col: 5, row: 5 } },
  { id: "us-nc", name: "North Carolina", shortName: "North Carolina", abbr: "NC", level: "state", parentId: "us", countryCode: "US", populationLabel: "10.8M", medianGrade: 8.2, stdDevGrade: 2.7, lowLiteracyShare: 20, bachelorsPlusShare: 35, contextNote: "Research Triangle and Charlotte growth hubs alongside rural coastal and mountain communities.", keywords: ["nc", "swing", "south"], usTile: { col: 6, row: 5 } },
  { id: "us-sc", name: "South Carolina", shortName: "South Carolina", abbr: "SC", level: "state", parentId: "us", countryCode: "US", populationLabel: "5.4M", medianGrade: 7.8, stdDevGrade: 2.6, lowLiteracyShare: 23, bachelorsPlusShare: 32, contextNote: "Coastal retirees and Upstate manufacturing corridors favor direct everyday phrasing.", keywords: ["sc"], usTile: { col: 7, row: 5 } },

  { id: "us-ok", name: "Oklahoma", shortName: "Oklahoma", abbr: "OK", level: "state", parentId: "us", countryCode: "US", populationLabel: "4.1M", medianGrade: 7.8, stdDevGrade: 2.5, lowLiteracyShare: 21, bachelorsPlusShare: 28, contextNote: "Tulsa/OKC metros and rural counties reward clear, concrete stakes.", keywords: ["ok"], usTile: { col: 3, row: 6 } },
  { id: "us-la", name: "Louisiana", shortName: "Louisiana", abbr: "LA", level: "state", parentId: "us", countryCode: "US", populationLabel: "4.6M", medianGrade: 7.2, stdDevGrade: 2.7, lowLiteracyShare: 28, bachelorsPlusShare: 27, contextNote: "High share of adults below Grade 7 reading comfort; short sentences dramatically widen reach.", keywords: ["la"], usTile: { col: 4, row: 6 } },
  { id: "us-ms", name: "Mississippi", shortName: "Mississippi", abbr: "MS", level: "state", parentId: "us", countryCode: "US", populationLabel: "2.9M", medianGrade: 7.1, stdDevGrade: 2.6, lowLiteracyShare: 29, bachelorsPlusShare: 25, contextNote: "High share of adults reading below an 8th-grade level; short sentences and familiar words widen comprehension.", keywords: ["ms", "south"], usTile: { col: 5, row: 6 } },
  { id: "us-al", name: "Alabama", shortName: "Alabama", abbr: "AL", level: "state", parentId: "us", countryCode: "US", populationLabel: "5.1M", medianGrade: 7.5, stdDevGrade: 2.6, lowLiteracyShare: 24, bachelorsPlusShare: 28, contextNote: "Huntsville engineering hubs alongside rural Black Belt communities.", keywords: ["al"], usTile: { col: 6, row: 6 } },
  { id: "us-ga", name: "Georgia", shortName: "Georgia", abbr: "GA", level: "state", parentId: "us", countryCode: "US", populationLabel: "11.0M", medianGrade: 8.0, stdDevGrade: 2.8, lowLiteracyShare: 23, bachelorsPlusShare: 34, contextNote: "Fast-growing Atlanta metro suburbs paired with lower-literacy rural counties.", keywords: ["ga", "south", "swing"], usTile: { col: 7, row: 6 } },

  { id: "us-hi", name: "Hawaii", shortName: "Hawaii", abbr: "HI", level: "state", parentId: "us", countryCode: "US", populationLabel: "1.4M", medianGrade: 8.4, stdDevGrade: 2.6, lowLiteracyShare: 18, bachelorsPlusShare: 35, contextNote: "Multilingual island readership where warm, straightforward English travels cleanly.", keywords: ["hi"], usTile: { col: 0, row: 7 } },
  { id: "us-tx", name: "Texas", shortName: "Texas", abbr: "TX", level: "state", parentId: "us", countryCode: "US", populationLabel: "30.5M", medianGrade: 7.8, stdDevGrade: 3.0, lowLiteracyShare: 27, bachelorsPlusShare: 33, contextNote: "High share of English-as-second-language households and rapid metro expansion require direct verbs.", keywords: ["tx", "south", "southwest"], usTile: { col: 3, row: 7 } },
  { id: "us-fl", name: "Florida", shortName: "Florida", abbr: "FL", level: "state", parentId: "us", countryCode: "US", populationLabel: "22.6M", medianGrade: 7.9, stdDevGrade: 2.9, lowLiteracyShare: 25, bachelorsPlusShare: 33, contextNote: "Large multilingual and retiree populations make plain vocabulary and short clauses essential.", keywords: ["fl", "sun belt", "south"], usTile: { col: 8, row: 7 } },

  // Municipalities & Counties (Zoom-in local level with FIPS bindings)
  { id: "us-fips-51840", fips: "51840", stateFips: "51", name: "Winchester, VA", shortName: "Winchester, VA", level: "municipality", parentId: "us-va", countryCode: "US", populationLabel: "28K", medianGrade: 8.3, stdDevGrade: 2.6, lowLiteracyShare: 19, bachelorsPlusShare: 33, contextNote: "Northern Shenandoah Valley independent city mixing healthcare, regional retail, commuters, and bilingual households.", keywords: ["winchester", "shenandoah", "frederick", "virginia"] },
  { id: "us-fips-51069", fips: "51069", stateFips: "51", name: "Frederick County, VA", shortName: "Frederick County, VA", level: "municipality", parentId: "us-va", countryCode: "US", populationLabel: "96K", medianGrade: 8.5, stdDevGrade: 2.5, lowLiteracyShare: 16, bachelorsPlusShare: 33, contextNote: "Surrounding Winchester area blending suburban commuters and rural valley communities.", keywords: ["frederick", "winchester", "shenandoah"] },
  { id: "us-fips-51013", fips: "51013", stateFips: "51", name: "Arlington County, VA", shortName: "Arlington, VA", level: "municipality", parentId: "us-va", countryCode: "US", populationLabel: "238K", medianGrade: 11.2, stdDevGrade: 2.3, lowLiteracyShare: 9, bachelorsPlusShare: 77, contextNote: "One of the most formally educated counties in the US; readers handle technical terms yet still skim fast.", keywords: ["arlington", "nova", "northern virginia"] },
  { id: "us-fips-51059", fips: "51059", stateFips: "51", name: "Fairfax County, VA", shortName: "Fairfax County, VA", level: "municipality", parentId: "us-va", countryCode: "US", populationLabel: "1.14M", medianGrade: 10.3, stdDevGrade: 2.6, lowLiteracyShare: 13, bachelorsPlusShare: 64, contextNote: "Affluent suburban workforce with substantial multilingual immigrant families.", keywords: ["fairfax", "nova"] },
  { id: "us-fips-51107", fips: "51107", stateFips: "51", name: "Loudoun County, VA", shortName: "Loudoun County, VA", level: "municipality", parentId: "us-va", countryCode: "US", populationLabel: "436K", medianGrade: 10.5, stdDevGrade: 2.4, lowLiteracyShare: 10, bachelorsPlusShare: 64, contextNote: "Fast-growing Northern Virginia tech and commuter county.", keywords: ["loudoun", "leesburg", "ashburn", "nova"] },
  { id: "us-fips-51590", fips: "51590", stateFips: "51", name: "Danville, VA", shortName: "Danville, VA", level: "municipality", parentId: "us-va", countryCode: "US", populationLabel: "42K", medianGrade: 7.2, stdDevGrade: 2.4, lowLiteracyShare: 27, bachelorsPlusShare: 19, contextNote: "Small Southside city; plain, concrete sentences about local jobs and costs land best.", keywords: ["danville", "southside"] },
  { id: "us-fips-26163", fips: "26163", stateFips: "26", name: "Detroit (Wayne County), MI", shortName: "Detroit, MI", level: "municipality", parentId: "us-mi", countryCode: "US", populationLabel: "1.75M", medianGrade: 7.1, stdDevGrade: 2.6, lowLiteracyShare: 33, bachelorsPlusShare: 26, contextNote: "High local literacy need: reaching 80% of adults requires ~5th-to-6th grade structure.", keywords: ["detroit", "wayne county"] },
  { id: "us-fips-26161", fips: "26161", stateFips: "26", name: "Ann Arbor (Washtenaw County), MI", shortName: "Ann Arbor, MI", level: "municipality", parentId: "us-mi", countryCode: "US", populationLabel: "366K", medianGrade: 10.6, stdDevGrade: 2.2, lowLiteracyShare: 9, bachelorsPlusShare: 58, contextNote: "University county with very high reading fluency.", keywords: ["ann arbor", "washtenaw"] },
  { id: "us-fips-26099", fips: "26099", stateFips: "26", name: "Macomb County, MI", shortName: "Macomb County, MI", level: "municipality", parentId: "us-mi", countryCode: "US", populationLabel: "876K", medianGrade: 8.2, stdDevGrade: 2.4, lowLiteracyShare: 17, bachelorsPlusShare: 27, contextNote: "Bellwether suburban/working-class county where straightforward kitchen-table language wins.", keywords: ["macomb", "bellwether", "warren"] },
  { id: "us-fips-42101", fips: "42101", stateFips: "42", name: "Philadelphia, PA", shortName: "Philadelphia, PA", level: "municipality", parentId: "us-pa", countryCode: "US", populationLabel: "1.55M", medianGrade: 7.6, stdDevGrade: 2.9, lowLiteracyShare: 28, bachelorsPlusShare: 34, contextNote: "Wide neighborhood spread; target Grade 6-7 for citywide reach.", keywords: ["philly", "philadelphia"] },
  { id: "us-fips-42049", fips: "42049", stateFips: "42", name: "Erie County, PA", shortName: "Erie County, PA", level: "municipality", parentId: "us-pa", countryCode: "US", populationLabel: "268K", medianGrade: 8.1, stdDevGrade: 2.4, lowLiteracyShare: 18, bachelorsPlusShare: 28, contextNote: "Bellwether Great Lakes county mixing manufacturing, healthcare, and rural voters.", keywords: ["erie", "bellwether", "swing"] },
  { id: "us-fips-42003", fips: "42003", stateFips: "42", name: "Pittsburgh (Allegheny County), PA", shortName: "Pittsburgh, PA", level: "municipality", parentId: "us-pa", countryCode: "US", populationLabel: "1.23M", medianGrade: 9.0, stdDevGrade: 2.5, lowLiteracyShare: 14, bachelorsPlusShare: 45, contextNote: "Eds-and-meds metro with deep union and neighborhood roots.", keywords: ["pittsburgh", "allegheny"] },
  { id: "us-fips-55079", fips: "55079", stateFips: "55", name: "Milwaukee County, WI", shortName: "Milwaukee, WI", level: "municipality", parentId: "us-wi", countryCode: "US", populationLabel: "916K", medianGrade: 7.9, stdDevGrade: 2.7, lowLiteracyShare: 23, bachelorsPlusShare: 33, contextNote: "Urban Midwest readership where short, concrete sentences keep civic mailers accessible.", keywords: ["milwaukee"] },
  { id: "us-fips-55025", fips: "55025", stateFips: "55", name: "Madison (Dane County), WI", shortName: "Madison, WI", level: "municipality", parentId: "us-wi", countryCode: "US", populationLabel: "575K", medianGrade: 10.2, stdDevGrade: 2.2, lowLiteracyShare: 9, bachelorsPlusShare: 55, contextNote: "State capital and university county with high reading fluency.", keywords: ["madison", "dane"] },
  { id: "us-fips-12086", fips: "12086", stateFips: "12", name: "Miami-Dade County, FL", shortName: "Miami-Dade, FL", level: "municipality", parentId: "us-fl", countryCode: "US", populationLabel: "2.69M", medianGrade: 7.0, stdDevGrade: 3.0, lowLiteracyShare: 35, bachelorsPlusShare: 33, contextNote: "Majority-bilingual metro where idioms and dense clauses create immediate friction.", keywords: ["miami", "dade", "bilingual"] },
  { id: "us-fips-12095", fips: "12095", stateFips: "12", name: "Orlando (Orange County), FL", shortName: "Orlando, FL", level: "municipality", parentId: "us-fl", countryCode: "US", populationLabel: "1.47M", medianGrade: 8.0, stdDevGrade: 2.7, lowLiteracyShare: 23, bachelorsPlusShare: 37, contextNote: "Service-economy and bilingual I-4 corridor metro.", keywords: ["orlando", "orange county"] },
  { id: "us-fips-48453", fips: "48453", stateFips: "48", name: "Austin (Travis County), TX", shortName: "Austin, TX", level: "municipality", parentId: "us-tx", countryCode: "US", populationLabel: "1.34M", medianGrade: 9.5, stdDevGrade: 2.8, lowLiteracyShare: 17, bachelorsPlusShare: 55, contextNote: "High-education tech core alongside lower-income East and South neighborhoods.", keywords: ["austin", "travis"] },
  { id: "us-fips-48201", fips: "48201", stateFips: "48", name: "Houston (Harris County), TX", shortName: "Houston, TX", level: "municipality", parentId: "us-tx", countryCode: "US", populationLabel: "4.84M", medianGrade: 7.5, stdDevGrade: 3.1, lowLiteracyShare: 31, bachelorsPlusShare: 33, contextNote: "Diverse energy, medical, and multilingual workforce; Grade 6-7 unlocks wide reach.", keywords: ["houston", "harris"] },
  { id: "us-fips-48141", fips: "48141", stateFips: "48", name: "El Paso County, TX", shortName: "El Paso, TX", level: "municipality", parentId: "us-tx", countryCode: "US", populationLabel: "869K", medianGrade: 6.8, stdDevGrade: 2.8, lowLiteracyShare: 37, bachelorsPlusShare: 26, contextNote: "Bilingual border community where direct syntax prevents drop-off.", keywords: ["el paso", "border"] },
  { id: "us-fips-06075", fips: "06075", stateFips: "06", name: "San Francisco, CA", shortName: "San Francisco, CA", level: "municipality", parentId: "us-ca", countryCode: "US", populationLabel: "809K", medianGrade: 10.1, stdDevGrade: 3.1, lowLiteracyShare: 18, bachelorsPlusShare: 60, contextNote: "High professional attainment paired with multilingual Chinatown, Mission, and Bayview wards.", keywords: ["sf", "san francisco", "bay area"] },
  { id: "us-fips-06037", fips: "06037", stateFips: "06", name: "Los Angeles County, CA", shortName: "Los Angeles, CA", level: "municipality", parentId: "us-ca", countryCode: "US", populationLabel: "9.66M", medianGrade: 7.4, stdDevGrade: 3.2, lowLiteracyShare: 33, bachelorsPlusShare: 35, contextNote: "Vast multilingual county where reaching 80% of adults requires crisp 5th-to-6th grade phrasing.", keywords: ["la", "los angeles"] },
  { id: "us-fips-06019", fips: "06019", stateFips: "06", name: "Fresno County, CA", shortName: "Fresno County, CA", level: "municipality", parentId: "us-ca", countryCode: "US", populationLabel: "1.02M", medianGrade: 6.7, stdDevGrade: 2.9, lowLiteracyShare: 38, bachelorsPlusShare: 23, contextNote: "Central Valley agricultural and service hub; plain active voice outperforms policy prose.", keywords: ["fresno", "central valley"] },
  { id: "us-fips-36061", fips: "36061", stateFips: "36", name: "Manhattan (New York County), NY", shortName: "Manhattan, NY", level: "municipality", parentId: "us-ny", countryCode: "US", populationLabel: "1.60M", medianGrade: 10.3, stdDevGrade: 3.1, lowLiteracyShare: 18, bachelorsPlusShare: 63, contextNote: "Fast-skimming professionals plus Uptown bilingual neighborhoods.", keywords: ["manhattan", "nyc"] },
  { id: "us-fips-36047", fips: "36047", stateFips: "36", name: "Brooklyn (Kings County), NY", shortName: "Brooklyn, NY", level: "municipality", parentId: "us-ny", countryCode: "US", populationLabel: "2.56M", medianGrade: 8.0, stdDevGrade: 3.1, lowLiteracyShare: 28, bachelorsPlusShare: 41, contextNote: "Wide neighborhood divergence; Grade 6.5-7 keeps copy inclusive borough-wide.", keywords: ["brooklyn", "kings county", "nyc"] },
  { id: "us-fips-36005", fips: "36005", stateFips: "36", name: "The Bronx (Bronx County), NY", shortName: "The Bronx, NY", level: "municipality", parentId: "us-ny", countryCode: "US", populationLabel: "1.36M", medianGrade: 6.5, stdDevGrade: 2.8, lowLiteracyShare: 42, bachelorsPlusShare: 21, contextNote: "High bilingual and working-class share; short sentences and concrete verbs are essential.", keywords: ["bronx", "nyc"] },
  { id: "us-fips-13121", fips: "13121", stateFips: "13", name: "Atlanta (Fulton County), GA", shortName: "Atlanta, GA", level: "municipality", parentId: "us-ga", countryCode: "US", populationLabel: "1.08M", medianGrade: 9.2, stdDevGrade: 2.9, lowLiteracyShare: 18, bachelorsPlusShare: 56, contextNote: "Educated metro core with uneven neighborhood access across North and South Fulton.", keywords: ["atlanta", "fulton"] },
  { id: "us-fips-04013", fips: "04013", stateFips: "04", name: "Phoenix (Maricopa County), AZ", shortName: "Maricopa County, AZ", level: "municipality", parentId: "us-az", countryCode: "US", populationLabel: "4.59M", medianGrade: 8.2, stdDevGrade: 2.8, lowLiteracyShare: 21, bachelorsPlusShare: 35, contextNote: "Decisive swing county mixing suburban newcomers, retirees, and bilingual households.", keywords: ["phoenix", "maricopa", "scottsdale", "mesa"] },
  { id: "us-fips-37183", fips: "37183", stateFips: "37", name: "Raleigh (Wake County), NC", shortName: "Wake County, NC", level: "municipality", parentId: "us-nc", countryCode: "US", populationLabel: "1.19M", medianGrade: 9.8, stdDevGrade: 2.4, lowLiteracyShare: 12, bachelorsPlusShare: 56, contextNote: "Research Triangle county with high college attainment and pragmatic suburban readers.", keywords: ["raleigh", "wake", "triangle"] },
  { id: "us-fips-39035", fips: "39035", stateFips: "39", name: "Cleveland (Cuyahoga County), OH", shortName: "Cleveland, OH", level: "municipality", parentId: "us-oh", countryCode: "US", populationLabel: "1.23M", medianGrade: 8.1, stdDevGrade: 2.7, lowLiteracyShare: 22, bachelorsPlusShare: 35, contextNote: "Healthcare and manufacturing metro where concrete local outcomes outperform abstract prose.", keywords: ["cleveland", "cuyahoga"] },
  { id: "us-fips-54047", fips: "54047", stateFips: "54", name: "McDowell County, WV", shortName: "McDowell County, WV", level: "municipality", parentId: "us-wv", countryCode: "US", populationLabel: "17.5K", medianGrade: 6.4, stdDevGrade: 2.2, lowLiteracyShare: 36, bachelorsPlusShare: 8, contextNote: "Rural coalfield county where direct 5th-to-6th grade plain speech communicates respectfully.", keywords: ["mcdowell", "appalachia"] },
  { id: "us-fips-25025", fips: "25025", stateFips: "25", name: "Boston (Suffolk County), MA", shortName: "Boston, MA", level: "municipality", parentId: "us-ma", countryCode: "US", populationLabel: "766K", medianGrade: 9.0, stdDevGrade: 3.0, lowLiteracyShare: 20, bachelorsPlusShare: 52, contextNote: "Academic and biotech workforce beside multilingual neighborhood wards.", keywords: ["boston", "suffolk"] },
  { id: "us-fips-17031", fips: "17031", stateFips: "17", name: "Chicago (Cook County), IL", shortName: "Chicago, IL", level: "municipality", parentId: "us-il", countryCode: "US", populationLabel: "5.09M", medianGrade: 8.1, stdDevGrade: 2.9, lowLiteracyShare: 24, bachelorsPlusShare: 41, contextNote: "Diverse neighborhoods spanning Loop professionals to South and West Side families.", keywords: ["chicago", "cook"] },
  { id: "us-fips-53033", fips: "53033", stateFips: "53", name: "Seattle (King County), WA", shortName: "Seattle, WA", level: "municipality", parentId: "us-wa", countryCode: "US", populationLabel: "2.27M", medianGrade: 9.9, stdDevGrade: 2.5, lowLiteracyShare: 12, bachelorsPlusShare: 55, contextNote: "High literacy tech metro with active civic readership.", keywords: ["seattle", "king county"] },
  { id: "us-fips-08031", fips: "08031", stateFips: "08", name: "Denver, CO", shortName: "Denver, CO", level: "municipality", parentId: "us-co", countryCode: "US", populationLabel: "717K", medianGrade: 9.4, stdDevGrade: 2.7, lowLiteracyShare: 15, bachelorsPlusShare: 54, contextNote: "Young, mobile urban readership; sharp, scannable prose holds attention.", keywords: ["denver"] },
  { id: "us-fips-32003", fips: "32003", stateFips: "32", name: "Las Vegas (Clark County), NV", shortName: "Las Vegas, NV", level: "municipality", parentId: "us-nv", countryCode: "US", populationLabel: "2.34M", medianGrade: 7.5, stdDevGrade: 2.8, lowLiteracyShare: 26, bachelorsPlusShare: 26, contextNote: "Fast-moving hospitality and multilingual workforce where crisp plain prose lands cleanly.", keywords: ["las vegas", "clark county", "vegas"] },
  { id: "ca-toronto", name: "Toronto, ON", shortName: "Toronto, ON", level: "municipality", parentId: "ca", countryCode: "CA", populationLabel: "2.93M", medianGrade: 8.8, stdDevGrade: 2.9, lowLiteracyShare: 19, bachelorsPlusShare: 48, contextNote: "Highly educated yet majority-immigrant city; plain idioms maximize comprehension.", keywords: ["toronto", "ontario"] },
  { id: "uk-london", name: "Greater London, UK", shortName: "London, UK", level: "municipality", parentId: "uk", countryCode: "GB", populationLabel: "8.87M", medianGrade: 8.9, stdDevGrade: 2.9, lowLiteracyShare: 18, bachelorsPlusShare: 52, contextNote: "Global city with wide borough-by-borough English literacy variation.", keywords: ["london", "uk"] },
];

export const DEFAULT_REGION_ID = "us-fips-42049";

export function getRegionById(id: string): RegionProfile | undefined {
  return REGIONS.find((r) => r.id === id);
}

export function getRegionHierarchy(id: string): RegionProfile[] {
  const chain: RegionProfile[] = [];
  let current = getRegionById(id);
  while (current) {
    chain.unshift(current);
    current = current.parentId ? getRegionById(current.parentId) : undefined;
  }
  return chain;
}

export function getChildRegions(parentId: string | null): RegionProfile[] {
  return REGIONS.filter((r) => r.parentId === parentId).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

export function getUSStates(): RegionProfile[] {
  return REGIONS.filter((r) => r.level === "state" && r.countryCode === "US" && r.usTile);
}

export function getCountries(): RegionProfile[] {
  return REGIONS.filter((r) => r.level === "country");
}

export function searchRegions(query: string): RegionProfile[] {
  const q = query.trim().toLowerCase();
  if (!q) return REGIONS;
  return REGIONS.filter((region) => {
    const parent = region.parentId ? getRegionById(region.parentId) : null;
    const haystack = [
      region.name,
      region.shortName,
      region.abbr ?? "",
      region.level,
      region.countryCode,
      parent?.name ?? "",
      ...region.keywords,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function inverseNormalCdf(p: number): number {
  const clamped = Math.min(Math.max(p, 0.001), 0.999);
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (clamped < pLow) {
    const q = Math.sqrt(-2 * Math.log(clamped));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (clamped <= pHigh) {
    const q = clamped - 0.5;
    const r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) *
        q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - clamped));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

export function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

export function targetGradeForReach(
  region: RegionProfile,
  reachPercent: number
): number {
  const clampedReach = Math.min(Math.max(reachPercent, 15), 96);
  const readerPercentile = (100 - clampedReach) / 100;
  const z = inverseNormalCdf(readerPercentile);
  const rawGrade = region.medianGrade + z * region.stdDevGrade;
  return Number(Math.min(Math.max(rawGrade, 3.5), 15.5).toFixed(1));
}

export function estimatedReachForGrade(
  region: RegionProfile,
  gradeLevel: number
): number {
  const z = (gradeLevel - region.medianGrade) / region.stdDevGrade;
  const reach = (1 - normalCdf(z)) * 100;
  return Math.round(Math.min(Math.max(reach, 4), 98));
}

export interface GradeBucket {
  grade: number;
  label: string;
  density: number;
}

export function getGradeDistribution(region: RegionProfile): GradeBucket[] {
  const buckets: GradeBucket[] = [];
  for (let grade = 3; grade <= 15; grade += 1) {
    const z = (grade - region.medianGrade) / region.stdDevGrade;
    const density =
      Math.exp(-0.5 * z * z) / (region.stdDevGrade * Math.sqrt(2 * Math.PI));
    buckets.push({
      grade,
      label: grade === 15 ? "15+" : String(grade),
      density,
    });
  }
  const maxDensity = Math.max(...buckets.map((b) => b.density), 0.001);
  return buckets.map((b) => ({
    ...b,
    density: b.density / maxDensity,
  }));
}

export function describeGradeBand(grade: number): string {
  if (grade < 5.5) return "Elementary plain";
  if (grade < 7.0) return "Upper elementary";
  if (grade < 8.5) return "Middle school";
  if (grade < 10.5) return "Early high school";
  if (grade < 12.5) return "Upper high school";
  return "College / specialist";
}
