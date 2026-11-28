export function oneLine(text: string): string {
  return text.replace(/[\r\n]+/g, " ").replace(/"/g, "'");
}

const OFFLINE_TOPICS: Array<{ keywords: RegExp; answer: string }> = [
  {
    keywords: /mask|n95|respirator|ffp/,
    answer:
      "A well-fitted N95 (or FFP2) respirator is the mask that helps against fine smog particles. It must seal around the nose and cheeks, so cloth and surgical masks help much less. Replace it when it is damp, dirty or hard to breathe through.",
  },
  {
    keywords: /purifier|filter|hepa|corsi|box fan/,
    answer:
      "Run a purifier or a DIY box-fan filter (a MERV 13 or HEPA-grade filter taped to a box fan) in the room where you spend the most time, usually the bedroom, with the door and windows shut. Check the filter regularly and replace it when it is dirty.",
  },
  {
    keywords: /window|ventilat|air the|fresh air|open the/,
    answer:
      "Keep windows shut when outdoor air is at its worst, and open them briefly during the cleanest hours shown in the forecast. Seal gaps around doors and windows with draught strips.",
  },
  {
    keywords: /exercise|workout|run|jog|walk|gym|yoga|sport|play/,
    answer:
      "When readings are high, move exercise indoors or to the cleaner hours of the day, and keep it gentle. Children and people with asthma or heart conditions should be extra careful about exertion outdoors.",
  },
  {
    keywords: /child|kid|baby|infant|school|toddler/,
    answer:
      "Children breathe faster and are more sensitive to polluted air. On high-pollution days keep outdoor play short or indoors, follow school advisories, and use a well-fitted child-size mask if they must travel.",
  },
  {
    keywords: /cook|kitchen|stove|chulha|fry|tadka/,
    answer:
      "Use the exhaust fan or chimney whenever you cook, cover pans while frying, and avoid wood, coal or biomass cooking indoors. Cooking smoke adds a lot of fine particles to indoor air.",
  },
  {
    keywords: /plant|greenery|indoor plant/,
    answer:
      "Indoor plants are nice, but they do not filter fine particles in any meaningful way. Rely on filtration, sealing gaps and cutting smoke sources instead.",
  },
  {
    keywords: /sleep|bedroom|night/,
    answer:
      "Keep the bedroom door and windows closed and run a purifier or DIY filter fan for an hour or so before sleep. Avoid incense, mosquito coils and candles in the bedroom.",
  },
  {
    keywords: /commute|car|drive|metro|bus|bike|scooter|travel|emission/,
    answer:
      "Where you can, choose metro, bus or a shared ride instead of driving alone, avoid idling, and use recirculation mode with a clean cabin filter if you drive. Fewer cars on the road lowers local pollution for everyone.",
  },
  {
    keywords: /cough|asthma|symptom|breath|chest|wheez|sick|doctor|medic/,
    answer:
      "If you have a cough, wheeze, chest tightness or breathing difficulty, follow your doctor's plan and seek medical help promptly. Avoid exertion outdoors until the air improves.",
  },
];

export function offlineAnswer(
  question: string,
  hasReading: boolean,
  readingText: string,
): string {
  const q = question.toLowerCase();
  const reading = hasReading ? `${readingText} ` : "";
  const match = OFFLINE_TOPICS.find((topic) => topic.keywords.test(q));
  const answer =
    match?.answer ??
    "Keep windows closed when outdoor air is at its worst, use air filtration indoors, wear an N95 respirator outdoors when levels are high, and cut smoke sources at home. Ask about masks, purifiers, children, exercise, cooking or commuting for more specific tips.";

  return `[Offline mode: the AI assistant is not available right now] ${reading}${answer} General guidance, not medical advice.`;
}