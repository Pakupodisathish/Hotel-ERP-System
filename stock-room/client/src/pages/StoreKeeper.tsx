import React, { useState, useEffect } from 'react';
import { useAppContext } from '../hooks/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { useToast } from '../components/ui/Toast';

export const StoreKeeper = () => {
  const { 
    property, 
    ingredients, 
    purchaseOrders, 
    transactions,
    stocks,
    postTransactions, 
    offlineQueueCount,
    isOnline
  } = useAppContext();
  
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'receive' | 'issue' | 'adjust' | 'history'>('receive');

  // Form States - Receive
  const [selectedPoId, setSelectedPoId] = useState('');
  const [rcvQty, setRcvQty] = useState('');
  const [isShort, setIsShort] = useState(false);
  const [isDamaged, setIsDamaged] = useState(false);
  const [rcvNotes, setRcvNotes] = useState('');

  // Form States - Issue
  const [issueItem, setIssueItem] = useState('');
  const [issueQty, setIssueQty] = useState('');
  const [issueUnit, setIssueUnit] = useState('');
  const [issueSlip, setIssueSlip] = useState('');

  // Form States - Adjust
  const [adjItem, setAdjItem] = useState('');
  const [adjLoc, setAdjLoc] = useState<'store' | 'kitchen'>('store');
  const [adjQty, setAdjQty] = useState('');
  const [adjNotes, setAdjNotes] = useState('');

  // Auto-fill Receive Details
  const selectedPo = purchaseOrders.find(po => po.id === selectedPoId);
  const relIngredient = selectedPo ? ingredients.find(i => i.id === selectedPo.ingredient) : null;

  useEffect(() => {
    if (selectedPo) {
      setRcvQty(String(selectedPo.quantity));
    } else {
      setRcvQty('');
    }
    setIsShort(false);
    setIsDamaged(false);
    setRcvNotes('');
  }, [selectedPo]);

  // Handle PO Receipt
  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPo || !relIngredient) return;

    const qtyVal = Number(rcvQty);
    if (qtyVal <= 0) {
      toast('Please enter a valid quantity received', 'error');
      return;
    }

    const baseQty = qtyVal * relIngredient.conversion_factor;
    const orderedBaseQty = selectedPo.quantity * relIngredient.conversion_factor;

    let finalRemarks = 'Delivery received against PO';
    if (isShort || qtyVal < selectedPo.quantity) {
      finalRemarks = `[SHORT DELIVERY] Received ${qtyVal} ${selectedPo.unit} vs Ordered ${selectedPo.quantity}. Notes: ${rcvNotes}`;
    }
    if (isDamaged) {
      finalRemarks += ` | [DAMAGED QUANTITY] ${rcvNotes}`;
    }

    const success = await postTransactions([{
      property: `Property ${property}`,
      ingredient: relIngredient.id,
      type: 'Receive',
      quantity: qtyVal,
      unit: selectedPo.unit,
      converted_quantity: baseQty,
      reason: isShort || isDamaged ? 'Discrepancy shipment receipt' : 'Purchase order delivery',
      user: 'Kavitha (Store Keeper)',
      remarks: `${finalRemarks} [${selectedPo.id}]`,
      location: 'store'
    }]);

    if (success) {
      setSelectedPoId('');
    }
  };

  // Populate Issue Units
  const activeIssueIng = ingredients.find(i => i.id === issueItem);
  const issueUnits = activeIssueIng 
    ? [activeIssueIng.base_unit, activeIssueIng.purchase_unit, 'kg', 'L', 'g', 'ml'].filter((u, i, arr) => arr.indexOf(u) === i)
    : [];

  useEffect(() => {
    if (activeIssueIng) {
      setIssueUnit(activeIssueIng.purchase_unit);
    } else {
      setIssueUnit('');
    }
  }, [activeIssueIng]);

  // Handle Issue
  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeIssueIng) return;

    const qtyVal = Number(issueQty);
    if (qtyVal <= 0) {
      toast('Please enter a valid quantity', 'error');
      return;
    }

    // Convert to base units
    let factor = 1;
    if (issueUnit === activeIssueIng.purchase_unit) {
      factor = activeIssueIng.conversion_factor;
    } else if (issueUnit === 'kg' && activeIssueIng.base_unit === 'g') {
      factor = 1000;
    } else if (issueUnit === 'L' && activeIssueIng.base_unit === 'ml') {
      factor = 1000;
    }
    
    const baseQty = qtyVal * factor;

    // Check stock limit
    const currentStock = stocks.find(s => s.id === issueItem);
    const storeStockVal = currentStock ? currentStock.storeStock : 0;
    if (baseQty > storeStockVal) {
      if (!confirm(`Warning: Issuing exceeds store stock (${storeStockVal / activeIssueIng.conversion_factor} ${activeIssueIng.purchase_unit} available). Force issue?`)) {
        return;
      }
    }

    const success = await postTransactions([{
      property: `Property ${property}`,
      ingredient: issueItem,
      type: 'Issue',
      quantity: qtyVal,
      unit: issueUnit,
      converted_quantity: baseQty,
      reason: 'Issued to kitchen',
      user: 'Kavitha (Store Keeper)',
      remarks: issueSlip ? `Issue slip #${issueSlip}` : 'Standard kitchen issue',
      location: 'store'
    }]);

    if (success) {
      setIssueQty('');
      setIssueSlip('');
      toast('Ingredients successfully issued to kitchen', 'success');
    }
  };

  // Adjustments current values
  const activeAdjIng = ingredients.find(i => i.id === adjItem);
  const activeAdjStock = activeAdjIng ? stocks.find(s => s.id === adjItem) : null;
  const currentBaseQty = activeAdjStock 
    ? (adjLoc === 'store' ? activeAdjStock.storeStock : activeAdjStock.kitchenStock)
    : 0;

  // Handle Adjust
  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAdjIng || !activeAdjStock) return;

    const countVal = Number(adjQty);
    if (countVal < 0) {
      toast('Counted stock cannot be negative', 'error');
      return;
    }

    // Adjust unit is base unit
    const countBase = countVal; // in base units
    const deltaBase = countBase - currentBaseQty;

    if (deltaBase === 0) {
      toast('Adjusted count matches records, no changes written', 'info');
      return;
    }

    const success = await postTransactions([{
      property: `Property ${property}`,
      ingredient: adjItem,
      type: 'Adjust',
      quantity: deltaBase,
      unit: activeAdjIng.base_unit,
      converted_quantity: deltaBase,
      reason: adjNotes || 'Inventory count adjustment',
      user: 'Kavitha (Store Keeper)',
      remarks: `Audited ${adjLoc}. Discrepancy delta: ${deltaBase > 0 ? '+' : ''}${deltaBase} ${activeAdjIng.base_unit}`,
      location: adjLoc
    }]);

    if (success) {
      setAdjQty('');
      setAdjNotes('');
      toast('Audit adjustment committed successfully', 'success');
    }
  };

  // Get active property pending PO list
  const activePOs = purchaseOrders.filter(
    po => po.property === `Property ${property}` && (po.status === 'Ordered' || po.status === 'Partially Delivered')
  );

  // Get recent property transactions
  const activeTxs = transactions
    .filter(tx => tx.property === `Property ${property}`)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 15);

  return (
    <div className="max-w-xl mx-auto space-y-6">
      
      {/* Offline Queue alerts */}
      {(!isOnline || offlineQueueCount > 0) && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 flex items-center justify-between shadow-sm animate-pulse">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">⚠️</span>
            <div className="text-sm">
              <p className="font-bold">Offline Sync Active</p>
              <p className="text-xs text-amber-600 font-medium">
                {!isOnline ? 'You are working offline. ' : 'Reconnected. '}
                {offlineQueueCount} transactions pending synchronization.
              </p>
            </div>
          </div>
          {!isOnline && <span className="text-xs font-semibold px-2 py-0.5 bg-amber-100 rounded-full">LOCAL BACKUP</span>}
        </div>
      )}

      {/* Screen Title */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Storeroom App</h2>
          <p className="text-xs text-slate-400 font-medium mt-0.5">Property {property} • Ramesh & Kavitha's Tablet</p>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex bg-slate-100 p-1.5 rounded-xl border border-slate-200 shadow-inner">
        <button 
          onClick={() => setActiveTab('receive')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeTab === 'receive' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          📥 Receive
        </button>
        <button 
          onClick={() => setActiveTab('issue')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeTab === 'issue' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          📤 Issue
        </button>
        <button 
          onClick={() => setActiveTab('adjust')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeTab === 'adjust' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          🔧 Audit Count
        </button>
        <button 
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${activeTab === 'history' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          📜 Log History
        </button>
      </div>

      {/* TAB CONTENT: RECEIVE */}
      {activeTab === 'receive' && (
        <Card>
          <CardHeader className="bg-slate-50/50">
            <div>
              <CardTitle>Receive Shipment</CardTitle>
              <p className="text-xs text-slate-400 mt-1">Reconcile and intake incoming vendor orders at the loading dock.</p>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleReceive} className="space-y-4">
              <Select 
                label="Select Purchase Order"
                value={selectedPoId}
                onChange={(e) => setSelectedPoId(e.target.value)}
                options={[
                  { value: '', label: '-- Choose Ordered PO --' },
                  ...activePOs.map(po => {
                    const ing = ingredients.find(i => i.id === po.ingredient);
                    return { value: po.id, label: `${po.po_number} - ${ing?.name} (${po.quantity} ${po.unit})` };
                  })
                ]}
              />

              {selectedPo && relIngredient && (
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 text-sm space-y-3 animate-slide-up">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div><span className="text-slate-400">Vendor:</span> <span className="font-semibold text-slate-700">{selectedPo.vendor}</span></div>
                    <div><span className="text-slate-400">Expected:</span> <span className="font-semibold text-slate-700">{new Date(selectedPo.expected_delivery).toLocaleDateString()}</span></div>
                  </div>

                  <hr className="border-slate-100" />

                  <Input 
                    label={`Received Qty (${selectedPo.unit})`}
                    type="number"
                    step="0.1"
                    value={rcvQty}
                    onChange={(e) => {
                      setRcvQty(e.target.value);
                      const q = Number(e.target.value);
                      setIsShort(q < selectedPo.quantity);
                    }}
                  />

                  <div className="flex gap-4 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-600">
                      <input 
                        type="checkbox" 
                        checked={isShort} 
                        onChange={(e) => setIsShort(e.target.checked)} 
                        className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 h-4 w-4"
                      />
                      Short Delivery
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-600">
                      <input 
                        type="checkbox" 
                        checked={isDamaged} 
                        onChange={(e) => setIsDamaged(e.target.checked)} 
                        className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 h-4 w-4"
                      />
                      Damaged Quantities
                    </label>
                  </div>

                  {(isShort || isDamaged) && (
                    <Input 
                      label="Damage / Shortage Notes"
                      placeholder="e.g. Bruised tomatoes discarded or shorted 5 units"
                      value={rcvNotes}
                      onChange={(e) => setRcvNotes(e.target.value)}
                      required
                    />
                  )}

                  <Button type="submit" className="w-full font-bold pt-2.5">
                    Confirm Delivery & Update Stock
                  </Button>
                </div>
              )}

              {activePOs.length === 0 && (
                <p className="text-center text-sm text-slate-400 font-medium py-6 italic">
                  No active ordered POs. Order needs generated first in Chef/Manager roles.
                </p>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB CONTENT: ISSUE */}
      {activeTab === 'issue' && (
        <Card>
          <CardHeader className="bg-slate-50/50">
            <div>
              <CardTitle>Issue Stock to Kitchen</CardTitle>
              <p className="text-xs text-slate-400 mt-1">Deduct stock from storeroom and issue it to Ramesh's cooking team.</p>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleIssue} className="space-y-4">
              <Select 
                label="Ingredient"
                value={issueItem}
                onChange={(e) => setIssueItem(e.target.value)}
                options={[
                  { value: '', label: '-- Select Item --' },
                  ...ingredients.map(ing => ({ value: ing.id, label: ing.name }))
                ]}
              />

              {issueItem && (
                <div className="space-y-4 animate-slide-up">
                  <div className="grid grid-cols-2 gap-4">
                    <Input 
                      label="Quantity"
                      type="number"
                      step="0.01"
                      value={issueQty}
                      onChange={(e) => setIssueQty(e.target.value)}
                      required
                    />
                    <Select 
                      label="Unit"
                      value={issueUnit}
                      onChange={(e) => setIssueUnit(e.target.value)}
                      options={issueUnits.map(u => ({ value: u, label: u }))}
                    />
                  </div>

                  <Input 
                    label="Manual Issue Slip Number"
                    placeholder="e.g. SLIP-2051"
                    value={issueSlip}
                    onChange={(e) => setIssueSlip(e.target.value)}
                  />

                  {activeIssueIng && (
                    <p className="text-xs text-slate-400 font-medium">
                      Current Store Stock: <span className="font-semibold text-slate-600">
                        {stocks.find(s => s.id === issueItem)?.storeStock || 0} {activeIssueIng.base_unit}
                      </span>
                    </p>
                  )}

                  <Button type="submit" className="w-full font-bold">
                    Deduct Store & Send to Kitchen
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB CONTENT: ADJUST */}
      {activeTab === 'adjust' && (
        <Card>
          <CardHeader className="bg-slate-50/50">
            <div>
              <CardTitle>Physical Inventory Count Audit</CardTitle>
              <p className="text-xs text-slate-400 mt-1">Adjust discrepancies between recorded numbers and physical audits.</p>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleAdjust} className="space-y-4">
              <Select 
                label="Ingredient"
                value={adjItem}
                onChange={(e) => setAdjItem(e.target.value)}
                options={[
                  { value: '', label: '-- Select Item --' },
                  ...ingredients.map(ing => ({ value: ing.id, label: ing.name }))
                ]}
              />

              <div className="grid grid-cols-2 gap-4">
                <Select 
                  label="Stock Location"
                  value={adjLoc}
                  onChange={(e) => setAdjLoc(e.target.value as any)}
                  options={[
                    { value: 'store', label: 'Storeroom' },
                    { value: 'kitchen', label: 'Kitchen' }
                  ]}
                />

                <Input 
                  label={`Physical Counted (${activeAdjIng?.base_unit || ''})`}
                  type="number"
                  step="0.01"
                  value={adjQty}
                  onChange={(e) => setAdjQty(e.target.value)}
                  required
                  disabled={!adjItem}
                />
              </div>

              {adjItem && activeAdjIng && (
                <div className="space-y-4 animate-slide-up">
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 flex justify-between text-xs font-semibold">
                    <span className="text-slate-400">Current Computed Stock:</span>
                    <span className="text-slate-700">{currentBaseQty} {activeAdjIng.base_unit}</span>
                  </div>

                  <Input 
                    label="Audit Reason"
                    placeholder="e.g. Found damaged milk, spill correction"
                    value={adjNotes}
                    onChange={(e) => setAdjNotes(e.target.value)}
                    required
                  />

                  <Button type="submit" className="w-full font-bold">
                    Submit Audit Correction
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB CONTENT: LOG HISTORY */}
      {activeTab === 'history' && (
        <Card>
          <CardHeader className="bg-slate-50/50">
            <div>
              <CardTitle>Recent Ledgers (Property {property})</CardTitle>
              <p className="text-xs text-slate-400 mt-1">Audit log of transactions registered on this property.</p>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
              {activeTxs.map(tx => {
                const ing = ingredients.find(i => i.id === tx.ingredient);
                return (
                  <div key={tx.id} className="p-4 hover:bg-slate-50/50 flex justify-between items-start text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-slate-800">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] ${
                          tx.type === 'Receive' ? 'bg-blue-50 text-blue-700' :
                          tx.type === 'Issue' ? 'bg-amber-50 text-amber-700' :
                          tx.type === 'Consume' ? 'bg-emerald-50 text-emerald-700' :
                          'bg-red-50 text-red-700'
                        }`}>
                          {tx.type}
                        </span>
                        <span>{ing?.name}</span>
                      </div>
                      <p className="text-slate-400 font-medium">Ref: {tx.remarks || tx.reason || 'None'}</p>
                      <p className="text-slate-350 text-[10px]">{new Date(tx.timestamp).toLocaleString()}</p>
                    </div>
                    <div className="text-right font-bold font-mono text-slate-700">
                      {tx.type === 'Consume' || tx.type === 'Waste' ? '-' : ''}
                      {tx.quantity} {tx.unit}
                    </div>
                  </div>
                );
              })}

              {activeTxs.length === 0 && (
                <p className="text-center text-sm text-slate-400 font-medium py-12 italic">
                  No transaction ledger logs found for Property {property}.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

    </div>
  );
};

export default StoreKeeper;
