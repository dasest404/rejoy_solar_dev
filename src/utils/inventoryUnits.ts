import type { ProductItem, ProductPackage, ProductSellingUnit } from '../types/solar';

export interface InventoryUnitOption {
  code: string;
  label: string;
  shortLabel: string;
  group: 'LENGTH' | 'WEIGHT' | 'VOLUME' | 'COUNT' | 'SERVICE';
  supportsFractionalByDefault: boolean;
}

export const INVENTORY_UNIT_OPTIONS: InventoryUnitOption[] = [
  { code: 'METER', label: 'Meter (m)', shortLabel: 'm', group: 'LENGTH', supportsFractionalByDefault: true },
  { code: 'CENTIMETER', label: 'Centimeter (cm)', shortLabel: 'cm', group: 'LENGTH', supportsFractionalByDefault: true },
  { code: 'KILOGRAM', label: 'Kilogram (kg)', shortLabel: 'kg', group: 'WEIGHT', supportsFractionalByDefault: true },
  { code: 'GRAM', label: 'Gram (g)', shortLabel: 'g', group: 'WEIGHT', supportsFractionalByDefault: true },
  { code: 'LITRE', label: 'Litre (L)', shortLabel: 'L', group: 'VOLUME', supportsFractionalByDefault: true },
  { code: 'MILLILITRE', label: 'Millilitre (mL)', shortLabel: 'mL', group: 'VOLUME', supportsFractionalByDefault: true },
  { code: 'PIECE', label: 'Piece (Nos / Pcs)', shortLabel: 'Pcs', group: 'COUNT', supportsFractionalByDefault: false },
  { code: 'BOX', label: 'Box', shortLabel: 'Box', group: 'COUNT', supportsFractionalByDefault: false },
  { code: 'SET', label: 'Set', shortLabel: 'Set', group: 'COUNT', supportsFractionalByDefault: false },
  { code: 'ROLL', label: 'Roll', shortLabel: 'Roll', group: 'COUNT', supportsFractionalByDefault: true },
  { code: 'PACK', label: 'Pack', shortLabel: 'Pack', group: 'COUNT', supportsFractionalByDefault: false },
  { code: 'LS', label: 'Lump Sum (Service)', shortLabel: 'LS', group: 'SERVICE', supportsFractionalByDefault: false }
];

const UNIT_ALIAS_MAP: Record<string, string> = {
  M: 'METER',
  MTR: 'METER',
  MTRS: 'METER',
  METER: 'METER',
  METERS: 'METER',
  METRE: 'METER',
  METRES: 'METER',
  CM: 'CENTIMETER',
  CMS: 'CENTIMETER',
  CMTR: 'CENTIMETER',
  CENTIMETER: 'CENTIMETER',
  CENTIMETERS: 'CENTIMETER',
  CENTIMETRE: 'CENTIMETER',
  CENTIMETRES: 'CENTIMETER',
  KG: 'KILOGRAM',
  KGS: 'KILOGRAM',
  KILOGRAM: 'KILOGRAM',
  KILOGRAMS: 'KILOGRAM',
  G: 'GRAM',
  GM: 'GRAM',
  GMS: 'GRAM',
  GRAM: 'GRAM',
  GRAMS: 'GRAM',
  L: 'LITRE',
  LT: 'LITRE',
  LTR: 'LITRE',
  LTRS: 'LITRE',
  LITER: 'LITRE',
  LITERS: 'LITRE',
  LITRE: 'LITRE',
  LITRES: 'LITRE',
  ML: 'MILLILITRE',
  MLS: 'MILLILITRE',
  MILLILITER: 'MILLILITRE',
  MILLILITERS: 'MILLILITRE',
  MILLILITRE: 'MILLILITRE',
  MILLILITRES: 'MILLILITRE',
  PC: 'PIECE',
  PCS: 'PIECE',
  PIECE: 'PIECE',
  PIECES: 'PIECE',
  NO: 'PIECE',
  NOS: 'PIECE',
  UNIT: 'PIECE',
  UNITS: 'PIECE',
  EA: 'PIECE',
  EACH: 'PIECE',
  BOX: 'BOX',
  BOXES: 'BOX',
  BX: 'BOX',
  SET: 'SET',
  SETS: 'SET',
  ROLL: 'ROLL',
  ROLLS: 'ROLL',
  PACK: 'PACK',
  PACKS: 'PACK',
  PKT: 'PACK',
  LS: 'LS'
};

