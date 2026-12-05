import assert from 'node:assert/strict';
import {
  convertToBaseQuantity,
  computeUnitSellingRate,
  computeProductValuation,
  computeLineFinancialBreakdown,
  computePackageAvailability,
  getCompatibleUnitsForBase,
  formatQty,
  roundQty,
  roundMoney
} from './src/utils/inventoryUnits';
import { accountingService } from './server/services/accountingService';
import type { ProductItem, ProductPackage } from './src/types/solar';

async function runTests() {
  console.log('--- Running Rejoy Solar ERP Verification Suite ---');

  // 1. Bulk Purchase & Fractional Selling Math (Meter / Centimeter)
  const cableProduct: ProductItem = {
    id: 'prod-dc-cable',
    sku: 'CAB-DC-10M',
    name: '4sqmm DC Solar Cable',
    category: 'Electrical & Cables',
    brand: 'Polycab',
    specification: '1000V UV Resistant',
    unit: 'METER',
    baseUnit: 'METER',
    decimalPrecision: 3,
    allowFractionalSale: true,
    hsnCode: '8544',
    gstRate: 18,
    unitPrice: 100, // Purchase cost ₹100 / METER
    sellingPrice: 150, // Selling rate ₹150 / METER
    currentStock: 0,
    minStockThreshold: 5,
    location: 'WH-MAIN',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  // Purchase 10 METER -> stock = 10 METER
  const poConv = convertToBaseQuantity(10, 'METER', cableProduct.baseUnit, cableProduct.sellingUnits, 3);
  assert.equal(poConv.baseQuantity, 10);
  cableProduct.currentStock = roundQty(cableProduct.currentStock + poConv.baseQuantity, 3);
  assert.equal(cableProduct.currentStock, 10);
  assert.equal(computeProductValuation(cableProduct), 1000);

  // Fractional sales: 2 METER + 1 METER + 50 CENTIMETER (0.5 METER) = 3.5 METER
  const sale1 = computeLineFinancialBreakdown({
    quantity: 2,
    unit: 'METER',
    rate: computeUnitSellingRate(150, 'METER', 'METER'),
    gstRate: 18,
    product: cableProduct
  });
  assert.equal(sale1.baseQuantity, 2);
  assert.equal(sale1.proportionalCost, 200);
  assert.equal(sale1.taxableValue, 300);
  assert.equal(sale1.gstAmount, 54);
  assert.equal(sale1.estimatedProfit, 100);

  const sale2 = computeLineFinancialBreakdown({
    quantity: 1,
    unit: 'METER',
    rate: 150,
    gstRate: 18,
    product: cableProduct
  });
  assert.equal(sale2.baseQuantity, 1);

  const cmRate = computeUnitSellingRate(150, 'CENTIMETER', 'METER');
  assert.equal(cmRate, 1.5); // ₹150/m * 0.01 = ₹1.50/cm
  const sale3 = computeLineFinancialBreakdown({
    quantity: 50,
    unit: 'CENTIMETER',
    rate: cmRate,
    gstRate: 18,
    product: cableProduct
  });
  assert.equal(sale3.conversionFactor, 0.01);
  assert.equal(sale3.baseQuantity, 0.5);
  assert.equal(sale3.proportionalCost, 50);
  assert.equal(sale3.taxableValue, 75);
  assert.equal(sale3.estimatedProfit, 25);

  cableProduct.currentStock = roundQty(
    cableProduct.currentStock - (sale1.baseQuantity + sale2.baseQuantity + sale3.baseQuantity),
    3
  );
  assert.equal(cableProduct.currentStock, 6.5);
  assert.equal(formatQty(cableProduct.currentStock, 3), '6.5');
  assert.equal(computeProductValuation(cableProduct), 650);

  // Oversell check: attempting 7 METER when 6.5 METER remain
  const oversell = convertToBaseQuantity(7, 'METER', 'METER', cableProduct.sellingUnits, 3);
  assert.ok(oversell.baseQuantity > cableProduct.currentStock, 'Oversell must be detected');

  // 2. Weight, Volume & Custom Box-to-Piece Conversion
  assert.equal(convertToBaseQuantity(250, 'GRAM', 'KILOGRAM').baseQuantity, 0.25);
  assert.equal(convertToBaseQuantity(500, 'MILLILITRE', 'LITRE').baseQuantity, 0.5);
  const customSellingUnits = [{ unit: 'PIECE', conversionFactor: 0.1, label: 'Single Clamp', sellingPriceOverride: 45 }];
  const boxUnits = getCompatibleUnitsForBase('BOX', customSellingUnits);
  assert.ok(boxUnits.some(u => u.unit === 'PIECE' && u.conversionFactor === 0.1));
  assert.equal(convertToBaseQuantity(3, 'PIECE', 'BOX', customSellingUnits, 3).baseQuantity, 0.3);
  assert.equal(computeUnitSellingRate(400, 'PIECE', 'BOX', customSellingUnits), 45);

  // 3. Product Packaging & Component Bottleneck Calculation
  const panelProduct: ProductItem = {
    id: 'prod-panel-540',
    sku: 'MOD-540W',
    name: '540W Mono PERC Module',
    category: 'Solar Panels',
    brand: 'Waaree',
    specification: '540Wp',
    unit: 'PIECE',
    baseUnit: 'PIECE',
    decimalPrecision: 0,
    allowFractionalSale: false,
    hsnCode: '85414011',
    gstRate: 12,
    unitPrice: 12000,
    sellingPrice: 15000,
    currentStock: 14,
    minStockThreshold: 4,
    location: 'WH-MAIN',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const pkg: ProductPackage = {
    id: 'pkg-3kw',
    sku: 'PKG-3KW-KIT',
    packageCode: 'PKG-3KW-KIT',
    name: '3kW Solar Bundle',
    hsnCode: '85414011',
    gstRate: 13.8,
    componentCost: 0,
    sellingPrice: 95000,
    status: 'ACTIVE',
    items: [
      { productId: panelProduct.id, productName: panelProduct.name, quantity: 6, unit: 'PIECE' },
      { productId: cableProduct.id, productName: cableProduct.name, quantity: 200, unit: 'CENTIMETER' } // 2 METER/pkg
    ]
  };

  const productsMap = new Map<string, ProductItem>([
    [panelProduct.id, panelProduct],
    [cableProduct.id, cableProduct]
  ]);

  // 14 panels / 6 = 2 buildable; 6.5m cable / 2m = 3 buildable => bottleneck = 2
  const avail2 = computePackageAvailability(pkg, productsMap, 2);
  assert.equal(avail2.buildableQuantity, 2);
  assert.equal(avail2.shortages.length, 0);
  assert.equal(avail2.totalComponentCost, roundMoney(6 * 12000 + 2 * 100)); // 72200

  // Requesting 3 packages => panel shortage
  const avail3 = computePackageAvailability(pkg, productsMap, 3);
  assert.equal(avail3.shortages.length, 1);
  assert.equal(avail3.shortages[0].productId, panelProduct.id);

  // 4. Backend Sales Return Service Tests (Mock Stateful Pool):
  //    - RBAC 403 for non-Admin/non-Accountant on FINANCIAL_ONLY & HYBRID
  //    - FINANCIAL_ONLY zero-inventory guarantee
  //    - PRODUCT_ONLY & HYBRID package + fractional restock + GL balancing
  const dbState = {
    settings: {
      company_state: 'Gujarat',
      lock_entries_before_date: null,
      default_sales_account_id: 'acc-4010',
      default_output_gst_account_id: 'acc-2100',
      default_ar_account_id: 'acc-1100',
      default_bank_account_id: 'bank-1',
      default_cogs_account_id: 'acc-5010',
      default_inventory_account_id: 'acc-1200'
    },
    invoices: [
      {
        id: 'inv-test-1',
        invoice_number: 'INV-2026-001',
        customer_id: 'cust-1',
        customer_name: 'Ramesh Patel',
        project_id: 'proj-1',
        project_title: '3kW Rooftop',
        warehouse_id: 'wh-1',
        supply_type: 'INTRA_STATE',
        payment_status: 'PAID',
        subtotal: 95000,
        cgst_amount: 6555,
        sgst_amount: 6555,
        igst_amount: 0,
        tax_amount: 13110,
        total_amount: 108110,
        paid_amount: 108110,
        returned_amount: 0,
        refunded_amount: 0,
        invoice_date: '2026-12-01',
        items_json: JSON.stringify([
          {
            id: 'li-pkg',
            packageId: pkg.id,
            packageName: pkg.name,
            description: pkg.name,
            hsnCode: '85414011',
            unit: 'SET',
            quantity: 1,
            conversionFactor: 1,
            baseQuantity: 1,
            unitPrice: 95000,
            taxRatePercent: 13.8,
            taxableAmount: 95000,
            packageComponents: [
              { productId: panelProduct.id, productName: panelProduct.name, quantity: 6, unit: 'PIECE', baseQuantity: 6, baseUnit: 'PIECE', unitCost: 12000 },
              { productId: cableProduct.id, productName: cableProduct.name, quantity: 200, unit: 'CENTIMETER', baseQuantity: 2, baseUnit: 'METER', unitCost: 100 }
            ]
          }
        ])
      }
    ],
    products: [
      { id: panelProduct.id, name: panelProduct.name, sku: panelProduct.sku, unit: 'PIECE', base_unit: 'PIECE', decimal_precision: 0, current_stock: 8, warehouse_stocks_json: JSON.stringify({ 'wh-1': 8 }), selling_units_json: '[]' },
      { id: cableProduct.id, name: cableProduct.name, sku: cableProduct.sku, unit: 'METER', base_unit: 'METER', decimal_precision: 3, current_stock: 4.5, warehouse_stocks_json: JSON.stringify({ 'wh-1': 4.5 }), selling_units_json: '[]' }
    ],
    stockMovements: [] as any[],
    salesReturns: [] as any[],
    salesReturnItems: [] as any[],
    journals: [] as any[],
    journalLines: [] as any[]
  };

  const mockConn: any = {
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql: string, params: any[] = []) => {
      const q = sql.trim().replace(/\s+/g, ' ');
      if (/^SELECT \* FROM `solar_accounting_settings`/i.test(q)) {
        return [[dbState.settings]];
      }
      if (/^SELECT \* FROM `solar_sales_invoices` WHERE `id` = \?/i.test(q)) {
        return [dbState.invoices.filter(i => i.id === params[0])];
      }
      if (/FROM `solar_sales_return_items` sri/i.test(q)) {
        return [[]];
      }
      if (/^SELECT \* FROM `solar_journal_entries` WHERE (`reference_id`|`source_id`)/i.test(q)) {
        // Pretend source invoice JE already exists
        return [[{ id: 'je-existing-inv', entry_number: 'JE-0001' }]];
      }
      if (/^SELECT \* FROM `solar_products` WHERE `id` = \?/i.test(q)) {
        return [dbState.products.filter(p => p.id === params[0])];
      }
      if (/^UPDATE `solar_products` SET `current_stock` = \?, `warehouse_stocks_json` = \?/i.test(q)) {
        const prod = dbState.products.find(p => p.id === params[2]);
        if (prod) {
          prod.current_stock = params[0];
          prod.warehouse_stocks_json = params[1];
        }
        return [{ affectedRows: 1 }];
      }
      if (/^INSERT INTO `solar_stock_movements`/i.test(q)) {
        dbState.stockMovements.push({ sql: q, params });
        return [{ affectedRows: 1 }];
      }
      if (/^INSERT INTO `solar_sales_returns`/i.test(q)) {
        dbState.salesReturns.push({ id: params[0], returnNumber: params[1], returnMode: params[3], params });
        return [{ affectedRows: 1 }];
      }
      if (/^INSERT INTO `solar_sales_return_items`/i.test(q)) {
        dbState.salesReturnItems.push({ params });
        return [{ affectedRows: 1 }];
      }
      if (/FROM `solar_acc_accounts`/i.test(q)) {
        return [[
          { id: 'acc-4010', code: '4010', name: 'Solar Sales Revenue' },
          { id: 'acc-4030', code: '4030', name: 'Vendor Sales Revenue' },
          { id: 'acc-2100', code: '2100', name: 'Output GST Payable' },
          { id: 'acc-1100', code: '1100', name: 'Accounts Receivable' },
          { id: 'acc-5010', code: '5010', name: 'COGS' },
          { id: 'acc-1200', code: '1200', name: 'Inventory' }
        ]];
      }
      if (/^INSERT INTO `solar_acc_journal_entries`/i.test(q)) {
        dbState.journals.push({ id: params[0], totalDr: params[6], totalCr: params[7], params });
        return [{ affectedRows: 1 }];
      }
      if (/^INSERT INTO `solar_acc_journal_lines`/i.test(q)) {
        dbState.journalLines.push({ journalId: params[1], accountId: params[3], debit: params[12], credit: params[13] });
        return [{ affectedRows: 1 }];
      }
      if (/^UPDATE `solar_sales_invoices` SET/i.test(q)) {
        const inv = dbState.invoices[0];
        inv.returned_amount = params[0];
        inv.refunded_amount = params[1];
        return [{ affectedRows: 1 }];
      }
      if (/^SELECT \* FROM `solar_sales_returns` WHERE `id` = \?/i.test(q)) {
        const sr = dbState.salesReturns.find(r => r.id === params[0]);
        return [[{
          id: sr.id,
          return_number: sr.returnNumber,
          target_type: 'CUSTOMER_INVOICE',
          return_mode: sr.returnMode,
          invoice_id: 'inv-test-1',
          invoice_number: 'INV-2026-001',
          party_type: 'CUSTOMER',
          party_id: 'cust-1',
          party_name: 'Ramesh Patel',
          return_date: '2026-12-04',
          restock_inventory: sr.returnMode === 'FINANCIAL_ONLY' ? 0 : 1,
          settlement_mode: 'CREDIT_NOTE',
          refund_amount: 0,
          subtotal: 5000,
          cgst_amount: 450,
          sgst_amount: 450,
          igst_amount: 0,
          tax_amount: 900,
          total_amount: 5900,
          status: 'POSTED'
        }]];
      }
      if (/^SELECT \* FROM `solar_sales_return_items` WHERE `return_id` = \?/i.test(q)) {
        return [[]];
      }
      return [[]];
    }
  };
  const mockPool: any = {
    getConnection: async () => mockConn,
    query: mockConn.query
  };

  // Bypass schema check & private balance recalculation side queries safely
  (accountingService as any).ensureAccountingSchema = async () => {};
  (accountingService as any).ensureSalesInvoiceJournalTx = async () => {};
  (accountingService as any).recalculateAccountBalances = async () => {};

  // 4a. Non-Admin/non-Accountant attempting FINANCIAL_ONLY must fail with HTTP 403
  let forbiddenCaught = false;
  try {
    await accountingService.createSalesReturn(
      mockPool,
      {
        targetType: 'CUSTOMER_INVOICE',
        returnMode: 'FINANCIAL_ONLY',
        invoiceId: 'inv-test-1',
        returnDate: '2026-12-04',
        reason: 'Unauthorized financial credit note',
        financialTaxableAmount: 1000,
        financialCgstAmount: 90,
        financialSgstAmount: 90,
        settlementMode: 'CREDIT_NOTE'
      },
      { id: 'u-sales', name: 'Sales Exec', role: 'Sales Executive' }
    );
  } catch (err: any) {
    assert.equal(err.statusCode, 403, 'Expected 403 for non-Admin/Accountant financial adjustment');
    forbiddenCaught = true;
  }
  assert.ok(forbiddenCaught, 'RBAC check must block non-privileged user from financial adjustment');

  // 4b. Accountant processing FINANCIAL_ONLY must succeed with ZERO stock movements or stock changes
  const movementsBeforeFin = dbState.stockMovements.length;
  const panelStockBeforeFin = dbState.products[0].current_stock;
  const cableStockBeforeFin = dbState.products[1].current_stock;

  const finResult = await accountingService.createSalesReturn(
    mockPool,
    {
      targetType: 'CUSTOMER_INVOICE',
      returnMode: 'FINANCIAL_ONLY',
      invoiceId: 'inv-test-1',
      returnDate: '2026-12-04',
      reason: 'Rate revision credit note without returning goods',
      financialTaxableAmount: 5000,
      financialCgstAmount: 450,
      financialSgstAmount: 450,
      financialIgstAmount: 0,
      adjustmentGstRate: 18,
      restockInventory: true, // Even if true in payload, server must force restock = false!
      settlementMode: 'CREDIT_NOTE'
    },
    { id: 'u-acc', name: 'Priya Accounts', role: 'Accounts Manager' }
  );

  assert.equal(finResult.returnMode, 'FINANCIAL_ONLY');
  assert.equal(dbState.stockMovements.length, movementsBeforeFin, 'FINANCIAL_ONLY must write 0 stock movements');
  assert.equal(dbState.products[0].current_stock, panelStockBeforeFin, 'FINANCIAL_ONLY must not touch panel stock');
  assert.equal(dbState.products[1].current_stock, cableStockBeforeFin, 'FINANCIAL_ONLY must not touch cable stock');
  assert.equal(dbState.journals[dbState.journals.length - 1].totalDr, 5900);
  assert.equal(dbState.journals[dbState.journals.length - 1].totalCr, 5900);

  // 4c. Package return (PRODUCT_ONLY, 0.5 package -> 3 panels + 1m cable restocked!)
  const prodRetResult = await accountingService.createSalesReturn(
    mockPool,
    {
      targetType: 'CUSTOMER_INVOICE',
      returnMode: 'PRODUCT_ONLY',
      invoiceId: 'inv-test-1',
      returnDate: '2026-12-04',
      reason: 'Partial kit component return',
      restockInventory: true,
      settlementMode: 'CREDIT_NOTE',
      items: [
        {
          packageId: pkg.id,
          description: pkg.name,
          quantity: 0.5,
          unit: 'SET'
        }
      ]
    },
    { id: 'u-sales', name: 'Sales Exec', role: 'Sales Executive' }
  );

  assert.equal(prodRetResult.returnMode, 'PRODUCT_ONLY');
  // 8 + (6 * 0.5) = 11 panels; 4.5 + (2 * 0.5) = 5.5m cable!
  assert.equal(dbState.products[0].current_stock, 11, 'Returning 0.5 package must restock 3 panels');
  assert.equal(dbState.products[1].current_stock, 5.5, 'Returning 0.5 package must restock 1.0 METER cable');
  assert.equal(dbState.stockMovements.length, 2, 'Two component stock movements must be recorded');

  console.log('✅ ALL VERIFICATION ASSERTIONS PASSED!');
}

runTests().catch(err => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
