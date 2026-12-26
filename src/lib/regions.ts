export type RegionLevel = "country" | "state" | "municipality";

export interface RegionProfile {
  id: string;
  name: string;
  shortName: string;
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
}

export const REGIONS: RegionProfile[] = [
  // Countries
  {
    id: "us",
    name: "United States",
    shortName: "United States",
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
    level: "country",
    parentId: null,
    countryCode: "GB",
    populationLabel: "67.6M",
    medianGrade: 8.5,
    stdDevGrade: 2.6,
    lowLiteracyShare: 16,
    bachelorsPlusShare: 36,
    contextNote:
      "GOV.UK plain-language standards target roughly a 9-year-old to 11-year-old reading age for universal public reach; skepticism toward inflated political rhetoric is high.",
    keywords: ["britain", "england", "scotland", "wales", "gb"],
  },
  {
    id: "au",
    name: "Australia",
    shortName: "Australia",
    level: "country",
    parentId: null,
    countryCode: "AU",
    populationLabel: "26.6M",
    medianGrade: 8.7,
    stdDevGrade: 2.6,
    lowLiteracyShare: 15,
    bachelorsPlusShare: 37,
    contextNote:
      "Compulsory voting makes universal readability critical in political copy; readers favor straight, unpretentious language over corporate or policy jargon.",
    keywords: ["aussie", "national"],
  },

  // US States & DC
  {
    id: "us-va",
    name: "Virginia",
    shortName: "Virginia",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "8.7M",
    medianGrade: 8.9,
    stdDevGrade: 2.8,
    lowLiteracyShare: 17,
    bachelorsPlusShare: 41,
    contextNote:
      "Sharp contrast between Northern Virginia federal/tech corridors and rural Southside and Southwest communities.",
    keywords: ["va", "commonwealth"],
  },
  {
    id: "us-dc",
    name: "District of Columbia",
    shortName: "Washington, DC",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "679K",
    medianGrade: 9.8,
    stdDevGrade: 3.3,
    lowLiteracyShare: 19,
    bachelorsPlusShare: 63,
    contextNote:
      "Widest literacy spread in the country: policy-fluent professionals alongside long-term neighborhoods where plain, concrete language is essential.",
    keywords: ["dc", "washington", "capital"],
  },
  {
    id: "us-pa",
    name: "Pennsylvania",
    shortName: "Pennsylvania",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "13.0M",
    medianGrade: 8.4,
    stdDevGrade: 2.6,
    lowLiteracyShare: 18,
    bachelorsPlusShare: 34,
    contextNote:
      "Keystone swing electorate spanning Philadelphia and Pittsburgh metros, mid-sized industrial towns, and rural counties.",
    keywords: ["pa", "swing", "rust belt"],
  },
  {
    id: "us-mi",
    name: "Michigan",
    shortName: "Michigan",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "10.0M",
    medianGrade: 8.3,
    stdDevGrade: 2.7,
    lowLiteracyShare: 19,
    bachelorsPlusShare: 32,
    contextNote:
      "Manufacturing, university towns, and rural northern districts reward grounded, kitchen-table phrasing over abstract policy nouns.",
    keywords: ["mi", "swing", "midwest"],
  },
  {
    id: "us-wi",
    name: "Wisconsin",
    shortName: "Wisconsin",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "5.9M",
    medianGrade: 8.8,
    stdDevGrade: 2.4,
    lowLiteracyShare: 14,
    bachelorsPlusShare: 33,
    contextNote:
      "Tightly grouped reading distribution with high civic engagement; concise, practical arguments resonate across urban and rural counties.",
    keywords: ["wi", "swing", "midwest"],
  },
  {
    id: "us-oh",
    name: "Ohio",
    shortName: "Ohio",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "11.8M",
    medianGrade: 8.3,
    stdDevGrade: 2.6,
    lowLiteracyShare: 18,
    bachelorsPlusShare: 31,
    contextNote:
      "Working-class metros and agricultural counties prioritize concrete dollar-and-time impacts over institutional framing.",
    keywords: ["oh", "midwest"],
  },
  {
    id: "us-ga",
    name: "Georgia",
    shortName: "Georgia",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "11.0M",
    medianGrade: 8.0,
    stdDevGrade: 2.8,
    lowLiteracyShare: 23,
    bachelorsPlusShare: 34,
    contextNote:
      "Fast-growing Atlanta metro suburbs paired with lower-literacy rural counties across South and Central Georgia.",
    keywords: ["ga", "south", "swing"],
  },
  {
    id: "us-nc",
    name: "North Carolina",
    shortName: "North Carolina",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "10.8M",
    medianGrade: 8.2,
    stdDevGrade: 2.7,
    lowLiteracyShare: 20,
    bachelorsPlusShare: 35,
    contextNote:
      "Research Triangle and Charlotte growth hubs alongside rural coastal and mountain communities.",
    keywords: ["nc", "swing", "south"],
  },
  {
    id: "us-az",
    name: "Arizona",
    shortName: "Arizona",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "7.4M",
    medianGrade: 8.1,
    stdDevGrade: 2.8,
    lowLiteracyShare: 21,
    bachelorsPlusShare: 32,
    contextNote:
      "Sun Belt commuters, retirees, and bilingual border-state households respond best to short sentences and unambiguous calls to action.",
    keywords: ["az", "swing", "southwest"],
  },
  {
    id: "us-fl",
    name: "Florida",
    shortName: "Florida",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "22.6M",
    medianGrade: 7.9,
    stdDevGrade: 2.9,
    lowLiteracyShare: 25,
    bachelorsPlusShare: 33,
    contextNote:
      "Large multilingual and retiree populations make plain vocabulary, short clauses, and high scannability essential.",
    keywords: ["fl", "sun belt", "south"],
  },
  {
    id: "us-tx",
    name: "Texas",
    shortName: "Texas",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "30.5M",
    medianGrade: 7.8,
    stdDevGrade: 3.0,
    lowLiteracyShare: 27,
    bachelorsPlusShare: 33,
    contextNote:
      "High share of English-as-second-language households and rapid metro expansion require direct verbs and everyday nouns.",
    keywords: ["tx", "south", "southwest"],
  },
  {
    id: "us-ca",
    name: "California",
    shortName: "California",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "39.0M",
    medianGrade: 7.9,
    stdDevGrade: 3.2,
    lowLiteracyShare: 28,
    bachelorsPlusShare: 36,
    contextNote:
      "Extreme educational spread: coastal tech hubs alongside large Central Valley and multilingual working-class electorates.",
    keywords: ["ca", "west"],
  },
  {
    id: "us-ny",
    name: "New York",
    shortName: "New York",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "19.6M",
    medianGrade: 8.1,
    stdDevGrade: 3.0,
    lowLiteracyShare: 25,
    bachelorsPlusShare: 39,
    contextNote:
      "Dense multilingual NYC boroughs plus upstate post-industrial and rural counties reward clear, jargon-free claims.",
    keywords: ["ny", "northeast"],
  },
  {
    id: "us-ma",
    name: "Massachusetts",
    shortName: "Massachusetts",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "7.0M",
    medianGrade: 9.3,
    stdDevGrade: 2.6,
    lowLiteracyShare: 14,
    bachelorsPlusShare: 46,
    contextNote:
      "Highest average adult literacy in the US, yet Gateway Cities still need accessible 7th-to-8th grade copy for full civic reach.",
    keywords: ["ma", "new england"],
  },
  {
    id: "us-il",
    name: "Illinois",
    shortName: "Illinois",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "12.5M",
    medianGrade: 8.4,
    stdDevGrade: 2.7,
    lowLiteracyShare: 19,
    bachelorsPlusShare: 37,
    contextNote:
      "Chicago metro diversity balanced against downstate agricultural and mid-sized industrial communities.",
    keywords: ["il", "midwest"],
  },
  {
    id: "us-mn",
    name: "Minnesota",
    shortName: "Minnesota",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "5.7M",
    medianGrade: 9.1,
    stdDevGrade: 2.3,
    lowLiteracyShare: 12,
    bachelorsPlusShare: 39,
    contextNote:
      "High baseline reading fluency and high voter turnout; readers notice filler and appreciate specific, transparent numbers.",
    keywords: ["mn", "midwest"],
  },
  {
    id: "us-wv",
    name: "West Virginia",
    shortName: "West Virginia",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "1.8M",
    medianGrade: 7.4,
    stdDevGrade: 2.5,
    lowLiteracyShare: 24,
    bachelorsPlusShare: 24,
    contextNote:
      "Rural Appalachian electorate where grounded, direct everyday speech builds far more trust than abstract policy language.",
    keywords: ["wv", "appalachia"],
  },
  {
    id: "us-ms",
    name: "Mississippi",
    shortName: "Mississippi",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "2.9M",
    medianGrade: 7.1,
    stdDevGrade: 2.6,
    lowLiteracyShare: 29,
    bachelorsPlusShare: 25,
    contextNote:
      "High share of adults reading below an 8th-grade level; short sentences and familiar words dramatically widen comprehension.",
    keywords: ["ms", "south"],
  },
  {
    id: "us-wa",
    name: "Washington",
    shortName: "Washington",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "7.8M",
    medianGrade: 8.9,
    stdDevGrade: 2.5,
    lowLiteracyShare: 14,
    bachelorsPlusShare: 39,
    contextNote:
      "Puget Sound tech and maritime economy paired with agricultural Eastern Washington counties.",
    keywords: ["wa", "pacific northwest"],
  },
  {
    id: "us-co",
    name: "Colorado",
    shortName: "Colorado",
    level: "state",
    parentId: "us",
    countryCode: "US",
    populationLabel: "5.9M",
    medianGrade: 9.0,
    stdDevGrade: 2.5,
    lowLiteracyShare: 14,
    bachelorsPlusShare: 44,
    contextNote:
      "Educated Front Range suburbs alongside mountain resort and eastern plains counties.",
    keywords: ["co", "mountain west"],
  },

  // Municipalities & Counties (Zoom-in local level)
  {
    id: "us-va-arlington",
    name: "Arlington County, VA",
    shortName: "Arlington, VA",
    level: "municipality",
    parentId: "us-va",
    countryCode: "US",
    populationLabel: "238K",
    medianGrade: 11.2,
    stdDevGrade: 2.3,
    lowLiteracyShare: 9,
    bachelorsPlusShare: 77,
    contextNote:
      "One of the most formally educated counties in the US; readers handle technical terms easily yet still skim fast on phones.",
    keywords: ["arlington", "nova", "northern virginia", "county"],
  },
  {
    id: "us-va-fairfax",
    name: "Fairfax County, VA",
    shortName: "Fairfax County, VA",
    level: "municipality",
    parentId: "us-va",
    countryCode: "US",
    populationLabel: "1.14M",
    medianGrade: 10.3,
    stdDevGrade: 2.6,
    lowLiteracyShare: 13,
    bachelorsPlusShare: 64,
    contextNote:
      "Affluent suburban workforce with substantial multilingual immigrant families; clarity beats bureaucratic jargon.",
    keywords: ["fairfax", "nova", "suburb"],
  },
  {
    id: "us-va-danville",
    name: "Danville, VA",
    shortName: "Danville, VA",
    level: "municipality",
    parentId: "us-va",
    countryCode: "US",
    populationLabel: "42K",
    medianGrade: 7.2,
    stdDevGrade: 2.4,
    lowLiteracyShare: 27,
    bachelorsPlusShare: 19,
    contextNote:
      "Small Southside city transitioning from legacy textiles; plain, concrete sentences about local jobs and costs land best.",
    keywords: ["danville", "southside", "rural"],
  },
  {
    id: "us-mi-detroit",
    name: "Detroit, MI",
    shortName: "Detroit, MI",
    level: "municipality",
    parentId: "us-mi",
    countryCode: "US",
    populationLabel: "633K",
    medianGrade: 6.9,
    stdDevGrade: 2.5,
    lowLiteracyShare: 36,
    bachelorsPlusShare: 17,
    contextNote:
      "High local literacy need: reaching 80% of adult residents requires ~5th-to-6th grade sentence structure and everyday words.",
    keywords: ["detroit", "wayne county", "city"],
  },
  {
    id: "us-mi-ann-arbor",
    name: "Ann Arbor, MI",
    shortName: "Ann Arbor, MI",
    level: "municipality",
    parentId: "us-mi",
    countryCode: "US",
    populationLabel: "123K",
    medianGrade: 11.1,
    stdDevGrade: 2.1,
    lowLiteracyShare: 7,
    bachelorsPlusShare: 78,
    contextNote:
      "University town with very high reading fluency; readers scrutinize vague claims and expect substantive evidence.",
    keywords: ["ann arbor", "washtenaw", "college"],
  },
  {
    id: "us-mi-macomb",
    name: "Macomb County, MI",
    shortName: "Macomb County, MI",
    level: "municipality",
    parentId: "us-mi",
    countryCode: "US",
    populationLabel: "876K",
    medianGrade: 8.2,
    stdDevGrade: 2.4,
    lowLiteracyShare: 17,
    bachelorsPlusShare: 27,
    contextNote:
      "Classic bellwether suburban/working-class county; straightforward kitchen-table language strongly outperforms consultant-speak.",
    keywords: ["macomb", "bellwether", "suburb", "warren"],
  },
  {
    id: "us-pa-philadelphia",
    name: "Philadelphia, PA",
    shortName: "Philadelphia, PA",
    level: "municipality",
    parentId: "us-pa",
    countryCode: "US",
    populationLabel: "1.55M",
    medianGrade: 7.6,
    stdDevGrade: 2.9,
    lowLiteracyShare: 28,
    bachelorsPlusShare: 34,
    contextNote:
      "Wide neighborhood spread between Center City professionals and working-class wards; target Grade 6-7 for citywide reach.",
    keywords: ["philly", "philadelphia", "city"],
  },
  {
    id: "us-pa-erie",
    name: "Erie County, PA",
    shortName: "Erie County, PA",
    level: "municipality",
    parentId: "us-pa",
    countryCode: "US",
    populationLabel: "268K",
    medianGrade: 8.1,
    stdDevGrade: 2.4,
    lowLiteracyShare: 18,
    bachelorsPlusShare: 28,
    contextNote:
      "Bellwether Great Lakes county mixing manufacturing, healthcare, and rural voters; concise, direct claims travel well.",
    keywords: ["erie", "bellwether", "swing"],
  },
  {
    id: "us-pa-pittsburgh",
    name: "Pittsburgh (Allegheny County), PA",
    shortName: "Pittsburgh, PA",
    level: "municipality",
    parentId: "us-pa",
    countryCode: "US",
    populationLabel: "1.23M",
    medianGrade: 9.0,
    stdDevGrade: 2.5,
    lowLiteracyShare: 14,
    bachelorsPlusShare: 45,
    contextNote:
      "Eds-and-meds metro with deep union and neighborhood roots; avoid coastal buzzwords while keeping arguments crisp.",
    keywords: ["pittsburgh", "allegheny", "city"],
  },
  {
    id: "us-wi-milwaukee",
    name: "Milwaukee, WI",
    shortName: "Milwaukee, WI",
    level: "municipality",
    parentId: "us-wi",
    countryCode: "US",
    populationLabel: "561K",
    medianGrade: 7.7,
    stdDevGrade: 2.7,
    lowLiteracyShare: 25,
    bachelorsPlusShare: 27,
    contextNote:
      "Urban Midwest readership where short, concrete sentences keep civic mailers and digital ads broadly accessible.",
    keywords: ["milwaukee", "city"],
  },
  {
    id: "us-wi-madison",
    name: "Madison (Dane County), WI",
    shortName: "Madison, WI",
    level: "municipality",
    parentId: "us-wi",
    countryCode: "US",
    populationLabel: "575K",
    medianGrade: 10.2,
    stdDevGrade: 2.2,
    lowLiteracyShare: 9,
    bachelorsPlusShare: 55,
    contextNote:
      "State capital and university county with high reading fluency and civic detail orientation.",
    keywords: ["madison", "dane county"],
  },
  {
    id: "us-fl-miami-dade",
    name: "Miami-Dade County, FL",
    shortName: "Miami-Dade, FL",
    level: "municipality",
    parentId: "us-fl",
    countryCode: "US",
    populationLabel: "2.69M",
    medianGrade: 7.0,
    stdDevGrade: 3.0,
    lowLiteracyShare: 35,
    bachelorsPlusShare: 33,
    contextNote:
      "Majority-bilingual metro where idioms, dense subordinate clauses, and multi-syllable jargon create immediate friction for English readers.",
    keywords: ["miami", "dade", "bilingual", "south florida"],
  },
  {
    id: "us-fl-orlando",
    name: "Orlando (Orange County), FL",
    shortName: "Orlando, FL",
    level: "municipality",
    parentId: "us-fl",
    countryCode: "US",
    populationLabel: "1.47M",
    medianGrade: 8.0,
    stdDevGrade: 2.7,
    lowLiteracyShare: 23,
    bachelorsPlusShare: 37,
    contextNote:
      "Service-economy and bilingual I-4 corridor metro; scannable structure and clear benefits outperform dense paragraphs.",
    keywords: ["orlando", "orange county", "i-4"],
  },
  {
    id: "us-tx-austin",
    name: "Austin (Travis County), TX",
    shortName: "Austin, TX",
    level: "municipality",
    parentId: "us-tx",
    countryCode: "US",
    populationLabel: "1.34M",
    medianGrade: 9.5,
    stdDevGrade: 2.8,
    lowLiteracyShare: 17,
    bachelorsPlusShare: 55,
    contextNote:
      "High-education tech and state capital core alongside lower-income East and South neighborhoods; aim near Grade 7.5 for citywide ballots.",
    keywords: ["austin", "travis county"],
  },
  {
    id: "us-tx-houston",
    name: "Houston (Harris County), TX",
    shortName: "Houston, TX",
    level: "municipality",
    parentId: "us-tx",
    countryCode: "US",
    populationLabel: "4.84M",
    medianGrade: 7.5,
    stdDevGrade: 3.1,
    lowLiteracyShare: 31,
    bachelorsPlusShare: 33,
    contextNote:
      "Highly diverse energy, medical, and multilingual workforce; keeping copy near Grade 6-7 unlocks massive added reach.",
    keywords: ["houston", "harris county"],
  },
  {
    id: "us-tx-el-paso",
    name: "El Paso County, TX",
    shortName: "El Paso, TX",
    level: "municipality",
    parentId: "us-tx",
    countryCode: "US",
    populationLabel: "869K",
    medianGrade: 6.8,
    stdDevGrade: 2.8,
    lowLiteracyShare: 37,
    bachelorsPlusShare: 26,
    contextNote:
      "Bilingual border community where direct syntax and familiar vocabulary prevent drop-off in English-language outreach.",
    keywords: ["el paso", "border", "bilingual"],
  },
  {
    id: "us-ca-sf",
    name: "San Francisco, CA",
    shortName: "San Francisco, CA",
    level: "municipality",
    parentId: "us-ca",
    countryCode: "US",
    populationLabel: "809K",
    medianGrade: 10.1,
    stdDevGrade: 3.1,
    lowLiteracyShare: 18,
    bachelorsPlusShare: 60,
    contextNote:
      "High tech/professional attainment paired with multilingual Chinatown, Mission, and Bayview communities; beware insider acronyms.",
    keywords: ["sf", "san francisco", "bay area"],
  },
  {
    id: "us-ca-la",
    name: "Los Angeles County, CA",
    shortName: "Los Angeles, CA",
    level: "municipality",
    parentId: "us-ca",
    countryCode: "US",
    populationLabel: "9.66M",
    medianGrade: 7.4,
    stdDevGrade: 3.2,
    lowLiteracyShare: 33,
    bachelorsPlusShare: 35,
    contextNote:
      "Vast multilingual county where reaching 75-80% of adults requires crisp 5th-to-6th grade phrasing.",
    keywords: ["la", "los angeles", "socal"],
  },
  {
    id: "us-ca-fresno",
    name: "Fresno County, CA",
    shortName: "Fresno County, CA",
    level: "municipality",
    parentId: "us-ca",
    countryCode: "US",
    populationLabel: "1.02M",
    medianGrade: 6.7,
    stdDevGrade: 2.9,
    lowLiteracyShare: 38,
    bachelorsPlusShare: 23,
    contextNote:
      "Central Valley agricultural and service hub; plain active voice and concrete everyday terms dramatically outperform policy prose.",
    keywords: ["fresno", "central valley"],
  },
  {
    id: "us-ny-manhattan",
    name: "Manhattan (New York County), NY",
    shortName: "Manhattan, NY",
    level: "municipality",
    parentId: "us-ny",
    countryCode: "US",
    populationLabel: "1.60M",
    medianGrade: 10.3,
    stdDevGrade: 3.1,
    lowLiteracyShare: 18,
    bachelorsPlusShare: 63,
    contextNote:
      "Fast-skimming professionals plus Uptown bilingual neighborhoods; crisp economy of words beats bloated prose for every percentile.",
    keywords: ["manhattan", "nyc", "new york city"],
  },
  {
    id: "us-ny-brooklyn",
    name: "Brooklyn (Kings County), NY",
    shortName: "Brooklyn, NY",
    level: "municipality",
    parentId: "us-ny",
    countryCode: "US",
    populationLabel: "2.56M",
    medianGrade: 8.0,
    stdDevGrade: 3.1,
    lowLiteracyShare: 28,
    bachelorsPlusShare: 41,
    contextNote:
      "Sharp literacy divergence across neighborhoods; writing around Grade 6.5-7 keeps messages inclusive borough-wide.",
    keywords: ["brooklyn", "kings county", "nyc"],
  },
  {
    id: "us-ny-bronx",
    name: "The Bronx (Bronx County), NY",
    shortName: "The Bronx, NY",
    level: "municipality",
    parentId: "us-ny",
    countryCode: "US",
    populationLabel: "1.36M",
    medianGrade: 6.5,
    stdDevGrade: 2.8,
    lowLiteracyShare: 42,
    bachelorsPlusShare: 21,
    contextNote:
      "High bilingual and working-class share; short sentences, concrete verbs, and zero bureaucratic nouns are essential for broad reach.",
    keywords: ["bronx", "nyc"],
  },
  {
    id: "us-ga-atlanta",
    name: "Atlanta (Fulton County), GA",
    shortName: "Atlanta, GA",
    level: "municipality",
    parentId: "us-ga",
    countryCode: "US",
    populationLabel: "1.08M",
    medianGrade: 9.2,
    stdDevGrade: 2.9,
    lowLiteracyShare: 18,
    bachelorsPlusShare: 56,
    contextNote:
      "Highly educated metro core with uneven neighborhood access; punchy, plain arguments connect across North and South Fulton.",
    keywords: ["atlanta", "fulton county"],
  },
  {
    id: "us-az-maricopa",
    name: "Phoenix (Maricopa County), AZ",
    shortName: "Maricopa County, AZ",
    level: "municipality",
    parentId: "us-az",
    countryCode: "US",
    populationLabel: "4.59M",
    medianGrade: 8.2,
    stdDevGrade: 2.8,
    lowLiteracyShare: 21,
    bachelorsPlusShare: 35,
    contextNote:
      "Decisive swing county mixing suburban newcomers, retirees, and bilingual households; practical, low-jargon messaging wins attention.",
    keywords: ["phoenix", "maricopa", "scottsdale", "mesa", "swing"],
  },
  {
    id: "us-nc-wake",
    name: "Raleigh (Wake County), NC",
    shortName: "Wake County, NC",
    level: "municipality",
    parentId: "us-nc",
    countryCode: "US",
    populationLabel: "1.19M",
    medianGrade: 9.8,
    stdDevGrade: 2.4,
    lowLiteracyShare: 12,
    bachelorsPlusShare: 56,
    contextNote:
      "Fast-growing Research Triangle county with high college attainment and pragmatic suburban readers.",
    keywords: ["raleigh", "wake county", "triangle"],
  },
  {
    id: "us-oh-cuyahoga",
    name: "Cleveland (Cuyahoga County), OH",
    shortName: "Cleveland, OH",
    level: "municipality",
    parentId: "us-oh",
    countryCode: "US",
    populationLabel: "1.23M",
    medianGrade: 8.1,
    stdDevGrade: 2.7,
    lowLiteracyShare: 22,
    bachelorsPlusShare: 35,
    contextNote:
      "Healthcare and manufacturing metro where concrete local outcomes outperform abstract institutional language.",
    keywords: ["cleveland", "cuyahoga"],
  },
  {
    id: "us-wv-mcdowell",
    name: "McDowell County, WV",
    shortName: "McDowell County, WV",
    level: "municipality",
    parentId: "us-wv",
    countryCode: "US",
    populationLabel: "17.5K",
    medianGrade: 6.4,
    stdDevGrade: 2.2,
    lowLiteracyShare: 36,
    bachelorsPlusShare: 8,
    contextNote:
      "Rural coalfield county where direct 5th-to-6th grade plain speech is required to communicate respectfully and clearly.",
    keywords: ["mcdowell", "appalachia", "rural"],
  },
  {
    id: "us-ma-boston",
    name: "Boston (Suffolk County), MA",
    shortName: "Boston, MA",
    level: "municipality",
    parentId: "us-ma",
    countryCode: "US",
    populationLabel: "766K",
    medianGrade: 9.0,
    stdDevGrade: 3.0,
    lowLiteracyShare: 20,
    bachelorsPlusShare: 52,
    contextNote:
      "Dense academic and biotech workforce beside multilingual neighborhood wards; avoid ivory-tower phrasing on citywide issues.",
    keywords: ["boston", "suffolk"],
  },
  {
    id: "us-il-chicago",
    name: "Chicago (Cook County), IL",
    shortName: "Chicago, IL",
    level: "municipality",
    parentId: "us-il",
    countryCode: "US",
    populationLabel: "5.09M",
    medianGrade: 8.1,
    stdDevGrade: 2.9,
    lowLiteracyShare: 24,
    bachelorsPlusShare: 41,
    contextNote:
      "Diverse neighborhoods spanning Loop professionals to South and West Side families; Grade 6.5-7 hits broad civic comprehension.",
    keywords: ["chicago", "cook county"],
  },
  {
    id: "us-wa-seattle",
    name: "Seattle (King County), WA",
    shortName: "Seattle, WA",
    level: "municipality",
    parentId: "us-wa",
    countryCode: "US",
    populationLabel: "2.27M",
    medianGrade: 9.9,
    stdDevGrade: 2.5,
    lowLiteracyShare: 12,
    bachelorsPlusShare: 55,
    contextNote:
      "High literacy tech metro with active civic readership; readers still reject bloated corporate or bureaucratic copy.",
    keywords: ["seattle", "king county"],
  },
  {
    id: "us-co-denver",
    name: "Denver, CO",
    shortName: "Denver, CO",
    level: "municipality",
    parentId: "us-co",
    countryCode: "US",
    populationLabel: "717K",
    medianGrade: 9.4,
    stdDevGrade: 2.7,
    lowLiteracyShare: 15,
    bachelorsPlusShare: 54,
    contextNote:
      "Young, mobile urban readership; sharp, scannable prose holds attention better than formal policy statements.",
    keywords: ["denver", "front range"],
  },
  {
    id: "ca-toronto",
    name: "Toronto, ON",
    shortName: "Toronto, ON",
    level: "municipality",
    parentId: "ca",
    countryCode: "CA",
    populationLabel: "2.93M",
    medianGrade: 8.8,
    stdDevGrade: 2.9,
    lowLiteracyShare: 19,
    bachelorsPlusShare: 48,
    contextNote:
      "Highly educated yet majority-immigrant city; plain idioms and uncluttered sentences maximize comprehension.",
    keywords: ["toronto", "ontario", "canada"],
  },
  {
    id: "uk-london",
    name: "Greater London, UK",
    shortName: "London, UK",
    level: "municipality",
    parentId: "uk",
    countryCode: "GB",
    populationLabel: "8.87M",
    medianGrade: 8.9,
    stdDevGrade: 2.9,
    lowLiteracyShare: 18,
    bachelorsPlusShare: 52,
    contextNote:
      "Global city with high degree share alongside wide borough-by-borough English literacy variation.",
    keywords: ["london", "uk", "britain"],
  },
];

