import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { storageService } from '../../services/storage';
import type { ProductItem, ProductPackage, ProductPackageItem } from '../../types/solar';
import {
  getCompatibleUnitsForBase,
  convertToBaseQuantity,
  computePackageAvailability,
  formatQty,
  normalizeUnitCode,
  roundMoney
} from '../../utils/inventoryUnits';
import {
  Boxes,
  Plus,
  Edit3,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  Search,
  Power,
  Loader2,
  PackageCheck,
  ArrowLeft
} from 'lucide-react';

interface ProductPackageManagerProps {
  isOpen: boolean;
  initialMode?: 'CREATE' | 'LIST';
  onClose: () => void;
  onPackageSaved?: (pkg: ProductPackage) => void;
}

export const ProductPackageManager: React.FC<ProductPackageManagerProps> = ({
  isOpen,
  initialMode = 'LIST',
  onClose,
  onPackageSaved
}) => {
  const { refreshTrigger, triggerRefresh, showToast } = useApp();

  const [viewMode, setViewMode] = useState<'LIST' | 'FORM'>(initialMode === 'CREATE' ? 'FORM' : 'LIST');
  const [editingPkg, setEditingPkg] = useState<ProductPackage | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  // Package form fields
  const [packageCode, setPackageCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Solar Kits');
  const [baseUnit, setBaseUnit] = useState('SET');
  const [hsnCode, setHsnCode] = useState('85414011');
  const [gstRate, setGstRate] = useState<number>(18);
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState<ProductPackageItem[]>([]);

  // Component picker row state
  const [pickProductId, setPickProductId] = useState('');
  const [pickUnit, setPickUnit] = useState('PIECE');
  const [pickQty, setPickQty] = useState<number>(1);
  const [pickError, setPickError] = useState('');

  const products = useMemo(() => storageService.getProducts(), [refreshTrigger]);
  const packages = useMemo(() => storageService.getProductPackages(), [refreshTrigger]);

  const productsMap = useMemo(() => {
    const map = new Map<string, ProductItem>();
    products.forEach(p => map.set(p.id, p));
    return map;
  }, [products]);

  const resetForm = (pkg?: ProductPackage | null) => {
    setFormError('');
    setPickError('');
    setPickProductId('');
    setPickUnit('PIECE');
    setPickQty(1);
    if (pkg) {
      setEditingPkg(pkg);
      setPackageCode(pkg.sku || pkg.packageCode || '');
      setName(pkg.name || '');
      setCategory(pkg.category || 'Solar Kits');
      setBaseUnit(normalizeUnitCode(pkg.baseUnit || 'SET'));
      setHsnCode(pkg.hsnCode || '85414011');
      setGstRate(Number.isFinite(Number(pkg.gstRate)) ? Number(pkg.gstRate) : 18);
      setSellingPrice(Number(pkg.sellingPrice || 0));
      setStatus(pkg.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
      setDescription(pkg.description || '');
      setItems((pkg.items || []).map(it => ({ ...it })));
    } else {
      setEditingPkg(null);
      setPackageCode(`PKG-${Date.now().toString().slice(-4)}`);
      setName('');
      setCategory('Solar Kits');
      setBaseUnit('SET');
      setHsnCode('85414011');
      setGstRate(18);
      setSellingPrice(0);
      setStatus('ACTIVE');
      setDescription('');
      setItems([]);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    storageService.fetchProductPackagesAsync().catch(() => undefined);
    if (initialMode === 'CREATE') {
      resetForm(null);
      setViewMode('FORM');
    } else {
      setViewMode('LIST');
    }
  }, [isOpen, initialMode]);

  const selectedPickProduct = useMemo(
    () => products.find(p => p.id === pickProductId) || null,
    [products, pickProductId]
  );

  const compatiblePickUnits = useMemo(() => {
    if (!selectedPickProduct) return [];
    return getCompatibleUnitsForBase(
      selectedPickProduct.baseUnit || selectedPickProduct.unit,
      selectedPickProduct.sellingUnits
    );
  }, [selectedPickProduct]);

  const handleSelectPickProduct = (prodId: string) => {
    setPickProductId(prodId);
    setPickError('');
    const prod = products.find(p => p.id === prodId);
    if (prod) {
      setPickUnit(normalizeUnitCode(prod.baseUnit || prod.unit || 'PIECE'));
      setPickQty(1);
    }
  };

  const handleAddComponent = () => {
    setPickError('');
    if (!selectedPickProduct) {
      setPickError('Please select a component product from inventory.');
      return;
    }
    if (!Number.isFinite(pickQty) || pickQty <= 0) {
      setPickError('Component quantity must be greater than 0.');
      return;
    }
    if (items.some(it => it.productId === selectedPickProduct.id)) {
      setPickError(`"${selectedPickProduct.name}" is already in this package. Update its quantity in the table.`);
      return;
    }

    const baseU = normalizeUnitCode(selectedPickProduct.baseUnit || selectedPickProduct.unit || 'PIECE');
    const conv = convertToBaseQuantity(
      pickQty,
      pickUnit || baseU,
      baseU,
      selectedPickProduct.sellingUnits,
      selectedPickProduct.decimalPrecision ?? 4
    );

    const newItem: ProductPackageItem = {
      id: `pki-${Date.now()}-${items.length}`,
      packageId: editingPkg?.id || '',
      productId: selectedPickProduct.id,
      productName: selectedPickProduct.name,
      productSku: selectedPickProduct.sku,
      unit: conv.normalizedUnit,
      baseUnit: conv.normalizedBaseUnit,
      conversionFactor: conv.conversionFactor,
      quantity: pickQty,
      baseQuantity: conv.baseQuantity,
      unitCost: Number(selectedPickProduct.unitPrice || 0),
      unitSellingPrice: Number(selectedPickProduct.sellingPrice || 0)
    };

    setItems(prev => [...prev, newItem]);
    setPickProductId('');
    setPickQty(1);
  };

  const handleUpdateComponent = (idx: number, field: 'quantity' | 'unit', value: any) => {
    setItems(prev => {
      const copy = [...prev];
      const item = { ...copy[idx], [field]: value };
      const prod = productsMap.get(item.productId);
      const baseU = normalizeUnitCode(prod?.baseUnit || prod?.unit || item.baseUnit || item.unit);
      const qty = Math.max(0, Number(item.quantity || 0));
      const conv = convertToBaseQuantity(
        qty,
        item.unit || baseU,
        baseU,
        prod?.sellingUnits,
        prod?.decimalPrecision ?? 4
      );
      item.quantity = qty;
      item.unit = conv.normalizedUnit;
      item.baseUnit = conv.normalizedBaseUnit;
      item.conversionFactor = conv.conversionFactor;
      item.baseQuantity = conv.baseQuantity;
      copy[idx] = item;
      return copy;
    });
  };

  const liveAvailability = useMemo(() => {
    return computePackageAvailability(
      { id: editingPkg?.id || 'draft', items },
      productsMap,
      1
    );
  }, [editingPkg?.id, items, productsMap]);

  const profitAmount = roundMoney((Number(sellingPrice) || 0) - liveAvailability.totalComponentCost);
  const profitMarginPct =
    Number(sellingPrice) > 0 ? roundMoney((profitAmount / Number(sellingPrice)) * 100) : 0;

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError('');

    if (!name.trim()) {
      setFormError('Package name is required.');
      return;
    }
    if (!packageCode.trim()) {
      setFormError('Package SKU / code is required.');
      return;
    }
    if (items.length === 0) {
      setFormError('Add at least one component product to the package.');
      return;
    }
    if (items.some(it => Number(it.quantity) <= 0)) {
      setFormError('Every component product must have a quantity greater than 0.');
      return;
    }
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      setFormError('Package selling price cannot be negative.');
      return;
    }

    const payload: Partial<ProductPackage> = {
      id: editingPkg?.id,
      sku: packageCode.trim().toUpperCase(),
      packageCode: packageCode.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim() || undefined,
      category: category.trim() || 'Solar Kits',
      baseUnit: normalizeUnitCode(baseUnit || 'SET'),
      hsnCode: hsnCode.trim() || undefined,
      gstRate: Math.max(0, Math.min(100, Number(gstRate) || 0)),
      sellingPrice: roundMoney(Number(sellingPrice) || 0),
      componentCost: liveAvailability.totalComponentCost,
      status,
      items: items.map(it => ({
        ...it,
        packageId: editingPkg?.id || ''
      }))
    };

    setIsSaving(true);
    try {
      const saved = await storageService.saveProductPackageAsync(payload, Boolean(editingPkg?.id));
      triggerRefresh();
      showToast(
        `Product Package "${saved.name}" ${editingPkg ? 'updated' : 'created'} in MySQL.`,
        'success'
      );
      onPackageSaved?.(saved);
      setViewMode('LIST');
      resetForm(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save product package';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (pkg: ProductPackage) => {
    if (busyId) return;
    const nextStatus = pkg.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setBusyId(pkg.id);
    try {
      await storageService.toggleProductPackageStatusAsync(pkg.id, nextStatus);
      triggerRefresh();
      showToast(`Package "${pkg.name}" marked ${nextStatus}.`, 'info');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update package status', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePackage = async (pkg: ProductPackage) => {
    if (busyId) return;
    if (!window.confirm(`Delete product package "${pkg.name}" (${pkg.packageCode})?`)) return;
    setBusyId(pkg.id);
    try {
      await storageService.deleteProductPackageAsync(pkg.id);
      triggerRefresh();
      showToast(`Deleted package "${pkg.name}".`, 'info');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete product package', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const filteredPackages = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return packages.filter(pkg => {
      const matchesStatus = statusFilter === 'ALL' || pkg.status === statusFilter;
      const matchesSearch =
        !q ||
        (pkg.name || '').toLowerCase().includes(q) ||
        (pkg.packageCode || '').toLowerCase().includes(q) ||
        (pkg.items || []).some(it => (it.productName || '').toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [packages, searchQuery, statusFilter]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-xs">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                {viewMode === 'FORM'
                  ? editingPkg
                    ? `Edit Product Package — ${editingPkg.packageCode}`
                    : 'Create Product Package / Bundle'
                  : 'Product Packaging & Bundle Catalog'}
              </h3>
              <p className="text-xs text-slate-500">
                Group multiple catalog items into sellable kits with automatic component stock deduction on invoicing.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {viewMode === 'FORM' ? (
              <button
                type="button"
                onClick={() => {
                  resetForm(null);
                  setViewMode('LIST');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Packages ({packages.length})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  resetForm(null);
                  setViewMode('FORM');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create Product Package
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {viewMode === 'LIST' ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {/* Search & Status Filters */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search package name, SKU, or component..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map(st => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      statusFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredPackages.length === 0 ? (
              <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-10 text-center">
                <Boxes className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <h4 className="font-bold text-slate-700 text-sm">No Product Packages Found</h4>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Create a bundle combining modules, inverters, cables, or mounting kits to sell as a single invoice line.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    resetForm(null);
                    setViewMode('FORM');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Create First Package
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPackages.map(pkg => {
                  const avail = computePackageAvailability(pkg, productsMap, 1);
                  const pkgCost = avail.totalComponentCost || Number(pkg.componentCost || 0);
                  const pkgMargin =
                    Number(pkg.sellingPrice) > 0
                      ? roundMoney(((Number(pkg.sellingPrice) - pkgCost) / Number(pkg.sellingPrice)) * 100)
                      : 0;
                  const bottleneck = avail.components.find(c => c.maxPackagesFromComponent === avail.buildableQuantity);

                  return (
                    <div
                      key={pkg.id}
                      className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                                {pkg.packageCode}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  pkg.status === 'ACTIVE'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-500 border-slate-200'
                                }`}
                              >
                                {pkg.status}
                              </span>
                              <span className="text-[10px] text-slate-500 font-semibold">
                                {pkg.category || 'Bundle'} • {pkg.baseUnit || 'SET'}
                              </span>
                            </div>
                            <h4 className="font-bold text-slate-900 text-sm mt-1.5">{pkg.name}</h4>
                            {pkg.description && (
                              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{pkg.description}</p>
                            )}
                          </div>

                          <div className="text-right shrink-0">
                            <div className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                              ₹{Number(pkg.sellingPrice || 0).toLocaleString('en-IN')}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              Cost: ₹{pkgCost.toLocaleString('en-IN')} ({pkgMargin}%)
                            </div>
                          </div>
                        </div>

                        {/* Components breakdown */}
                        <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70 space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase">
                            <span>Included Components ({(pkg.items || []).length})</span>
                            <span
                              className={`font-mono ${
                                avail.buildableQuantity > 0 ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              Buildable: {avail.buildableQuantity} {pkg.baseUnit || 'SET'}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {(pkg.items || []).map((it, idx) => (
                              <div key={it.id || idx} className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-700 truncate pr-2">
                                  <span className="font-mono text-slate-400 mr-1">{it.productSku}</span>
                                  {it.productName}
                                </span>
                                <span className="font-mono font-bold text-slate-800 shrink-0 tabular-nums">
                                  {formatQty(it.quantity, 3)} {it.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                          {avail.buildableQuantity === 0 && bottleneck && (
                            <div className="text-[10px] text-rose-700 font-semibold pt-1 border-t border-rose-200/70 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>
                                Out of stock: {bottleneck.productName} (avail {formatQty(bottleneck.availableBaseStock, 3)} {bottleneck.baseUnit})
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                        <span className="font-mono text-slate-500">
                          HSN: {pkg.hsnCode || 'N/A'} • GST: {Number(pkg.gstRate ?? 18)}%
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === pkg.id}
                            onClick={() => handleToggleStatus(pkg)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border cursor-pointer disabled:opacity-50 ${
                              pkg.status === 'ACTIVE'
                                ? 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            }`}
                            title={pkg.status === 'ACTIVE' ? 'Deactivate package' : 'Activate package'}
                          >
                            <Power className="w-3 h-3" />
                            <span>{pkg.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === pkg.id}
                            onClick={() => {
                              resetForm(pkg);
                              setViewMode('FORM');
                            }}
                            className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg cursor-pointer"
                            title="Edit Package"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === pkg.id}
                            onClick={() => handleDeletePackage(pkg)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="Delete Package"
                          >
                            {busyId === pkg.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSavePackage} className="flex-1 overflow-y-auto p-6 space-y-5">
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Package SKU *</label>
                <input
                  type="text"
                  required
                  value={packageCode}
                  onChange={e => setPackageCode(e.target.value.toUpperCase())}
                  placeholder="PKG-5KW-KIT"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-mono uppercase"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Package Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. 5kW Complete Rooftop Solar Kit"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Package Unit</label>
                <select
                  value={baseUnit}
                  onChange={e => setBaseUnit(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-mono"
                >
                  <option value="SET">SET</option>
                  <option value="PACK">PACK</option>
                  <option value="BOX">BOX</option>
                  <option value="PIECE">PIECE</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <input
                  type="text"
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  placeholder="Solar Kits"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">HSN / SAC</label>
                <input
                  type="text"
                  value={hsnCode}
                  onChange={e => setHsnCode(e.target.value)}
                  placeholder="85414011"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">GST Rate (%)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={gstRate}
                  onChange={e => setGstRate(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Package Price (₹) *</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={sellingPrice}
                  onChange={e => setSellingPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-semibold"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Description / Bundle Scope</label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Includes panels, inverter, DC/AC cabling, and mounting fasteners..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
              />
            </div>

            {/* Component Products Builder */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <PackageCheck className="w-4 h-4 text-indigo-600" />
                  Package Component Products
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    const suggestedSum = items.reduce((sum, it) => {
                      const prod = productsMap.get(it.productId);
                      const unitRate = prod
                        ? convertToBaseQuantity(
                            it.quantity,
                            it.unit,
                            prod.baseUnit || prod.unit,
                            prod.sellingUnits
                          ).baseQuantity * Number(prod.sellingPrice || 0)
                        : 0;
                      return sum + unitRate;
                    }, 0);
                    setSellingPrice(roundMoney(suggestedSum));
                  }}
                  className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                  Auto-fill Sum of Component Selling Prices
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Select Inventory Product
                  </label>
                  <select
                    value={pickProductId}
                    onChange={e => handleSelectPickProduct(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">-- Choose Component Product --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id} disabled={items.some(it => it.productId === p.id)}>
                        {p.sku} - {p.name} (Avail: {formatQty(p.currentStock, p.decimalPrecision ?? 3)} {p.baseUnit || p.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Unit</label>
                  <select
                    disabled={!selectedPickProduct}
                    value={pickUnit}
                    onChange={e => setPickUnit(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                  >
                    {compatiblePickUnits.length === 0 ? (
                      <option value={pickUnit}>{pickUnit}</option>
                    ) : (
                      compatiblePickUnits.map(u => (
                        <option key={u.unit} value={u.unit}>
                          {u.unit}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Qty / Package</label>
                  <input
                    type="number"
                    min="0.001"
                    step="any"
                    value={pickQty}
                    onChange={e => setPickQty(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddComponent}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>

              {pickError && (
                <div className="p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-[11px] font-medium">
                  {pickError}
                </div>
              )}

              <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Component Product</th>
                      <th className="p-2.5 text-center w-28">Qty / Pkg</th>
                      <th className="p-2.5 text-center w-32">Unit</th>
                      <th className="p-2.5 text-center">Base Deducted</th>
                      <th className="p-2.5 text-center">On-Hand Stock</th>
                      <th className="p-2.5 text-right">Component Cost</th>
                      <th className="p-2.5 text-center w-12">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((it, idx) => {
                      const prod = productsMap.get(it.productId);
                      const availComp = liveAvailability.components[idx];
                      const unitsForProd = prod
                        ? getCompatibleUnitsForBase(prod.baseUnit || prod.unit, prod.sellingUnits)
                        : [{ unit: it.unit, label: it.unit, conversionFactor: 1 }];

                      return (
                        <tr key={it.productId || idx} className="hover:bg-slate-50/70">
                          <td className="p-2.5">
                            <div className="font-semibold text-slate-800">{it.productName}</div>
                            <span className="text-[10px] font-mono text-slate-400">{it.productSku}</span>
                          </td>
                          <td className="p-2.5 text-center">
                            <input
                              type="number"
                              min="0.001"
                              step="any"
                              value={it.quantity}
                              onChange={e => handleUpdateComponent(idx, 'quantity', Number(e.target.value))}
                              className="w-24 px-2 py-1 text-center font-mono font-bold text-xs bg-white border border-slate-300 rounded-md"
                            />
                          </td>
                          <td className="p-2.5 text-center">
                            <select
                              value={it.unit}
                              onChange={e => handleUpdateComponent(idx, 'unit', e.target.value)}
                              className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded-md font-mono"
                            >
                              {unitsForProd.map(u => (
                                <option key={u.unit} value={u.unit}>{u.unit}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2.5 text-center font-mono text-slate-700 tabular-nums">
                            {formatQty(availComp?.baseQuantityPerPackage ?? it.baseQuantity ?? it.quantity, 4)} {availComp?.baseUnit || it.baseUnit || it.unit}
                          </td>
                          <td className="p-2.5 text-center font-mono tabular-nums">
                            <span className={availComp?.isAvailable ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>
                              {formatQty(availComp?.availableBaseStock ?? 0, 3)} {availComp?.baseUnit || ''}
                            </span>
                            <span className="block text-[10px] text-slate-400">
                              (max {availComp?.maxPackagesFromComponent ?? 0} pkgs)
                            </span>
                          </td>
                          <td className="p-2.5 text-right font-mono text-slate-700 tabular-nums">
                            ₹{(availComp?.componentCostPerPackage ?? 0).toLocaleString('en-IN')}
                          </td>
                          <td className="p-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {items.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-4 text-center text-slate-400 italic">
                          No component products added yet. Pick a product above to assemble this package.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Summary Strip */}
            <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-indigo-700 block">Component Cost</span>
                <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                  ₹{liveAvailability.totalComponentCost.toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-indigo-700 block">Selling Price</span>
                <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                  ₹{roundMoney(Number(sellingPrice) || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-indigo-700 block">Estimated Profit</span>
                <span className={`font-mono font-bold text-sm tabular-nums ${profitAmount >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  ₹{profitAmount.toLocaleString('en-IN')} ({profitMarginPct}%)
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-indigo-700 block">Buildable From Stock</span>
                <span className={`font-mono font-bold text-sm tabular-nums ${liveAvailability.buildableQuantity > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {liveAvailability.buildableQuantity} {baseUnit}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  resetForm(null);
                  setViewMode('LIST');
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{isSaving ? 'Saving Package...' : editingPkg ? 'Update Product Package' : 'Save Product Package'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
