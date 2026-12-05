export type StandardInventoryUnit =
  | 'METER'
  | 'CENTIMETER'
  | 'KG'
  | 'GRAM'
  | 'LITRE'
  | 'MILLILITRE'
  | 'PIECE'
  | 'NOS'
  | 'BOX'
  | 'SET'
  | 'SETS'
  | 'ROLLS'
  | 'PACKS'
  | 'METERS';

export interface ProductUnitConversion {
  unit: string;
  factorToBase: number; // 1 of `unit` = `factorToBase` of product's baseUnit
}

export interface ProductUnitLike {
  unit?: string;
  baseUnit?: string;
  allowedSellingUnits?: string[];
  unitConversions?: ProductUnitConversion[];
  quantityPrecision?: number;
  allowFractionalSale?: boolean;
}

export interface AvailableUnitOption {
  unit: string;
  label: string;
  factorToBase: number;
  isBase: boolean;
}

export const STANDARD_UNIT_CATALOG: Array<{
  unit: string;
  label: string;
  family: 'LENGTH' | 'WEIGHT' | 'VOLUME' | 'COUNT';
  defaultAllowFractional: boolean;
}> = [
  { unit: 'NOS', label: 'Piece / Nos', family: 'COUNT', defaultAllowFractional: false },
  { unit: 'PIECE', label: 'Piece', family: 'COUNT', defaultAllowFractional: false },
  { unit: 'BOX', label: 'Box', family: 'COUNT', defaultAllowFractional: true },
  { unit: 'SET', label: 'Set', family: 'COUNT', defaultAllowFractional: false },
  { unit: 'METER', label: 'Meter (m)', family: 'LENGTH', defaultAllowFractional: true },
  { unit: 'CENTIMETER', label: 'Centimeter (cm)', family: 'LENGTH', defaultAllowFractional: true },
  { unit: 'KG', label: 'Kilogram (kg)', family: 'WEIGHT', defaultAllowFractional: true },
  { unit: 'GRAM', label: 'Gram (g)', family: 'WEIGHT', defaultAllowFractional: true },
  { unit: 'LITRE', label: 'Litre (L)', family: 'VOLUME', defaultAllowFractional: true },
  { unit: 'MILLILITRE', label: 'Millilitre (mL)', family: 'VOLUME', defaultAllowFractional: true },
  { unit: 'ROLLS', label: 'Roll', family: 'COUNT', defaultAllowFractional: true },
  { unit: 'PACKS', label: 'Pack', family: 'COUNT', defaultAllowFractional: true }
];

