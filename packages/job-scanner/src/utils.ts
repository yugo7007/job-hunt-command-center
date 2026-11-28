const NON_ENGINEERING_TITLE_PATTERNS = [
  /\bhr\b/i,
  /\bhuman resources\b/i,
  /\brecruiter\b/i,
  /\btalent acquisition\b/i,
  /\baccountant\b/i,
  /\bcontroller\b/i,
  /\bpayroll\b/i,
  /\bfinance\b/i,
  /\blegal\b/i,
  /\bcounsel\b/i,
  /\bsales\b/i,
  /\bmarketing\b/i,
  /\bbusiness partner\b/i,
  /\boffice manager\b/i,
  /\bmaterial and production planner\b/i,
];

const CORE_ENGINEERING_PATTERNS = [
  /\bsystem\s*engineer/i,
  /\bsystems\s*engineer/i,
  /\brf\b/i,
  /\bembedded\b/i,
  /\bhardware\b/i,
  /\bboard\s*design/i,
  /\bpcb\b/i,
  /\blayout\b/i,
  /\bfirmware\b/i,
  /\bfpga\b/i,
  /\bsignal\s*processing/i,
  /\bwireless\b/i,
  /\btelecommunication/i,
  /\bcommunication\s*engineer/i,
  /\bvalidation\b/i,
  /\bintegration\b/i,
  /\bpractical\s*engineer/i,
  /\bmixed[- ]signal/i,
  /\bpower\s*electronics/i,
  /\bc#\b/i,
  /\bpython\b/i,
  /\bcyber/i,
  /\bnetwork\s*(&|and)?\s*information\s*security/i,
  /\belectrical/i,
  /\belectronics/i,
];

const EXCLUDED_CHIP_DESIGN_PATTERNS = [
  /\bchip\s*design/i,
  /\bchip\s*architect/i,
  /\b(analog|digital|rf)\s*chip\b/i,
  /\bsoc\b/i,
  /\basic\b/i,
  /\bvlsi\b/i,
  /\brtl\b/i,
  /\bsilicon\b/i,
  /\bic\s*(design|layout|practical|verification|engineer|architect|mask)\b/i,
  /\b(analog|custom|vlsi|ic)\s*layout\b/i,
  /\b(design|pre[- ]?silicon|post[- ]?silicon|formal|uvm)\s*verification\b/i,
  /\bphysical\s*design\b/i,
  /\bmask\s*design/i,
  /\bdft\b/i,
  /\bplace\s*(&|and)\s*route\b/i,
  /\bsta\s*engineer\b/i,
];

const STAFFING_AGENCY_NAMES = [
  "gotfriends",
  "got friends",
  "ethosia",
  "maof",
  "מעוף",
  "seev",
  "see.v",
  "see v",
  "nisha",
  "נישה",
  "dialog",
  "דיאלוג",
  "cps jobs",
  "jobinfo",
  "sqlink",
  "experis",
  "manpower",
  "randstad",
  "hever",
  "חבר",
  "danel",
  "דנאל",
  "ors",
  "log-on",
  "logon",
  "prologic",
  "netos",
  "alljobs",
  "drushim",
  "jobmaster",
  "adam milo",
  "woo.io",
  "talenting",
  "headhunt",
  "techit",
  "svcollege",
  "matrix",
];

const STAFFING_DESCRIPTION_PATTERNS = [
  /\b(recruitment|recruiting|staffing|placement|headhunting)\s+(agency|firm|company)\b/i,
  /\bour client is (looking|hiring|seeking)\b/i,
  /\bfor one of our clients\b/i,
  /\bon behalf of (our|a) client\b/i,
  /חברת השמה/,
  /כוח אדם/,
  /עבור לקוח שלנו/,
];

const OVER_SENIOR_TITLE_PATTERNS = [
  /\bprincipal\b/i,
  /\bstaff\b/i,
  /\bdirector\b/i,
  /\bvp\b/i,
  /\bvice president\b/i,
  /\bhead of\b/i,
  /\bchief\b/i,
  /\bdistinguished\b/i,
  /\bfellow\b/i,
];

