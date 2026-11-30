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
  /\bmixed[- ]signal/i,
  /\bpower\s*electronics/i,
  /\bpower\s*engineering/i,
  /\bate\b/i,
  /\bhw\b/i,
  /\bsystem\s*test/i,
  /\btest\s*(rig|engineer|automation)/i,
  /\binterconnect\b/i,
  /\bharness\b/i,
  /\bbring[- ]?up\b/i,
  /\bcontrol\s*engineer/i,
  /\banalog\b/i,
  /\belectro[- ]?optics?\b/i,
  /\bc#\b/i,
  /\bpython\b/i,
  /\bcyber/i,
  /\bnetwork\s*(&|and)?\s*information\s*security/i,
  /\belectrical/i,
  /\belectronics/i,
];

const NON_ENGINEER_LEVEL_PATTERNS = [
  /\bpractical\s*engineer/i,
  /\btechnician\b/i,
  /\btechnologist\b/i,
  /\bstudent\b/i,
  /\bintern(ship)?\b/i,
  /הנדסאי/,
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
  /\bsenior\b/i,
  /\bsr\.?\b/i,
  /\barchitect\b/i,
  /\bteam\s*lead(er)?\b/i,
  /\btech\s*lead\b/i,
  /\bgroup\s*lead\b/i,
  /\blead\s*engineer\b/i,
  /\bmanager\b/i,
  /\bprincipal\b/i,
  /\bstaff\b/i,
  /\bdirector\b/i,
  /\bvp\b/i,
  /\bvice\s*president\b/i,
  /\bhead\s*of\b/i,
  /\bchief\b/i,
  /\bdistinguished\b/i,
  /\bfellow\b/i,
];

const CENTRAL_ISRAEL_FALLBACKS = [
  "tel aviv",
  "tel-aviv",
  "tel aviv district",
  "tel aviv-jaffa",
  "tel aviv-yafo",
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
  "yehud-monosson",
  "yehud monosson",
  "or yehuda",
  "lod",
  "rosh haayin",
  "rosh ha'ayin",
  "airport city",
  "givatayim",
  "giv'atayim",
  "bat yam",
  "shoham",
  "kiryat ono",
  "ramla",
  "kfar netter",
  "beit yanai",
  "beit yanni",
  "even yehuda",
  "kadima",
  "kfar yona",
  "tel mond",
  "givat shmuel",
  "azor",
  "gan yavne",
  "gedera",
  "mazkeret batya",
];