/**
 * Standard conversion factors relative to SI base unit within each physical dimension
 * LENGTH -> METER, WEIGHT -> KILOGRAM, VOLUME -> LITRE
 */
const METRIC_GROUP_FACTOR: Record<string, { group: string; toRef: number }> = {
  METER: { group: 'LENGTH', toRef: 1 },
  CENTIMETER: { group: 'LENGTH', toRef: 0.01 },
  KILOGRAM: { group: 'WEIGHT', toRef: 1 },
  GRAM: { group: 'WEIGHT', toRef: 0.001 },
  LITRE: { group: 'VOLUME', toRef: 1 },
  MILLILITRE: { group: 'VOLUME', toRef: 0.001 }
};

export function normalizeUnitCode(rawUnit?: string | null): string {
  const cleaned = String(rawUnit || '').trim().toUpperCase();
  if (!cleaned) return 'PIECE';
  return UNIT_ALIAS_MAP[cleaned] || cleaned;
}

export function getUnitDisplayLabel(rawUnit?: string | null): string {
  const canonical = normalizeUnitCode(rawUnit);
  const found = INVENTORY_UNIT_OPTIONS.find(u => u.code === canonical);
  return found ? found.label : (rawUnit || canonical);
}

export function getUnitShortLabel(rawUnit?: string | null): string {
  const canonical = normalizeUnitCode(rawUnit);
  const found = INVENTORY_UNIT_OPTIONS.find(u => u.code === canonical);
  return found ? found.shortLabel : (rawUnit || canonical);
}

export const DEFAULT_DECIMAL_PRECISION = 3;

export function clampDecimalPrecision(rawPrecision?: number | null, fallback: number = DEFAULT_DECIMAL_PRECISION): number {
  const n = Number(rawPrecision);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(4, Math.floor(n)));
}

export function roundQty(val: number, precision: number = 4): number {
  if (!Number.isFinite(val)) return 0;
  const p = Math.max(0, Math.min(6, Math.floor(precision)));
  const factor = Math.pow(10, p);
  return Math.round((val + Number.EPSILON * (val >= 0 ? 1 : -1)) * factor) / factor;
}

export function roundMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON * (val >= 0 ? 1 : -1)) * 100) / 100;
}

export function formatQty(val: number, precision: number = 3): string {
  const n = Number(val || 0);
  if (!Number.isFinite(n)) return '0';
  const p = clampDecimalPrecision(precision, 3);
  const rounded = roundQty(n, p);
  if (Math.abs(rounded - Math.round(rounded)) < 1e-6) {
    return String(Math.round(rounded));
  }
  return rounded.toFixed(p).replace(/\.?0+$/, '');
}

/**
 * Returns number of `baseUnit` units equal to 1 `transactionUnit`.
 * Checks explicit `sellingUnits` overrides first, then built-in metric conversions, then 1 if identical.
 */
export function getConversionFactorToBase(
  transactionUnit?: string | null,
  baseUnit?: string | null,
  sellingUnits?: ProductSellingUnit[] | null
): number {
  const txNorm = normalizeUnitCode(transactionUnit || baseUnit);
  const baseNorm = normalizeUnitCode(baseUnit || transactionUnit);

  if (txNorm === baseNorm) return 1;

  if (Array.isArray(sellingUnits)) {
    const match = sellingUnits.find(su => {
      const suNorm = normalizeUnitCode(su?.unit);
      return suNorm === txNorm || String(su?.unit || '').trim().toUpperCase() === String(transactionUnit || '').trim().toUpperCase();
    });
    if (match && Number(match.conversionFactor) > 0 && Number.isFinite(Number(match.conversionFactor))) {
      return Number(match.conversionFactor);
    }
  }

  const txMetric = METRIC_GROUP_FACTOR[txNorm];
  const baseMetric = METRIC_GROUP_FACTOR[baseNorm];
  if (txMetric && baseMetric && txMetric.group === baseMetric.group) {
    return roundQty(txMetric.toRef / baseMetric.toRef, 6);
  }

  return 1;
}