const UNIT_ALIAS_MAP: Record<string, { canonical: string; family: 'LENGTH' | 'WEIGHT' | 'VOLUME' | 'COUNT'; familyScaleToAnchor?: number }> = {
  // Length (anchor = METER)
  M: { canonical: 'METER', family: 'LENGTH', familyScaleToAnchor: 1 },
  MTR: { canonical: 'METER', family: 'LENGTH', familyScaleToAnchor: 1 },
  MTRS: { canonical: 'METER', family: 'LENGTH', familyScaleToAnchor: 1 },
  METER: { canonical: 'METER', family: 'LENGTH', familyScaleToAnchor: 1 },
  METERS: { canonical: 'METER', family: 'LENGTH', familyScaleToAnchor: 1 },
  METRE: { canonical: 'METER', family: 'LENGTH', familyScaleToAnchor: 1 },
  METRES: { canonical: 'METER', family: 'LENGTH', familyScaleToAnchor: 1 },
  CM: { canonical: 'CENTIMETER', family: 'LENGTH', familyScaleToAnchor: 0.01 },
  CMS: { canonical: 'CENTIMETER', family: 'LENGTH', familyScaleToAnchor: 0.01 },
  CENTIMETER: { canonical: 'CENTIMETER', family: 'LENGTH', familyScaleToAnchor: 0.01 },
  CENTIMETERS: { canonical: 'CENTIMETER', family: 'LENGTH', familyScaleToAnchor: 0.01 },
  CENTIMETRE: { canonical: 'CENTIMETER', family: 'LENGTH', familyScaleToAnchor: 0.01 },
  CENTIMETRES: { canonical: 'CENTIMETER', family: 'LENGTH', familyScaleToAnchor: 0.01 },
  MM: { canonical: 'MILLIMETER', family: 'LENGTH', familyScaleToAnchor: 0.001 },
  MILLIMETER: { canonical: 'MILLIMETER', family: 'LENGTH', familyScaleToAnchor: 0.001 },
  MILLIMETERS: { canonical: 'MILLIMETER', family: 'LENGTH', familyScaleToAnchor: 0.001 },
  FT: { canonical: 'FEET', family: 'LENGTH', familyScaleToAnchor: 0.3048 },
  FEET: { canonical: 'FEET', family: 'LENGTH', familyScaleToAnchor: 0.3048 },
  FOOT: { canonical: 'FEET', family: 'LENGTH', familyScaleToAnchor: 0.3048 },

  // Weight (anchor = KG)
  KG: { canonical: 'KG', family: 'WEIGHT', familyScaleToAnchor: 1 },
  KGS: { canonical: 'KG', family: 'WEIGHT', familyScaleToAnchor: 1 },
  KILOGRAM: { canonical: 'KG', family: 'WEIGHT', familyScaleToAnchor: 1 },
  KILOGRAMS: { canonical: 'KG', family: 'WEIGHT', familyScaleToAnchor: 1 },
  G: { canonical: 'GRAM', family: 'WEIGHT', familyScaleToAnchor: 0.001 },
  GM: { canonical: 'GRAM', family: 'WEIGHT', familyScaleToAnchor: 0.001 },
  GMS: { canonical: 'GRAM', family: 'WEIGHT', familyScaleToAnchor: 0.001 },
  GRAM: { canonical: 'GRAM', family: 'WEIGHT', familyScaleToAnchor: 0.001 },
  GRAMS: { canonical: 'GRAM', family: 'WEIGHT', familyScaleToAnchor: 0.001 },

  // Volume (anchor = LITRE)
  L: { canonical: 'LITRE', family: 'VOLUME', familyScaleToAnchor: 1 },
  LTR: { canonical: 'LITRE', family: 'VOLUME', familyScaleToAnchor: 1 },
  LTRS: { canonical: 'LITRE', family: 'VOLUME', familyScaleToAnchor: 1 },
  LITER: { canonical: 'LITRE', family: 'VOLUME', familyScaleToAnchor: 1 },
  LITERS: { canonical: 'LITRE', family: 'VOLUME', familyScaleToAnchor: 1 },
  LITRE: { canonical: 'LITRE', family: 'VOLUME', familyScaleToAnchor: 1 },
  LITRES: { canonical: 'LITRE', family: 'VOLUME', familyScaleToAnchor: 1 },
  ML: { canonical: 'MILLILITRE', family: 'VOLUME', familyScaleToAnchor: 0.001 },
  MILLILITER: { canonical: 'MILLILITRE', family: 'VOLUME', familyScaleToAnchor: 0.001 },
  MILLILITERS: { canonical: 'MILLILITRE', family: 'VOLUME', familyScaleToAnchor: 0.001 },
  MILLILITRE: { canonical: 'MILLILITRE', family: 'VOLUME', familyScaleToAnchor: 0.001 },
  MILLILITRES: { canonical: 'MILLILITRE', family: 'VOLUME', familyScaleToAnchor: 0.001 },

  // Discrete / Count units
  NOS: { canonical: 'PIECE', family: 'COUNT' },
  NO: { canonical: 'PIECE', family: 'COUNT' },
  PC: { canonical: 'PIECE', family: 'COUNT' },
  PCS: { canonical: 'PIECE', family: 'COUNT' },
  PIECE: { canonical: 'PIECE', family: 'COUNT' },
  PIECES: { canonical: 'PIECE', family: 'COUNT' },
  UNIT: { canonical: 'PIECE', family: 'COUNT' },
  UNITS: { canonical: 'PIECE', family: 'COUNT' },
  EA: { canonical: 'PIECE', family: 'COUNT' },
  EACH: { canonical: 'PIECE', family: 'COUNT' },
  BOX: { canonical: 'BOX', family: 'COUNT' },
  BOXES: { canonical: 'BOX', family: 'COUNT' },
  SET: { canonical: 'SET', family: 'COUNT' },
  SETS: { canonical: 'SET', family: 'COUNT' },
  ROLL: { canonical: 'ROLL', family: 'COUNT' },
  ROLLS: { canonical: 'ROLL', family: 'COUNT' },
  PACK: { canonical: 'PACK', family: 'COUNT' },
  PACKS: { canonical: 'PACK', family: 'COUNT' },
  PKT: { canonical: 'PACK', family: 'COUNT' },
  LS: { canonical: 'LS', family: 'COUNT' }
};

