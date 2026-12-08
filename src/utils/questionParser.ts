import type {
  AnswerStatus,
  DifficultyLevel,
  OptionKey,
  ParsedQuestion,
  RawQuestionItem,
  SubjectSlug,
  TimeBucket,
} from '../types/pyq';

export const SUBJECT_LABELS: Record<SubjectSlug, string> = {
  polity: 'Polity & Governance',
  economy: 'Economy',
  history: 'History & Culture',
  geography: 'Geography',
  environment: 'Environment & Ecology',
  science: 'Science & Tech',
  current: 'Current Affairs & IR',
  aptitude: 'Aptitude & Reasoning',
};

export const SUBJECT_SLUGS: SubjectSlug[] = [
  'polity',
  'economy',
  'history',
  'geography',
  'environment',
  'science',
  'current',
  'aptitude',
];

interface TopicRule {
  subjectSlug: SubjectSlug;
  topic: string;
  weight: number;
  patterns: RegExp[];
}

const TOPIC_RULES: TopicRule[] = [
  // --- Aptitude & Reasoning (mostly 1995-2010 GS Paper I quant/logic) ---
  {
    subjectSlug: 'aptitude',
    topic: 'Quantitative Aptitude',
    weight: 4,
    patterns: [
      /\b(average age|compound interest|simple interest|selling price|cost price|profit per cent|loss per cent|percentage increase|km\/h|speed of the train|pipes? and cistern|surface area|circumference|radius of|perimeter|diagonal of|probability that|how many ways|permutation|combination|divisible by|remainder when)\b/i,
      /\b(rupees|₹|rs\.?)\s*\d+.*\b(per cent|%|profit|loss|interest|discount|ratio)\b/i,
      /\b(total marks|average of \d+|ratio of .* is \d+:\d+|works? in \d+ days|completes? a piece of work)\b/i,
    ],
  },
  {
    subjectSlug: 'aptitude',
    topic: 'Logical & Analytical Reasoning',
    weight: 4,
    patterns: [
      /\b(occupies the \d+(st|nd|rd|th) position|missing number|next term in the series|in a certain code|coded as|blood relation|brother of|sister of|facing north|facing south|clock|mirror image|dice|cube painted|venn diagram|traffic light takes)\b/i,
      /\b(four persons [A-D]|six persons|sitting in a row|circular table|if A is taller than B|which letter occupies)\b/i,
    ],
  },

  // --- Polity & Governance ---
  {
    subjectSlug: 'polity',
    topic: 'Constitutional Framework & Amendments',
    weight: 3,
    patterns: [
      /\b(constitution of india|constitutional amendment|basic structure|preamble|first schedule|seventh schedule|eighth schedule|ninth schedule|tenth schedule|anti-defection|article \d+|constituent assembly|objective resolution|union list|state list|concurrent list)\b/i,
    ],
  },
  {
    subjectSlug: 'polity',
    topic: 'Parliament & State Legislatures',
    weight: 3,
    patterns: [
      /\b(lok sabha|rajya sabha|parliament|speaker of|money bill|finance bill|ordinance|zero hour|question hour|no-confidence motion|censure motion|cut motion|prorogation|dissolution|joint sitting|legislative assembly|legislative council|vidhan sabha|estimates committee|public accounts committee|parliamentary privilege)\b/i,
    ],
  },
  {
    subjectSlug: 'polity',
    topic: 'Fundamental Rights, DPSP & Duties',
    weight: 3,
    patterns: [
      /\b(fundamental rights?|fundamental duties|directive principles|dpsp|writ of|habeas corpus|mandamus|certiorari|quo warranto|prohibition|right to equality|right to freedom|right to privacy|right to education|uniform civil code|untouchability|freedom of conscience)\b/i,
    ],
  },
  {
    subjectSlug: 'polity',
    topic: 'Judiciary & Tribunals',
    weight: 3,
    patterns: [
      /\b(supreme court|high court|judicial review|judicial activism|collegium|chief justice|attorney general|advocate general|contempt of court|lok adalat|tribunal|original jurisdiction|appellate jurisdiction|public interest litigation|pil|nalsa)\b/i,
    ],
  },
  {
    subjectSlug: 'polity',
    topic: 'Executive, President & Governors',
    weight: 3,
    patterns: [
      /\b(president of india|vice-president|governor of a state|prime minister|council of ministers|cabinet secretariat|president's rule|national emergency|financial emergency|pardoning power|impeachment|electoral college|pocket veto)\b/i,
    ],
  },
  {
    subjectSlug: 'polity',
    topic: 'Federalism & Local Governance',
    weight: 3,
    patterns: [
      /\b(panchayati raj|gram sabha|pesa|municipality|municipalities|73rd amendment|74th amendment|inter-state council|zonal council|sarkaria commission|punchhi commission|autonomous district council|sixth schedule|fifth schedule|centre-state relations)\b/i,
    ],
  },
  {
    subjectSlug: 'polity',
    topic: 'Constitutional & Statutory Bodies',
    weight: 3,
    patterns: [
      /\b(election commission|comptroller and auditor general|cag|upsc|finance commission|national human rights|central vigilance|central information commission|niti aayog|planning commission|delimitation commission|law commission|bar council|statutory body|constitutional body)\b/i,
    ],
  },
  {
    subjectSlug: 'polity',
    topic: 'Governance, Schemes & Public Policy',
    weight: 2,
    patterns: [
      /\b(janani suraksha|mgnrega|ayushman bharat|aadhaar|jan-dhan|swachh bharat|right to information|rti|citizens' charter|e-governance|public distribution system|mid-day meal|sarva shiksha|national food security|digital india)\b/i,
    ],
  },

  // --- Economy ---
  {
    subjectSlug: 'economy',
    topic: 'Monetary Policy & Banking',
    weight: 3,
    patterns: [
      /\b(reserve bank of india|rbi|monetary policy|repo rate|reverse repo|cash reserve ratio|crr|statutory liquidity ratio|slr|open market operations|marginal standing facility|bank rate|non-performing assets|npa|basel|scheduled commercial banks|cooperative banks|regional rural banks|nbfc|upi|digital rupee|cbdc|inflation targeting)\b/i,
    ],
  },
  {
    subjectSlug: 'economy',
    topic: 'Fiscal Policy, Budget & Taxation',
    weight: 3,
    patterns: [
      /\b(union budget|fiscal deficit|revenue deficit|primary deficit|frbm|goods and services tax|gst|consolidated fund|contingency fund|public account|disinvestment|direct tax|indirect tax|capital expenditure|revenue expenditure|treasury bills|government securities|g-sec|sovereign gold bond|ways and means advances)\b/i,
    ],
  },
  {
    subjectSlug: 'economy',
    topic: 'External Sector, Trade & BoP',
    weight: 3,
    patterns: [
      /\b(balance of payments|current account deficit|capital account|foreign direct investment|fdi|foreign institutional|fii|fpi|exchange rate|devaluation|convertibility|special drawing rights|sdr|imf|world trade organization|wto|amber box|blue box|green box|anti-dumping|customs duty|neer|reer|remittances|forex reserves)\b/i,
    ],
  },
  {
    subjectSlug: 'economy',
    topic: 'Capital Markets & Investment',
    weight: 3,
    patterns: [
      /\b(alternative investment funds?|hedge funds?|venture capital|private equity|sebi|stock exchange|debentures?|equity shares?|initial public offering|ipo|mutual funds?|derivatives?|participatory notes|angel tax|credit rating|bond yield|beta|insolvency and bankruptcy)\b/i,
    ],
  },
  {
    subjectSlug: 'economy',
    topic: 'Agriculture & Rural Economy',
    weight: 2,
    patterns: [
      /\b(minimum support price|msp|commission for agricultural costs|cacp|kisan credit card|e-nam|fci|buffer stock|crop insurance|fasal bima|zero budget natural farming|micro-irrigation|fertilizer subsidy|nabard|priority sector lending)\b/i,
    ],
  },
  {
    subjectSlug: 'economy',
    topic: 'Macroeconomics, Growth & Poverty',
    weight: 2,
    patterns: [
      /\b(gdp|gross domestic product|gnp|per capita income|inflation|cpi|wpi|phillips curve|gini coefficient|lorenz curve|multidimensional poverty|human development index|unemployment|gig economy|demographic dividend|inclusive growth|five year plan)\b/i,
    ],
  },

  // --- History & Culture ---
  {
    subjectSlug: 'history',
    topic: 'Ancient India & Indus Valley',
    weight: 3,
    patterns: [
      /\b(harappan|indus valley|mohenjodaro|lothal|dholavira|kalibangan|vedic|rigveda|upanishad|mauryan|ashoka|ashokan|kautilya|arthashastra|gupta|chandragupta|samudragupta|satavahana|sangam|chola|pandya|chera|pallava|chalukya|buddhism|buddha|bodhisattva|jainism|tirthankara|mahavira|mahajanapada|megasthenes)\b/i,
    ],
  },
  {
    subjectSlug: 'history',
    topic: 'Medieval India & Bhakti-Sufi',
    weight: 3,
    patterns: [
      /\b(mughal|akbar|babur|humayun|aurangzeb|jahangir|shah jahan|delhi sultanate|alauddin khalji|muhammad bin tughlaq|iltutmish|balban|mansabdari|jagirdari|iqta|vijayanagara|krishnadevaraya|bahmani|maratha|shivaji|peshwa|bhakti|sufi|kabir|nanak|chaitanya|alvars|nayanars|shankaracharya|ramanuja)\b/i,
    ],
  },
  {
    subjectSlug: 'history',
    topic: 'Modern Freedom Struggle',
    weight: 3,
    patterns: [
      /\b(indian national congress|mahatma gandhi|gandhiji|subhas chandra bose|ina|quit india|non-cooperation|civil disobedience|dandi march|swadeshi|partition of bengal|simon commission|cabinet mission|cripps mission|mountbatten|rowlatt|jallianwala|champaran|khilafat|round table conference|revolt of 1857|east india company|permanent settlement|ryotwari|mahalwari|governor-general|viceroy|dadabhai naoroji|tilak|gokhale|bhagat singh|gadar)\b/i,
    ],
  },
  {
    subjectSlug: 'history',
    topic: 'Art, Architecture & Literature',
    weight: 3,
    patterns: [
      /\b(ajanta|ellora|elephanta|stupa|chaitya|vihara|nagara|dravida|vesara|temple architecture|bharatanatyam|kathakali|kuchipudi|odissi|manipuri|sattriya|hindustani music|carnatic music|raga|kalidasa|panini|patanjali|madhubani|kalamkari|miniature painting|gandhara|mathura school|rock-cut)\b/i,
    ],
  },
  {
    subjectSlug: 'history',
    topic: 'Socio-Religious Reform Movements',
    weight: 3,
    patterns: [
      /\b(brahmo samaj|arya samaj|prarthana samaj|satyashodhak|ramakrishna mission|theosophical society|raja rammohan roy|ishwar chandra vidyasagar|jyotiba phule|swami vivekananda|dayananda saraswati|sri narayana guru|aligarh movement|young bengal)\b/i,
    ],
  },

  // --- Environment & Ecology ---
  {
    subjectSlug: 'environment',
    topic: 'Biodiversity & Protected Areas',
    weight: 3,
    patterns: [
      /\b(national park|wildlife sanctuary|biosphere reserve|tiger reserve|ramsar|wetland|mangrove|coral reef|endemic|iucn|red data|biodiversity|hotspot|conservation reserve|community reserve|kaziranga|keoladeo|sundarbans|nilgiri|western ghats|eastern ghats|elephant reserve)\b/i,
    ],
  },
  {
    subjectSlug: 'environment',
    topic: 'Climate Change & Treaties',
    weight: 3,
    patterns: [
      /\b(climate change|greenhouse gas|carbon credit|carbon sequestration|unfccc|paris agreement|kyoto protocol|montreal protocol|ozone|cop\d+|net zero|global warming|intergovernmental panel|ipcc|cites|cbd|nagoya protocol|cartagena|stockholm convention|basel convention|rotterdam convention|minamata)\b/i,
    ],
  },
  {
    subjectSlug: 'environment',
    topic: 'Environmental Laws & Pollution',
    weight: 3,
    patterns: [
      /\b(environment \(protection\) act|wildlife \(protection\) act|forest conservation act|biological diversity act|national green tribunal|ngt|environmental impact assessment|eia|air quality index|particulate matter|pm2\.5|eutrophication|biochemical oxygen demand|bod|fly ash|e-waste|bio-remediation|microplastics)\b/i,
    ],
  },
  {
    subjectSlug: 'environment',
    topic: 'Ecosystems, Flora & Fauna',
    weight: 2,
    patterns: [
      /\b(ecosystem|food chain|trophic level|ecological succession|lichen|mycorrhiza|nitrogen fixation|deciduous forest|evergreen forest|shola|phytoplankton|zooplankton|lion-tailed macaque|snow leopard|gharial|olive ridley|dugong|great indian bustard|one horned rhinoceros|gangetic dolphin|red panda|cheetah|pangolin)\b/i,
    ],
  },

  // --- Geography ---
  {
    subjectSlug: 'geography',
    topic: 'Indian Physiography & Drainage',
    weight: 3,
    patterns: [
      /\b(himalaya|karakoram|vindhya|satpura|aravalli|deccan plateau|river|tributary|ganga|brahmaputra|indus|jhelum|chenab|ravi|beas|sutlej|godavari|krishna|kaveri|narmada|tapi|mahanadi|chambal|wular lake|chilika|loktak|pass|shipki la|nathu la|zoji la|andaman|nicobar|lakshadweep)\b/i,
    ],
  },
  {
    subjectSlug: 'geography',
    topic: 'Climatology, Monsoon & Soils',
    weight: 3,
    patterns: [
      /\b(monsoon|el nino|la nina|indian ocean dipole|jet stream|inter-tropical convergence|itcz|cyclone|anticyclone|coriolis|albedo|inversion of temperature|troposphere|stratosphere|alluvial soil|black soil|laterite|regur|red soil|koppen|western disturbances|trade winds|westerlies)\b/i,
    ],
  },
  {
    subjectSlug: 'geography',
    topic: 'World Geography & Mapping',
    weight: 3,
    patterns: [
      /\b(latitude|longitude|equator|tropic of cancer|tropic of capricorn|prime meridian|international date line|strait|hormuz|malacca|bab-el-mandeb|bosphorus|mediterranean|black sea|caspian sea|red sea|dead sea|aral sea|andes|rockies|alps|sahara|kalahari|ocean current|gulf stream|kuroshio|humboldt|plate tectonics|volcano|earthquake)\b/i,
    ],
  },
  {
    subjectSlug: 'geography',
    topic: 'Resources, Minerals & Cropping',
    weight: 2,
    patterns: [
      /\b(kharif|rabi|zaid|sugarcane|millets|jute|cotton|tea|coffee|rubber|iron ore|bauxite|coal|lignite|monazite|thorium|mica|shale gas|petroleum|geothermal|census \d{4}|sex ratio|population density|literacy rate|tribal|tribes)\b/i,
    ],
  },

  // --- Science & Tech ---
  {
    subjectSlug: 'science',
    topic: 'Space & Defence Technology',
    weight: 3,
    patterns: [
      /\b(isro|pslv|gslv|chandrayaan|mangalyaan|gaganyaan|aditya-l1|geostationary|sun-synchronous|lagrange point|james webb|exoplanet|black hole|gravitational waves|meteor|asteroid|agni|brahmos|tejas|drdo|submarine|radar|sonar|ballistic|hypersonic)\b/i,
    ],
  },
  {
    subjectSlug: 'science',
    topic: 'Biotechnology, Health & Diseases',
    weight: 3,
    patterns: [
      /\b(dna|rna|mrna|crispr|cas9|gene editing|stem cell|cloning|recombinant|vaccine|antibody|antigen|virus|bacteria|malaria|tuberculosis|dengue|hepatitis|covid|insulin|enzyme|mitochondria|ribosome|chromosome|genetic|transgenic|gmo|bt cotton|probiotics|antimicrobial resistance)\b/i,
    ],
  },
  {
    subjectSlug: 'science',
    topic: 'IT, AI & Emerging Tech',
    weight: 3,
    patterns: [
      /\b(artificial intelligence|machine learning|blockchain|cryptocurrency|web 3|quantum computing|qubit|5g|internet of things|iot|cloud computing|lidar|3d printing|virtual reality|augmented reality|cyber|ransomware|vpn|rfid|nfc|bluetooth|wi-fi|semiconductor|graphene|nanotechnology|nanoparticles)\b/i,
    ],
  },
  {
    subjectSlug: 'science',
    topic: 'Physics, Chemistry & General Science',
    weight: 2,
    patterns: [
      /\b(nuclear fission|nuclear fusion|isotope|heavy water|uranium|plutonium|optical fibre|total internal reflection|refraction|diffraction|polarization|electromagnetic|x-ray|ultraviolet|infrared|superconductor|hydrogen fuel cell|lithium-ion|ph value|polymer|catalyst|vitamin|deficiency|photosynthesis|xylem|phloem)\b/i,
    ],
  },

  // --- Current Affairs & IR ---
  {
    subjectSlug: 'current',
    topic: 'International Organizations & Groupings',
    weight: 3,
    patterns: [
      /\b(united nations|security council|unesco|unicef|who|fao|ilo|asean|brics|g20|g7|quad|sco|shanghai cooperation|bimstec|saarc|nato|european union|african union|iaea|fatf|interpol|international court of justice|international criminal court|asian infrastructure|new development bank)\b/i,
    ],
  },
  {
    subjectSlug: 'current',
    topic: 'Geopolitics, Treaties & Regions in News',
    weight: 2,
    patterns: [
      /\b(regions? often mentioned in news|frequently figuring in the news|conflict|peacekeeping|border|belt and road|indo-pacific|south china sea|west asia|horn of africa|sahel|arctic council|antarctic treaty|abraham accords|nuclear suppliers group|wassenaar|missile technology control)\b/i,
    ],
  },
  {
    subjectSlug: 'current',
    topic: 'Reports, Indices, Awards & Events',
    weight: 2,
    patterns: [
      /\b(nobel prize|bharat ratna|indira gandhi peace|ramon magsaysay|booker prize|pulitzer|olympic|commonwealth games|asian games|world bank report|ease of doing business|global hunger index|global innovation|gender gap|transparency international|world economic forum)\b/i,
    ],
  },
];

function formatStemLines(rawStem: string): string {
  let s = rawStem.replace(/\r\n/g, '\n').trim();
  // Normalize soft single-line PDF wraps while keeping explicit list markers on new lines
  s = s.replace(/\n{3,}/g, '\n\n');
  // Ensure numbered statements or Roman numerals or Statement-I/II start on clean new lines if preceded by space
  s = s.replace(/\s+(Statement[-\s]*I{1,3}\s*:)/g, '\n$1');
  s = s.replace(/\s+(Assertion\s*\(A\)\s*:)/gi, '\n$1');
  s = s.replace(/\s+(Reason\s*\(R\)\s*:)/gi, '\n$1');
  s = s.replace(/([.:?])\s+(\d+\.\s+)/g, '$1\n$2');
  s = s.replace(/([.:?])\s+(I{1,3}|IV|V|VI)\.\s+/g, '$1\n$2. ');
  s = s.replace(/\s+(Which of the|How many of the|Select the correct|Choose the correct|Match List)/g, '\n$1');
  return s.replace(/[ \t]{2,}/g, ' ').trim();
}

function cleanOptionText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

function parseStemAndOptions(rawQuestion: string): {
  stem: string;
  options: Record<OptionKey, string>;
} {
  // First try line-anchored (a) ... \n(b) ... \n(c) ... \n(d) ...
  const lineAnchored = rawQuestion.match(
    /^([\s\S]*?)(?:^|\n)\s*\(a\)\s*([\s\S]*?)\n\s*\(b\)\s*([\s\S]*?)\n\s*\(c\)\s*([\s\S]*?)\n\s*\(d\)\s*([\s\S]*)$/
  );
  if (lineAnchored) {
    return {
      stem: formatStemLines(lineAnchored[1]),
      options: {
        a: cleanOptionText(lineAnchored[2]),
        b: cleanOptionText(lineAnchored[3]),
        c: cleanOptionText(lineAnchored[4]),
        d: cleanOptionText(lineAnchored[5]),
      },
    };
  }
  // Inline lowercase (a) ... (b) ... (c) ... (d) ... from the end so Assertion (A) is never confused
  const match = rawQuestion.match(
    /^([\s\S]*)\(a\)\s*([\s\S]*?)\(b\)\s*([\s\S]*?)\(c\)\s*([\s\S]*?)\(d\)\s*([\s\S]*)$/
  );
  if (match) {
    return {
      stem: formatStemLines(match[1]),
      options: {
        a: cleanOptionText(match[2]),
        b: cleanOptionText(match[3]),
        c: cleanOptionText(match[4]),
        d: cleanOptionText(match[5]),
      },
    };
  }
  // Fallback case-insensitive match if lowercase wasn't present
  const fallback = rawQuestion.match(
    /^([\s\S]*)\(a\)\s*([\s\S]*?)\(b\)\s*([\s\S]*?)\(c\)\s*([\s\S]*?)\(d\)\s*([\s\S]*)$/i
  );
  if (fallback) {
    return {
      stem: formatStemLines(fallback[1]),
      options: {
        a: cleanOptionText(fallback[2]),
        b: cleanOptionText(fallback[3]),
        c: cleanOptionText(fallback[4]),
        d: cleanOptionText(fallback[5]),
      },
    };
  }
  return {
    stem: formatStemLines(rawQuestion),
    options: { a: 'Option A', b: 'Option B', c: 'Option C', d: 'Option D' },
  };
}

function parseOfficialAnswer(rawAnswer: string): {
  correctOptions: OptionKey[];
  answerStatus: AnswerStatus;
  answerNote?: string;
} {
  const normalized = rawAnswer.trim().toLowerCase();
  if (normalized === 'a' || normalized === 'b' || normalized === 'c' || normalized === 'd') {
    return {
      correctOptions: [normalized],
      answerStatus: 'valid',
    };
  }
  if (normalized === 'x') {
    return {
      correctOptions: [],
      answerStatus: 'dropped',
      answerNote: 'Officially dropped / cancelled in the final answer key.',
    };
  }
  if (normalized.includes('ambiguous')) {
    const multi: OptionKey[] = [];
    if (/\bb\b/.test(normalized)) multi.push('b');
    if (/\bd\b/.test(normalized)) multi.push('d');
    if (/\ba\b/.test(normalized)) multi.push('a');
    if (/\bc\b/.test(normalized)) multi.push('c');
    return {
      correctOptions: multi.length > 0 ? multi : ['b', 'd'],
      answerStatus: 'ambiguous',
      answerNote: `Multiple options accepted: ${rawAnswer.trim()}.`,
    };
  }
  if (normalized.includes('none of the options')) {
    return {
      correctOptions: [],
      answerStatus: 'dropped',
      answerNote: 'None of the printed options (a–d) match the corrected key.',
    };
  }
  const leading = normalized.match(/^([a-d])\b/);
  if (leading) {
    return {
      correctOptions: [leading[1] as OptionKey],
      answerStatus: 'clarified',
      answerNote: `Official clarification: ${rawAnswer.trim()}.`,
    };
  }
  return {
    correctOptions: [],
    answerStatus: 'dropped',
    answerNote: rawAnswer.trim(),
  };
}

function classifyQuestion(
  fullText: string,
  year: number
): { subjectSlug: SubjectSlug; topic: string } {
  let bestScore = 0;
  let bestSlug: SubjectSlug | null = null;
  let bestTopic = '';

  for (const rule of TOPIC_RULES) {
    // Only consider aptitude heavily for 1995-2010 or strong explicit math/reasoning matches
    let ruleScore = 0;
    for (const pattern of rule.patterns) {
      if (pattern.test(fullText)) {
        ruleScore += rule.weight;
      }
    }
    if (rule.subjectSlug === 'aptitude' && year > 2010 && ruleScore < 4) {
      ruleScore = 0;
    }
    if (ruleScore > bestScore) {
      bestScore = ruleScore;
      bestSlug = rule.subjectSlug;
      bestTopic = rule.topic;
    }
  }

  if (bestSlug) {
    return { subjectSlug: bestSlug, topic: bestTopic };
  }

  // Broad secondary heuristics if no specific topic pattern triggered
  const lower = fullText.toLowerCase();
  if (/(parliament|constitution|bill|act,|ministry|state|governor|election|court|rights)/.test(lower)) {
    return { subjectSlug: 'polity', topic: 'Governance, Schemes & Public Policy' };
  }
  if (/(bank|tax|trade|market|price|economy|economic|fund|credit|finance|income|export|import)/.test(lower)) {
    return { subjectSlug: 'economy', topic: 'Macroeconomics, Growth & Poverty' };
  }
  if (/(ancient|century|king|dynasty|empire|british|movement|rebellion|colonial|temple|poet)/.test(lower)) {
    return { subjectSlug: 'history', topic: 'Modern Freedom Struggle' };
  }
  if (/(river|mountain|lake|sea|climate|soil|region|plateau|island|coast|rainfall)/.test(lower)) {
    return { subjectSlug: 'geography', topic: 'World Geography & Mapping' };
  }
  if (/(forest|species|plant|animal|bird|pollution|carbon|conservation|habitat|ecology)/.test(lower)) {
    return { subjectSlug: 'environment', topic: 'Ecosystems, Flora & Fauna' };
  }
  if (/(cell|energy|light|radiation|wave|chemical|metal|gas|satellite|disease|orbit)/.test(lower)) {
    return { subjectSlug: 'science', topic: 'Physics, Chemistry & General Science' };
  }
  if (year <= 2010 && /\d+.*\d+.*\d+/.test(lower) && /(what is|how many|find the|ratio|number)/.test(lower)) {
    return { subjectSlug: 'aptitude', topic: 'Quantitative Aptitude' };
  }

  return { subjectSlug: 'current', topic: 'National Initiatives & Events' };
}

function estimateDifficultyAndTime(
  stem: string,
  options: Record<OptionKey, string>
): {
  difficulty: DifficultyLevel;
  estimatedTimeSec: number;
  timeBucket: TimeBucket;
} {
  let complexity = 0;
  const fullLen = stem.length + options.a.length + options.b.length + options.c.length + options.d.length;

  if (/How many of the (above|statements|pairs)/i.test(stem)) complexity += 3;
  if (/Statement[-\s]*I\b/i.test(stem) && /Statement[-\s]*II\b/i.test(stem)) complexity += 3;
  if (/Assertion\s*\(A\)/i.test(stem) && /Reason\s*\(R\)/i.test(stem)) complexity += 2;
  if (/Match List/i.test(stem)) complexity += 2;
  if (/4\./.test(stem) || /IV\./.test(stem)) complexity += 2;
  else if (/2\./.test(stem) || /II\./.test(stem)) complexity += 1;
  if (/consider the following/i.test(stem)) complexity += 1;
  if (fullLen > 520) complexity += 2;
  else if (fullLen > 300) complexity += 1;

  if (complexity >= 4) {
    const est = fullLen > 600 ? 120 : 105;
    return { difficulty: 'Hard', estimatedTimeSec: est, timeBucket: 'deep' };
  }
  if (complexity >= 2) {
    return { difficulty: 'Medium', estimatedTimeSec: 75, timeBucket: 'standard' };
  }
  return { difficulty: 'Easy', estimatedTimeSec: 45, timeBucket: 'quick' };
}

let cachedQuestionsPromise: Promise<ParsedQuestion[]> | null = null;

export function parseRawDataset(rawList: RawQuestionItem[]): ParsedQuestion[] {
  const parsed: ParsedQuestion[] = [];
  let blockIndex = -1;

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (item.question_number === 1) {
      blockIndex += 1;
    }
    const year = Math.max(1995, 2025 - blockIndex);
    const id = `q_${year}_${item.question_number}`;

    const { stem, options } = parseStemAndOptions(item.question);
    const { correctOptions, answerStatus, answerNote } = parseOfficialAnswer(item.answer);
    const { subjectSlug, topic } = classifyQuestion(item.question, year);
    const { difficulty, estimatedTimeSec, timeBucket } = estimateDifficultyAndTime(stem, options);

    parsed.push({
      id,
      index: i,
      year,
      questionNumber: item.question_number,
      stem,
      options,
      rawAnswer: item.answer,
      correctOptions,
      answerStatus,
      answerNote,
      subjectSlug,
      subject: SUBJECT_LABELS[subjectSlug],
      topic,
      difficulty,
      estimatedTimeSec,
      timeBucket,
    });
  }

  return parsed;
}

export async function loadQuestionBank(): Promise<ParsedQuestion[]> {
  if (!cachedQuestionsPromise) {
    const base = import.meta.env.BASE_URL || '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    cachedQuestionsPromise = fetch(`${normalizedBase}assets/aistudio/questions_8f7ae4a1.json`)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load PYQ dataset (${res.status})`);
        }
        return res.json() as Promise<RawQuestionItem[]>;
      })
      .then((raw) => parseRawDataset(raw));
  }
  return cachedQuestionsPromise;
}
