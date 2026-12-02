export type RecipeSourceMode = 'auto' | 'mc_smart_native' | 'convert';
export type DetectedRecipeSource = 'mc_smart_native' | 'convert_needed' | 'unknown';

const MC_NATIVE_DOMAIN_PATTERNS = [
  /(?:^|\.)monsieur-cuisine\.com$/i,
  /monsieur[-_]?cuisine/i,
];

const MC_NATIVE_TEXT_PATTERNS = [
  /monsieur\s*cuisine(?:\s*(?:smart|connect|plus|edition))?/i,
  /\bmc\s*(?:smart|3\.0|connect|plus)\b/i,
  /silvercrest\s+monsieur\s+cuisine/i,
  /\bcottura\s+personalizzata\b/i,
  /\btasto\s+(?:rosolare|impastare|vapore|cottura\s+lenta|frullare|turbo|bilancia)\b/i,
  /\bprogramma\s+(?:rosolare|impastare|cottura\s+a\s+vapore|cottura\s+lenta|frullare)\b/i,
  /\b(?:searing|slow\s+cooking|kneading)\s+program\b.*monsieur/i,
];

const BIMBY_THERMOMIX_PATTERNS = [
  /\bbimby\b/i,
  /\bthermomix\b/i,
  /\btm\s*(?:21|31|5|6|7)\b/i,
  /\bvaroma\b/i,
  /\bvel(?:ocit[aà])?\.?\s*spiga\b/i,
  /\bantiorario\s*(?:vel(?:ocit[aà])?\.?\s*)?cucchiaio\b/i,
  /\bvel(?:ocit[aà])?\.?\s*soft\b/i,
  /\bcookidoo\b/i,
];

const EXTERNAL_OVEN_STEP_PATTERNS = [
  /\b(?:in\s+)?forno\b/i,
  /\binfornar[ei]\b/i,
  /\bpreriscaldar[ei]\s+(?:il\s+)?forno\b/i,
  /\b(?:preheat|bake|baking|oven)\b/i,
  /\bfriggitrice\s+ad\s+aria\b/i,
  /\bair\s*fryer\b/i,
  /\bmicroonde\b/i,
  /\bmicrowave\b/i,
  /\bspennellar[ei]\b/i,
  /\bbrush(?:ing)?\s+(?:the\s+)?(?:top|surface|dough|pastry|with)\b/i,
  /\bfar(?:e)?\s+lievitar[ei]\b/i,
  /\blievitazione\b/i,
  /\bgrill\b/i,
];

/**
 * Heuristically identifies whether a source recipe is already written specifically
 * for Monsieur Cuisine Smart (so only step extraction/structuring is needed, with no
 * program/speed conversion) vs. a Bimby/Thermomix or traditional recipe that requires conversion.
 */
export function detectRecipeSourceKind(
  rawText: string,
  sourceUrl?: string | null,
  sourceDomain?: string | null
): DetectedRecipeSource {
  const domain = (sourceDomain || '').trim().toLowerCase();
  const url = (sourceUrl || '').trim().toLowerCase();

  if (
    MC_NATIVE_DOMAIN_PATTERNS.some((re) => re.test(domain)) ||
    url.includes('monsieur-cuisine.com')
  ) {
    return 'mc_smart_native';
  }

  const text = (rawText || '').trim();
  if (!text) return 'unknown';

  const hasMcSignal = MC_NATIVE_TEXT_PATTERNS.some((re) => re.test(text));
  const hasBimbySignal = BIMBY_THERMOMIX_PATTERNS.some((re) => re.test(text));

  if (hasMcSignal && !hasBimbySignal) {
    return 'mc_smart_native';
  }

  // If both are mentioned (e.g. "Bimby o Monsieur Cuisine Smart"), check whether
  // Monsieur Cuisine Smart appears in the title/first lines as the primary target.
  if (hasMcSignal && hasBimbySignal) {
    const head = text.slice(0, 350);
    const mcInHead = /monsieur\s*cuisine|\bmc\s*smart\b/i.test(head);
    const bimbyInHead = /\bbimby\b|\bthermomix\b|\btm\s*[567]\b/i.test(head);
    if (mcInHead && !bimbyInHead) {
      return 'mc_smart_native';
    }
    return 'unknown';
  }

  if (hasBimbySignal) {
    return 'convert_needed';
  }

  return 'unknown';
}

/**
 * Safety guard: detects steps that are clearly external to the Monsieur Cuisine bowl
 * (e.g. oven baking at 180°C, air fryer, egg-wash brushing, proofing) so they are
 * never mistakenly assigned a bowl heating/motor program.
 */
export function looksLikeExternalOffDeviceStep(
  instruction: string,
  temperatureC?: number | null
): boolean {
  const text = (instruction || '').trim();
  if (!text) return false;

  // Monsieur Cuisine Smart max bowl temp is 130°C; any higher temperature is external (oven/air fryer)
  if (typeof temperatureC === 'number' && temperatureC > 130) {
    return true;
  }

  const mentionsBowl = /\b(boccale|bowl|misurino|farfalla|cestello|lame|velocit[aà]|vel\.\s*\d|speed\s*\d|antiorario|reverse|rosolare|cottura\s+lenta|impastare|frullare|turbo)\b/i.test(
    text
  );
  if (mentionsBowl) {
    return false;
  }

  return EXTERNAL_OVEN_STEP_PATTERNS.some((re) => re.test(text));
}