export const DEFAULT_REGION_ID = "us-pa-erie";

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

export function searchRegions(query: string): RegionProfile[] {
  const q = query.trim().toLowerCase();
  if (!q) return REGIONS;
  return REGIONS.filter((region) => {
    const parent = region.parentId ? getRegionById(region.parentId) : null;
    const haystack = [
      region.name,
      region.shortName,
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

/**
 * Rational approximation of the standard normal inverse CDF (Peter John Acklam).
 * Accurate to ~1e-9 across (0, 1).
 */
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

/** Standard normal CDF via Abramowitz & Stegun 7.1.26 error-function approximation. */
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

/**
 * Given a target % of local adults to reach (e.g. 80% reach = 20th-percentile reader),
 * compute the target comfortable reading grade level.
 */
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

/**
 * Given a draft's reading grade level, estimate the % of local adults who can
 * read it comfortably without significant friction.
 */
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
    const density = Math.exp(-0.5 * z * z) / (region.stdDevGrade * Math.sqrt(2 * Math.PI));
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
  if (grade < 5.5) return "Elementary plain language";
  if (grade < 7.0) return "Upper elementary / broad civic";
  if (grade < 8.5) return "Middle school / mainstream news";
  if (grade < 10.5) return "Early high school / general trade";
  if (grade < 12.5) return "Upper high school / broadsheet";
  return "College / specialist prose";
}