export function getCompatibleUnitsForBase(
  baseUnit?: string | null,
  sellingUnits?: ProductSellingUnit[] | null
): Array<{ unit: string; label: string; conversionFactor: number; sellingPriceOverride?: number }> {
  const baseNorm = normalizeUnitCode(baseUnit);
  const map = new Map<string, { unit: string; label: string; conversionFactor: number; sellingPriceOverride?: number }>();

  map.set(baseNorm, {
    unit: baseNorm,
    label: `${getUnitDisplayLabel(baseNorm)} (Base)`,
    conversionFactor: 1
  });

  // Add automatic metric siblings for Length / Weight / Volume
  const baseMetric = METRIC_GROUP_FACTOR[baseNorm];
  if (baseMetric) {
    for (const [code, info] of Object.entries(METRIC_GROUP_FACTOR)) {
      if (info.group === baseMetric.group && !map.has(code)) {
        map.set(code, {
          unit: code,
          label: getUnitDisplayLabel(code),
          conversionFactor: roundQty(info.toRef / baseMetric.toRef, 6)
        });
      }
    }
  }

  // Merge custom configured selling units (allows overrides too)
  if (Array.isArray(sellingUnits)) {
    for (const su of sellingUnits) {
      const code = normalizeUnitCode(su?.unit);
      const factor = Number(su?.conversionFactor);
      if (!code || !Number.isFinite(factor) || factor <= 0) continue;
      map.set(code, {
        unit: code,
        label: su.label ? `${su.label} (${code})` : getUnitDisplayLabel(code),
        conversionFactor: roundQty(factor, 6),
        sellingPriceOverride:
          su.sellingPriceOverride !== undefined && Number(su.sellingPriceOverride) > 0
            ? Number(su.sellingPriceOverride)
            : undefined
      });
    }
  }

  return Array.from(map.values());
}

export function convertToBaseQuantity(
  quantity: number,
  transactionUnit?: string | null,
  baseUnit?: string | null,
  sellingUnits?: ProductSellingUnit[] | null,
  precision: number = 4
): { baseQuantity: number; conversionFactor: number; normalizedUnit: string; normalizedBaseUnit: string } {
  const qty = Number(quantity) || 0;
  const normalizedUnit = normalizeUnitCode(transactionUnit || baseUnit);
  const normalizedBaseUnit = normalizeUnitCode(baseUnit || transactionUnit);
  const conversionFactor = getConversionFactorToBase(normalizedUnit, normalizedBaseUnit, sellingUnits);
  const baseQuantity = roundQty(qty * conversionFactor, Math.max(4, precision));
  return {
    baseQuantity,
    conversionFactor,
    normalizedUnit,
    normalizedBaseUnit
  };
}

export function computeUnitSellingRate(
  baseSellingPrice: number,
  transactionUnit?: string | null,
  baseUnit?: string | null,
  sellingUnits?: ProductSellingUnit[] | null
): number {
  const normTx = normalizeUnitCode(transactionUnit || baseUnit);
  const normBase = normalizeUnitCode(baseUnit || transactionUnit);
  if (Array.isArray(sellingUnits)) {
    const match = sellingUnits.find(su => normalizeUnitCode(su?.unit) === normTx);
    if (match && match.sellingPriceOverride !== undefined && Number(match.sellingPriceOverride) > 0) {
      return roundMoney(Number(match.sellingPriceOverride));
    }
  }
  const factor = getConversionFactorToBase(normTx, normBase, sellingUnits);
  return roundMoney((Number(baseSellingPrice) || 0) * factor);
}

export function computeProductValuation(product: Pick<ProductItem, 'currentStock' | 'unitPrice'>): number {
  const stock = Number(product?.currentStock || 0);
  const cost = Number(product?.unitPrice || 0);
  return roundMoney(Math.max(0, stock) * Math.max(0, cost));
}

export interface LineFinancialBreakdown {
  baseQuantity: number;
  conversionFactor: number;
  proportionalCost: number;
  taxableValue: number;
  gstAmount: number;
  totalValue: number;
  estimatedProfit: number;
  profitMarginPercent: number;
}