export function normalizeUnitKey(unit?: string): string {
  const clean = String(unit || '').trim().toUpperCase();
  if (!clean) return 'PIECE';
  return UNIT_ALIAS_MAP[clean]?.canonical || clean;
}

export function getUnitInfo(unit?: string): {
  raw: string;
  canonical: string;
  family: 'LENGTH' | 'WEIGHT' | 'VOLUME' | 'COUNT';
  familyScaleToAnchor?: number;
} {
  const clean = String(unit || '').trim().toUpperCase() || 'NOS';
  const entry = UNIT_ALIAS_MAP[clean];
  if (entry) {
    return { raw: clean, ...entry };
  }
  return { raw: clean, canonical: clean, family: 'COUNT' };
}

export function clampQuantityPrecision(precision?: number): number {
  const p = Number(precision);
  if (!Number.isFinite(p)) return 3;
  return Math.max(0, Math.min(4, Math.round(p)));
}

export function roundQty(val: number, precision: number = 3): number {
  if (!Number.isFinite(val)) return 0;
  const p = clampQuantityPrecision(precision);
  const factor = Math.pow(10, p);
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

export function roundStockInternal(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * 10000) / 10000;
}

export function formatStockQty(val: number, precision: number = 3): string {
  const num = Number(val);
  if (!Number.isFinite(num)) return '0';
  const rounded = roundQty(num, precision);
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(clampQuantityPrecision(precision)).replace(/\.?0+$/, '');
}

/**
 * Resolves conversion factor: 1 `fromUnit` = factor * `baseUnit`.
 * Returns `null` if units are incompatible and no custom conversion is defined.
 */
export function getUnitConversionFactor(
  fromUnit?: string,
  baseUnit?: string,
  customConversions?: ProductUnitConversion[]
): number | null {
  const fromClean = String(fromUnit || '').trim();
  const baseClean = String(baseUnit || '').trim();
  if (!fromClean || !baseClean) return 1;

  const fromInfo = getUnitInfo(fromClean);
  const baseInfo = getUnitInfo(baseClean);

  if (fromInfo.canonical === baseInfo.canonical) {
    return 1;
  }

  // Check product-specific conversions first (exact canonical/raw match, then intra-family scaled match)
  if (Array.isArray(customConversions)) {
    const directMatch = customConversions.find(c => {
      const cu = getUnitInfo(c.unit);
      return cu.canonical === fromInfo.canonical || cu.raw === fromInfo.raw;
    });
    if (directMatch && Number(directMatch.factorToBase) > 0) {
      return Number(directMatch.factorToBase);
    }
    if (fromInfo.familyScaleToAnchor) {
      for (const c of customConversions) {
        const factorToBase = Number(c.factorToBase);
        if (!Number.isFinite(factorToBase) || factorToBase <= 0) continue;
        const cu = getUnitInfo(c.unit);
        if (cu.family === fromInfo.family && cu.familyScaleToAnchor) {
          return Number(((fromInfo.familyScaleToAnchor / cu.familyScaleToAnchor) * factorToBase).toFixed(8));
        }
      }
    }
  }

  // Check metric/standard intra-family conversion (e.g. CENTIMETER <-> METER, GRAM <-> KG, MILLILITRE <-> LITRE)
  if (
    fromInfo.family === baseInfo.family &&
    fromInfo.familyScaleToAnchor &&
    baseInfo.familyScaleToAnchor
  ) {
    return Number((fromInfo.familyScaleToAnchor / baseInfo.familyScaleToAnchor).toFixed(8));
  }

  return null;
}

export function formatUnitIncompatibilityMessage(
  productName: string,
  chosenUnit: string,
  baseUnit: string,
  context: 'package' | 'sale' = 'package'
): string {
  const safeName = productName || 'Product';
  const safeChosen = String(chosenUnit || '').trim().toUpperCase() || 'UNKNOWN';
  const safeBase = String(baseUnit || '').trim().toUpperCase() || 'NOS';
  if (context === 'package') {
    return `Component "${safeName}": unit "${safeChosen}" has no conversion rule to product base unit "${safeBase}". Define a conversion factor (e.g., 1 ${safeChosen} = <factor> ${safeBase}) for "${safeName}", or align the product's Base Unit / component unit.`;
  }
  return `Product "${safeName}": unit "${safeChosen}" has no conversion rule to base unit "${safeBase}". Configure a conversion factor (1 ${safeChosen} = <factor> ${safeBase}) in Product Catalog, or select "${safeBase}".`;
}