const CENTRAL_ISRAEL_FALLBACKS = [
  "israel",
  "tel aviv",
  "tel aviv district",
  "herzliya",
  "herzliyya",
  "kfar saba",
  "rishon lezion",
  "rehovot",
  "ness ziona",
  "nes ziona",
  "beer yaakov",
  "be'er ya'akov",
  "ashdod",
  "raanana",
  "ra'anana",
  "petah tikva",
  "petah tikwa",
  "netanya",
  "ramat hasharon",
  "hod hasharon",
  "holon",
  "ramat gan",
  "bnei brak",
  "modiin",
  "yavne",
  "center district",
  "central district",
  "yehud",
  "or yehuda",
  "lod",
  "rosh haayin",
  "airport city",
  "givatayim",
  "bat yam",
  "shoham",
  "kiryat ono",
  "ramla",
  "kfar netter",
  "haifa",
  "jerusalem",
  "yokneam",
  "caesarea",
];

export function stripHtml(input: string): string {
  if (!input) return "";

  const decoded = input
    .replace(/\\u003C/gi, "<")
    .replace(/\\u003E/gi, ">")
    .replace(/\\u0026/gi, "&")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ");

  return decoded
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/(p|div|li|h[1-6]|tr|br\s*\/?)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Strictly requires Israel or a configured Israeli city (ignores global/EMEA/Anywhere-only listings).
 */
export function matchesLocation(
  locationText: string,
  targetLocations: string[]
): boolean {
  const loc = locationText.toLowerCase().trim();
  if (!loc) return false;

  const candidates = new Set<string>([
    ...CENTRAL_ISRAEL_FALLBACKS,
    ...targetLocations.map((l) => l.toLowerCase().trim()).filter(Boolean),
  ]);

  for (const candidate of candidates) {
    if (loc.includes(candidate)) return true;
  }

  return false;
}

export function isChipDesignRole(title: string): boolean {
  const lower = title.toLowerCase().trim();
  if (!lower) return false;
  return EXCLUDED_CHIP_DESIGN_PATTERNS.some((pattern) => pattern.test(lower));
}

export function isStaffingAgency(company: string, description = ""): boolean {
  const compLower = company.toLowerCase().trim();
  if (!compLower) return false;

  if (
    STAFFING_AGENCY_NAMES.some(
      (agency) => compLower === agency || compLower.includes(agency)
    )
  ) {
    return true;
  }

  if (
    /\b(staffing|recruiting|recruitment|headhunt|talent acquisition|placement|hr solutions)\b/i.test(
      compLower
    )
  ) {
    return true;
  }

  if (description) {
    return STAFFING_DESCRIPTION_PATTERNS.some((pattern) => pattern.test(description));
  }

  return false;
}

export function isRelevantEngineeringRole(
  title: string,
  keywords: string[]
): boolean {
  const lower = title.toLowerCase().trim();
  if (!lower) return false;

  if (isChipDesignRole(lower)) return false;

  for (const excluded of NON_ENGINEERING_TITLE_PATTERNS) {
    if (excluded.test(lower)) return false;
  }

  for (const kw of keywords) {
    const clean = kw.toLowerCase().trim();
    if (clean && lower.includes(clean)) return true;
  }

  for (const pattern of CORE_ENGINEERING_PATTERNS) {
    if (pattern.test(lower)) return true;
  }

  return false;
}

/**
 * Excludes clearly over-senior titles (e.g. Principal, Director, VP) when targeting entry/junior roles.
 */
export function isOverSeniorRole(title: string, seniority: string): boolean {
  const normalizedSeniority = seniority.toLowerCase().trim();
  if (normalizedSeniority !== "junior" && normalizedSeniority !== "entry") {
    return false;
  }
  return OVER_SENIOR_TITLE_PATTERNS.some((pattern) => pattern.test(title));
}