export function computeLineFinancialBreakdown(params: {
  quantity: number;
  unit?: string | null;
  rate: number;
  gstRate: number;
  discountAmount?: number;
  product?: Partial<ProductItem> | null;
  packageCostPerUnit?: number;
}): LineFinancialBreakdown {
  const qty = Math.max(0, Number(params.quantity) || 0);
  const rate = Math.max(0, Number(params.rate) || 0);
  const gstRate = Math.max(0, Math.min(100, Number(params.gstRate) || 0));
  const disc = Math.max(0, Number(params.discountAmount) || 0);

  const gross = roundMoney(qty * rate);
  const taxableValue = roundMoney(Math.max(0, gross - disc));
  const gstAmount = roundMoney((taxableValue * gstRate) / 100);
  const totalValue = roundMoney(taxableValue + gstAmount);

  let baseQuantity = qty;
  let conversionFactor = 1;
  let proportionalCost = 0;

  if (params.packageCostPerUnit !== undefined && params.packageCostPerUnit >= 0) {
    proportionalCost = roundMoney(qty * Number(params.packageCostPerUnit));
  } else if (params.product) {
    const baseUnit = params.product.baseUnit || params.product.unit || 'PIECE';
    const conv = convertToBaseQuantity(
      qty,
      params.unit || baseUnit,
      baseUnit,
      params.product.sellingUnits,
      params.product.decimalPrecision ?? 4
    );
    baseQuantity = conv.baseQuantity;
    conversionFactor = conv.conversionFactor;
    proportionalCost = roundMoney(baseQuantity * Math.max(0, Number(params.product.unitPrice || 0)));
  }

  const estimatedProfit = roundMoney(taxableValue - proportionalCost);
  const profitMarginPercent = taxableValue > 0 ? roundMoney((estimatedProfit / taxableValue) * 100) : 0;

  return {
    baseQuantity,
    conversionFactor,
    proportionalCost,
    taxableValue,
    gstAmount,
    totalValue,
    estimatedProfit,
    profitMarginPercent
  };
}

export interface PackageComponentAvailability {
  productId: string;
  productName: string;
  productSku: string;
  unit: string;
  baseUnit: string;
  quantityPerPackage: number;
  baseQuantityPerPackage: number;
  availableBaseStock: number;
  maxPackagesFromComponent: number;
  unitCost: number;
  componentCostPerPackage: number;
  isAvailable: boolean;
}

export interface PackageAvailabilityResult {
  packageId: string;
  buildableQuantity: number;
  totalComponentCost: number;
  components: PackageComponentAvailability[];
  shortages: PackageComponentAvailability[];
}

export function computePackageAvailability(
  pkg: Pick<ProductPackage, 'id' | 'items'>,
  productsMap: Map<string, ProductItem>,
  requestedPackageQty: number = 1
): PackageAvailabilityResult {
  const reqQty = Math.max(0, Number(requestedPackageQty) || 0);
  const components: PackageComponentAvailability[] = [];
  const shortages: PackageComponentAvailability[] = [];
  let buildableQuantity = Infinity;
  let totalComponentCost = 0;

  for (const item of pkg.items || []) {
    const prod = productsMap.get(item.productId);
    const baseUnit = normalizeUnitCode(prod?.baseUnit || prod?.unit || item.unit || 'PIECE');
    const itemUnit = normalizeUnitCode(item.unit || baseUnit);
    const conv = convertToBaseQuantity(
      Number(item.quantity) || 0,
      itemUnit,
      baseUnit,
      prod?.sellingUnits,
      prod?.decimalPrecision ?? 4
    );
    const baseReqPerPkg = conv.baseQuantity;
    const availableBaseStock = roundQty(Math.max(0, Number(prod?.currentStock || 0)), 4);
    const maxFromComp =
      baseReqPerPkg > 0 ? Math.floor((availableBaseStock + 1e-9) / baseReqPerPkg) : 0;
    const neededForRequest = roundQty(baseReqPerPkg * reqQty, 4);
    const isAvailable = Boolean(prod) && (reqQty === 0 ? maxFromComp >= 1 : availableBaseStock + 1e-6 >= neededForRequest);

    const unitCost = Number(prod?.unitPrice ?? item.unitCost ?? 0);
    const compCostPerPkg = roundMoney(baseReqPerPkg * unitCost);
    totalComponentCost = roundMoney(totalComponentCost + compCostPerPkg);

    if (maxFromComp < buildableQuantity) {
      buildableQuantity = maxFromComp;
    }

    const detail: PackageComponentAvailability = {
      productId: item.productId,
      productName: prod?.name || item.productName || 'Unknown Product',
      productSku: prod?.sku || item.productSku || '',
      unit: itemUnit,
      baseUnit,
      quantityPerPackage: Number(item.quantity) || 0,
      baseQuantityPerPackage: baseReqPerPkg,
      availableBaseStock,
      maxPackagesFromComponent: maxFromComp,
      unitCost,
      componentCostPerPackage: compCostPerPkg,
      isAvailable
    };

    components.push(detail);
    if (!isAvailable) {
      shortages.push(detail);
    }
  }

  if (!Array.isArray(pkg.items) || pkg.items.length === 0 || !Number.isFinite(buildableQuantity)) {
    buildableQuantity = 0;
  }

  return {
    packageId: pkg.id,
    buildableQuantity,
    totalComponentCost,
    components,
    shortages
  };
}