const NON_CENTRAL_ISRAEL_CITIES = [
  "haifa",
  "yokneam",
  "yoqneam",
  "jerusalem",
  "beer sheva",
  "be'er sheva",
  "beersheba",
  "migdal haemek",
  "migdal ha'emek",
  "kiryat gat",
  "caesarea",
  "eilat",
  "karmiel",
  "tiberias",
  "nazareth",
  "afula",
  "ashkelon",
  "sderot",
  "nahariya",
  "akko",
  "acre",
  "hadera",
  "zichron yaakov",
  "pardes hanna",
  "kiryat shmona",
  "safed",
  "tzfat",
  "arad",
  "dimona",
  "omer",
  "lehavim",
  "meitar",
  "nesher",
  "tirat carmel",
  "kiryat bialik",
  "kiryat motzkin",
  "kiryat yam",
  "kiryat ata",
  "ma'alot",
  "misgav",
  "ramat yishai",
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
 * Strictly requires Central Israel (or generic "Israel" when no non-Central city is present).
 * Rejects Haifa, Yokneam, Jerusalem, North, and South cities unless a Central Israel city is also listed.
 */
export function matchesLocation(
  locationText: string,
  targetLocations: string[]
): boolean {
  const loc = locationText.toLowerCase().trim();
  if (!loc) return false;

  const centralCandidates = new Set<string>([
    ...CENTRAL_ISRAEL_FALLBACKS,
    ...targetLocations
      .map((l) => l.toLowerCase().trim())
      .filter((l) => l && l !== "israel"),
  ]);

  let hasCentralCity = false;
  for (const candidate of centralCandidates) {
    if (loc.includes(candidate)) {
      hasCentralCity = true;
      break;
    }
  }

  if (hasCentralCity) return true;

  const hasNonCentralCity = NON_CENTRAL_ISRAEL_CITIES.some((c) => loc.includes(c));
  if (hasNonCentralCity) return false;

  return /\bisrael\b/i.test(loc);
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

export function isNonBscOrStudentRole(title: string): boolean {
  const lower = title.toLowerCase().trim();
  if (!lower) return false;
  return NON_ENGINEER_LEVEL_PATTERNS.some((pattern) => pattern.test(lower));
}

export function isRelevantEngineeringRole(
  title: string,
  keywords: string[]
): boolean {
  const lower = title.toLowerCase().trim();
  if (!lower) return false;

  if (isChipDesignRole(lower)) return false;
  if (isNonBscOrStudentRole(lower)) return false;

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
 * Excludes clearly over-senior titles (Senior, Architect, Lead, Manager, Principal, Director, VP)
 * when targeting entry/junior roles.
 */
export function isOverSeniorRole(title: string, seniority: string): boolean {
  const normalizedSeniority = seniority.toLowerCase().trim();
  if (normalizedSeniority !== "junior" && normalizedSeniority !== "entry") {
    return false;
  }
  return OVER_SENIOR_TITLE_PATTERNS.some((pattern) => pattern.test(title));
}

const EXPERIENCE_REQUIREMENT_PATTERNS = [
  /\b(\d{1,2})\s*\+\s*years?(?:\s+of)?(?:\s+[a-z0-9/+&.,()-]+){0,6}\s+experience\b/gi,
  /\b(\d{1,2})\s*(?:-|–|—|to)\s*\d{1,2}\s*\+?\s*years?(?:\s+of)?(?:\s+[a-z0-9/+&.,()-]+){0,6}\s+experience\b/gi,
  /\b(?:at\s+least|minimum(?:\s+of)?|min\.?)\s*(\d{1,2})\s*\+?\s*years?(?:\s+of)?(?:\s+[a-z0-9/+&.,()-]+){0,5}\s*(?:experience|exp\.)?\b/gi,
  /\bexperience(?:\s+of)?(?:\s+at\s+least)?\s*:?\s*(\d{1,2})\s*\+?\s*years?\b/gi,
  /\b(\d{1,2})\s*\+?\s*years?\s+(?:of\s+)?(?:hands[- ]on|industry|relevant|practical|professional|proven|working)\s+experience\b/gi,
];

/**
 * Extracts the lowest minimum years-of-experience requirement mentioned in a job description,
 * returning null if no numeric experience requirement is detected.
 * If multiple requirements appear (e.g. "15+ years..., including 7+ years in..."), returns the highest minimum bar
 * that applies to the role, or ignores numbers > 25 (e.g. years/company age).
 */
export function extractMinRequiredYears(description: string): number | null {
  if (!description) return null;

  let maxRequirement: number | null = null;
  const lines = description.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    // Skip company marketing boilerplate ("founded 20 years ago", "over 15 years in the market")
    if (/\b(founded|established|in business|in the market|company history|track record of)\b/i.test(line)) {
      continue;
    }

    for (const pattern of EXPERIENCE_REQUIREMENT_PATTERNS) {
      pattern.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = pattern.exec(line)) !== null) {
        const years = Number(m[1]);
        if (!Number.isFinite(years) || years <= 0 || years > 25) continue;
        if (maxRequirement === null || years > maxRequirement) {
          maxRequirement = years;
        }
      }
    }
  }

  return maxRequirement;
}

/**
 * Returns true if the role explicitly requires more years of experience than allowed for the target seniority.
 * For junior/entry roles, defaults to rejecting requirements of 4+ years (maxMinYears = 3).
 */
export function requiresTooMuchExperience(
  description: string,
  seniority: string,
  maxMinYears = 3
): boolean {
  const normalizedSeniority = seniority.toLowerCase().trim();
  if (normalizedSeniority !== "junior" && normalizedSeniority !== "entry") {
    return false;
  }
  const required = extractMinRequiredYears(description);
  return required !== null && required > maxMinYears;
}

const PRE_RANK_HIGH_FIT_PATTERNS = [
  /\bboard\s*design/i,
  /\bpcb\b/i,
  /\brf\b/i,
  /\bsystem\s*engineer/i,
  /\bsystems\s*engineer/i,
  /\bhardware\b/i,
  /\bembedded\b/i,
  /\bvalidation\b/i,
  /\bintegration\b/i,
  /\belectrical\b/i,
];

/**
 * Ranks candidate jobs by title relevance & description richness before capping MAX_JOBS_PER_RUN,
 * so your best target roles are always scored by Gemini first.
 */
export function preRankJobs<T extends { title: string; description: string }>(
  jobs: T[],
  config: { keywords: string[] }
): T[] {
  const scoreTitle = (job: T): number => {
    const title = job.title.toLowerCase();
    let score = 0;

    for (const kw of config.keywords) {
      const clean = kw.toLowerCase().trim();
      if (clean && title.includes(clean)) score += 25;
    }

    for (const pat of PRE_RANK_HIGH_FIT_PATTERNS) {
      if (pat.test(title)) score += 10;
    }

    if (/\b(junior|entry|graduate|new grad)\b/i.test(title)) {
      score += 15;
    }

    if ((job.description || "").trim().length >= 250) {
      score += 10;
    }

    return score;
  };

  return [...jobs].sort((a, b) => scoreTitle(b) - scoreTitle(a));
}