export function getProductBaseUnit(product?: ProductUnitLike | null): string {
  if (!product) return 'NOS';
  const raw = String(product.baseUnit || product.unit || 'NOS').trim();
  return raw || 'NOS';
}

export function convertToBaseQuantity(
  quantity: number,
  fromUnit: string | undefined,
  product?: ProductUnitLike | null
): { baseQty: number; conversionFactor: number; baseUnit: string; isCompatible: boolean } {
  const qty = Number(quantity) || 0;
  const baseUnit = getProductBaseUnit(product);
  const effectiveUnit = String(fromUnit || baseUnit).trim() || baseUnit;
  const factor = getUnitConversionFactor(effectiveUnit, baseUnit, product?.unitConversions);
  if (factor === null || !Number.isFinite(factor) || factor <= 0) {
    return {
      baseQty: roundStockInternal(qty),
      conversionFactor: 1,
      baseUnit,
      isCompatible: false
    };
  }
  return {
    baseQty: roundStockInternal(qty * factor),
    conversionFactor: factor,
    baseUnit,
    isCompatible: true
  };
}

export function computePriceForUnit(
  baseUnitPrice: number,
  baseUnit: string,
  targetUnit: string,
  customConversions?: ProductUnitConversion[]
): number {
  const price = Number(baseUnitPrice) || 0;
  const factor = getUnitConversionFactor(targetUnit, baseUnit, customConversions);
  if (factor === null || factor <= 0) return price;
  return Math.round((price * factor + Number.EPSILON) * 100) / 100;
}

export function getAvailableUnitsForProduct(product?: ProductUnitLike | null): AvailableUnitOption[] {
  const baseUnit = getProductBaseUnit(product);
  const baseInfo = getUnitInfo(baseUnit);
  const options: AvailableUnitOption[] = [
    {
      unit: baseUnit,
      label: `${baseUnit} (Base)`,
      factorToBase: 1,
      isBase: true
    }
  ];
  const seenCanonical = new Set<string>([baseInfo.canonical]);

  const addCandidate = (unitStr: string, explicitFactor?: number) => {
    const clean = String(unitStr || '').trim();
    if (!clean) return;
    const info = getUnitInfo(clean);
    if (seenCanonical.has(info.canonical)) return;
    const factor =
      explicitFactor && explicitFactor > 0
        ? explicitFactor
        : getUnitConversionFactor(clean, baseUnit, product?.unitConversions);
    if (factor === null || !Number.isFinite(factor) || factor <= 0) return;
    seenCanonical.add(info.canonical);
    const factorLabel =
      factor >= 1
        ? `1 ${clean} = ${formatStockQty(factor, 4)} ${baseUnit}`
        : `1 ${baseUnit} = ${formatStockQty(1 / factor, 4)} ${clean}`;
    options.push({
      unit: clean,
      label: `${clean} (${factorLabel})`,
      factorToBase: factor,
      isBase: false
    });
  };

  // Custom conversions configured on product
  if (Array.isArray(product?.unitConversions)) {
    for (const conv of product!.unitConversions) {
      addCandidate(conv.unit, Number(conv.factorToBase));
    }
  }

  // Explicit allowed selling units
  if (Array.isArray(product?.allowedSellingUnits)) {
    for (const u of product!.allowedSellingUnits) {
      addCandidate(u);
    }
  }

  // Automatic metric companions when product base unit OR custom conversions use Length, Weight, or Volume
  const activeFamilies = new Set<string>([baseInfo.family]);
  if (Array.isArray(product?.unitConversions)) {
    for (const conv of product!.unitConversions) {
      if (Number(conv.factorToBase) > 0) {
        activeFamilies.add(getUnitInfo(conv.unit).family);
      }
    }
  }
  if (activeFamilies.has('LENGTH')) {
    addCandidate('METER');
    addCandidate('CENTIMETER');
    addCandidate('FEET');
  }
  if (activeFamilies.has('WEIGHT')) {
    addCandidate('KG');
    addCandidate('GRAM');
  }
  if (activeFamilies.has('VOLUME')) {
    addCandidate('LITRE');
    addCandidate('MILLILITRE');
  }

  return options;
}
