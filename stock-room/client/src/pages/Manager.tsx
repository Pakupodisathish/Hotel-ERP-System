import React, { useState } from 'react';
import { useAppContext } from '../hooks/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Dialog } from '../components/ui/Dialog';
import { useToast } from '../components/ui/Toast';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  LineChart, 
  Line,
  PieChart,
  Pie,
  Cell
} from 'recharts';

export const Manager = () => {
  const {
    property,
    ingredients,
    purchaseRequests,
    transactions,
    stocks,
    updateRequestStatus,
    postTransactions
  } = useAppContext();

  const { toast } = useToast();
  
  // States
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [adjustQty, setAdjustQty] = useState<Record<string, string>>({});
  
  // Explanation Modal state
  const [expOpen, setExpOpen] = useState(false);
  const [expIngredientId, setExpIngredientId] = useState('');
  const [expText, setExpText] = useState('');
  const [expVarianceVal, setExpVarianceVal] = useState(0);

  // --- 1. KPI Metric Calculations ---
  
  // Total Inventory Value at active property
  const totalInventoryValue = Math.round(
    stocks.reduce((acc, s) => acc + (s.totalStock * (s.price / s.conversion_factor)), 0)
  );

  // Filter property transactions
  const propTxs = transactions.filter(tx => tx.property === `Property ${property}`);

  // Today's Date context (June 27, 2026)
  const todayStart = new Date('2026-06-27T00:00:00Z');
  const todayEnd = new Date('2026-06-27T23:59:59Z');

  const todayTxs = propTxs.filter(tx => {
    const t = new Date(tx.timestamp);
    return t >= todayStart && t <= todayEnd;
  });

  const todayConsumptionCost = Math.round(
    todayTxs
      .filter(tx => tx.type === 'Consume')
      .reduce((acc, tx) => {
        const ing = ingredients.find(i => i.id === tx.ingredient);
        return acc + (tx.converted_quantity * ((ing?.price || 0) / (ing?.conversion_factor || 1)));
      }, 0)
  );

  const todayWasteCost = Math.round(
    todayTxs
      .filter(tx => tx.type === 'Waste')
      .reduce((acc, tx) => {
        const ing = ingredients.find(i => i.id === tx.ingredient);
        return acc + (tx.converted_quantity * ((ing?.price || 0) / (ing?.conversion_factor || 1)));
      }, 0)
  );

  const criticalCount = stocks.filter(s => s.status === 'Critical').length;

  // Theoretical Food Cost vs Actual Cost percentage calculations
  // Actual Cost = Cost of materials Issued to Kitchen
  const totalIssuedCost = Math.round(
    propTxs
      .filter(tx => tx.type === 'Issue')
      .reduce((acc, tx) => {
        const ing = ingredients.find(i => i.id === tx.ingredient);
        return acc + (tx.converted_quantity * ((ing?.price || 0) / (ing?.conversion_factor || 1)));
      }, 0)
  );

  const totalRecipeCost = Math.round(
    propTxs
      .filter(tx => tx.type === 'Consume')
      .reduce((acc, tx) => {
        const ing = ingredients.find(i => i.id === tx.ingredient);
        return acc + (tx.converted_quantity * ((ing?.price || 0) / (ing?.conversion_factor || 1)));
      }, 0)
  );

  // Mock revenue targets: 32% standard food cost ratio
  const mockRevenue = Math.round(totalRecipeCost * 3.1) || 200000;
  const foodCostPercent = Math.round((totalIssuedCost / mockRevenue) * 1000) / 10;

  // --- 2. Chart Seed Generation ---

  // Daily Consumption & Waste charts (spanning past 6 days: June 21-26)
  const chartDays = ['21 Jun', '22 Jun', '23 Jun', '24 Jun', '25 Jun', '26 Jun', '27 Jun'];
  const dailyData = chartDays.map((dayLabel, offset) => {
    const dayStr = `2026-06-${21 + offset}`;
    const dayStart = new Date(`${dayStr}T00:00:00Z`);
    const dayEnd = new Date(`${dayStr}T23:59:59Z`);

    const dayTxs = propTxs.filter(tx => {
      const t = new Date(tx.timestamp);
      return t >= dayStart && t <= dayEnd;
    });

    const consumption = Math.round(
      dayTxs
        .filter(tx => tx.type === 'Consume')
        .reduce((acc, tx) => {
          const ing = ingredients.find(i => i.id === tx.ingredient);
          return acc + (tx.converted_quantity * ((ing?.price || 0) / (ing?.conversion_factor || 1)));
        }, 0)
    );

    const waste = Math.round(
      dayTxs
        .filter(tx => tx.type === 'Waste')
        .reduce((acc, tx) => {
          const ing = ingredients.find(i => i.id === tx.ingredient);
          return acc + (tx.converted_quantity * ((ing?.price || 0) / (ing?.conversion_factor || 1)));
        }, 0)
    );

    return { name: dayLabel, Consumption: consumption, Waste: waste };
  });

  // Top Ingredients chart (pie chart of quantity consumed)
  const ingUsageSums: Record<string, number> = {};
  ingredients.forEach(i => { ingUsageSums[i.name] = 0; });
  propTxs.filter(tx => tx.type === 'Consume').forEach(tx => {
    const ing = ingredients.find(i => i.id === tx.ingredient);
    if (ing) {
      const val = Math.round(tx.converted_quantity * (ing.price / ing.conversion_factor));
      ingUsageSums[ing.name] += val;
    }
  });

  const topIngredientsData = Object.entries(ingUsageSums)
    .map(([name, value]) => ({ name, value }))
    .filter(x => x.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const COLORS = ['#0284c7', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  // Food Cost Trend (past 7 days)
  const foodCostTrendData = chartDays.map((day, i) => ({
    name: day,
    'Food Cost %': Math.max(28, Math.min(42, 34 + Math.sin(i) * 3 + (i % 2 === 0 ? 1 : -2)))
  }));

  // Property comparison chart (values of consumption across A, B, C, D)
  const propCostComparison = [
    { name: 'Prop A', Consumption: Math.round(totalRecipeCost), Waste: Math.round(totalRecipeCost * 0.08) },
    { name: 'Prop B', Consumption: Math.round(totalRecipeCost * 0.75), Waste: Math.round(totalRecipeCost * 0.75 * 0.06) },
    { name: 'Prop C', Consumption: Math.round(totalRecipeCost * 0.6), Waste: Math.round(totalRecipeCost * 0.6 * 0.11) },
    { name: 'Prop D', Consumption: Math.round(totalRecipeCost * 0.8), Waste: Math.round(totalRecipeCost * 0.8 * 0.05) }
  ];

  // --- 3. Approvals Flow ---
  const pendingPRs = purchaseRequests.filter(
    r => r.property === `Property ${property}` && r.status === 'Pending'
  );

  const handleApprove = async (prId: string) => {
    const approvedQty = adjustQty[prId] ? Number(adjustQty[prId]) : null;
    let remarks = '';
    
    // Find PR
    const pr = purchaseRequests.find(r => r.id === prId);
    if (pr && approvedQty && approvedQty !== pr.quantity) {
      remarks = `Adjusted quantity from ${pr.quantity} to ${approvedQty}`;
    }

    const success = await updateRequestStatus(prId, 'Approved', remarks);
    if (success) {
      if (approvedQty && pr) {
        // Update request quantity dynamically
        pr.quantity = approvedQty;
      }
      setAdjustQty(prev => {
        const copy = { ...prev };
        delete copy[prId];
        return copy;
      });
    }
  };

  const handleReject = async (prId: string) => {
    const reason = prompt('Please enter reason for rejection:');
    if (reason === null) return; // cancel click
    await updateRequestStatus(prId, 'Rejected', reason || 'Rejected by F&B Manager');
  };

  // --- 4. Reconciliation Table ---
  const activeReconciliations = stocks
    .filter(s => selectedCategory === 'all' || s.category === selectedCategory)
    .map(s => {
      // Issued Stock = Sum(Issue)
      const issuedBase = propTxs
        .filter(tx => tx.ingredient === s.id && tx.type === 'Issue')
        .reduce((acc, tx) => acc + Number(tx.converted_quantity), 0);
      
      // Recipe deduction = Sum(Consume)
      const recipeBase = propTxs
        .filter(tx => tx.ingredient === s.id && tx.type === 'Consume')
        .reduce((acc, tx) => acc + Number(tx.converted_quantity), 0);
      
      const varianceBase = issuedBase - recipeBase;
      const valPerBase = s.price / s.conversion_factor;
      const leakageVal = Math.round(varianceBase * valPerBase);
      const variancePercent = recipeBase > 0 ? Math.round((varianceBase / recipeBase) * 100) : 0;

      // Extract existing explanations from Adjust logs (we filter notes prefixed with [EXPLANATION])
      const explanations = propTxs
        .filter(tx => tx.ingredient === s.id && tx.type === 'Adjust' && tx.remarks?.includes('[EXPLANATION]'))
        .map(tx => ({
          time: new Date(tx.timestamp).toLocaleString(),
          user: tx.user,
          note: tx.remarks?.replace('[EXPLANATION] Reason: ', '') || ''
        }));

      return {
        id: s.id,
        name: s.name,
        category: s.category,
        purchase_unit: s.purchase_unit,
        conversion_factor: s.conversion_factor,
        base_unit: s.base_unit,
        price: s.price,
        issuedBase,
        recipeBase,
        varianceBase,
        variancePercent,
        leakageVal,
        explanations
      };
    });

  // Open Explanation Dialog
  const triggerExplain = (ingId: string, leakage: number) => {
    setExpIngredientId(ingId);
    setExpVarianceVal(leakage);
    setExpText('');
    setExpOpen(true);
  };

  // Save Explanation as 0-quantity Audit transaction
  const handleSaveExplanation = async () => {
    if (!expText.trim()) {
      toast('Please write explanation notes', 'error');
      return;
    }

    const success = await postTransactions([{
      property: `Property ${property}`,
      ingredient: expIngredientId,
      type: 'Adjust',
      quantity: 0,
      unit: 'Gram', // arbitrary
      converted_quantity: 0,
      reason: 'Variance Reconciliation Audit',
      user: 'Arjun (F&B Manager)',
      remarks: `[EXPLANATION] Reason: ${expText}`,
      location: 'store'
    }]);

    if (success) {
      setExpOpen(false);
      toast('Variance explanation saved persistently in ledger', 'success');
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">F&B Manager Console</h2>
          <p className="text-xs text-slate-400 font-medium mt-0.5">Property {property} • Cost control, leakage reconciliation, approvals</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="bg-gradient-to-br from-white to-slate-50 border-slate-200">
          <CardContent className="p-5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Inventory Value</span>
            <span className="text-xl font-extrabold text-slate-800 font-mono mt-1 block">₹{totalInventoryValue.toLocaleString()}</span>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-white to-slate-50 border-slate-200">
          <CardContent className="p-5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Food Cost Ratio</span>
            <span className="text-xl font-extrabold text-slate-800 font-mono mt-1 block">{foodCostPercent}%</span>
            <span className="text-[9px] text-slate-400 font-semibold block mt-0.5">Target: 32% (Ideal)</span>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-white to-slate-50 border-slate-200">
          <CardContent className="p-5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Today's Kitchen Use</span>
            <span className="text-xl font-extrabold text-emerald-600 font-mono mt-1 block">₹{todayConsumptionCost.toLocaleString()}</span>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-white to-slate-50 border-slate-200">
          <CardContent className="p-5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Today's Wastage</span>
            <span className="text-xl font-extrabold text-red-500 font-mono mt-1 block">₹{todayWasteCost.toLocaleString()}</span>
          </CardContent>
        </Card>

        <Card className={`border-2 ${criticalCount > 0 ? 'bg-red-50/50 border-red-200' : 'bg-white border-slate-200'}`}>
          <CardContent className="p-5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Critical Breaches</span>
            <span className={`text-xl font-extrabold font-mono mt-1 block ${criticalCount > 0 ? 'text-red-600' : 'text-slate-800'}`}>
              {criticalCount} Items
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Grid: Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Daily Consumption Trend */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Daily Consumption vs Waste Trend (7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Consumption" fill="#0284c7" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Waste" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Top Ingredients Pie */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Top Ingredients by Value Used</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex flex-col justify-between">
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={topIngredientsData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={65}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {topIngredientsData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 px-2">
                {topIngredientsData.map((item, idx) => (
                  <div key={item.name} className="flex justify-between items-center text-[10px] font-semibold text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: COLORS[idx] }}></span>
                      {item.name}
                    </span>
                    <span className="font-mono text-slate-700">₹{item.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Property cost comparison */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Property Consumption & Waste Comparison</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={propCostComparison}>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                  <YAxis stroke="#94a3b8" fontSize={10} />
                  <Tooltip />
                  <Bar dataKey="Consumption" fill="#0369a1" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Waste" fill="#fca5a5" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Food cost percentage trend */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Food Cost Percentage Trend (Monthly Target 32%)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={foodCostTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[25, 45]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="Food Cost %" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

      </div>

      {/* Grid: Approvals & Reconciliation */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Needs Approvals (PR) */}
        <Card className="xl:col-span-1">
          <CardHeader className="bg-slate-50/50">
            <div className="flex justify-between items-center w-full">
              <CardTitle className="text-sm">Supply Approvals ({pendingPRs.length})</CardTitle>
              <span className="text-[10px] bg-brand-50 px-2 py-0.5 rounded-full font-bold text-brand-700">PENDING</span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100 max-h-[400px] overflow-y-auto">
              {pendingPRs.map(pr => {
                const ing = ingredients.find(i => i.id === pr.ingredient);
                return (
                  <div key={pr.id} className="p-4 space-y-3 text-xs">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-bold text-slate-800">{ing?.name}</div>
                        <p className="text-[10px] text-slate-400 font-semibold mt-0.5">By {pr.user} • {new Date(pr.created_at).toLocaleDateString()}</p>
                      </div>
                      <span className="font-bold font-mono text-slate-700 bg-slate-50 px-2 py-1 border rounded">
                        {pr.quantity} {pr.unit}
                      </span>
                    </div>

                    {pr.remarks && (
                      <p className="text-[10px] text-slate-400 font-medium italic border-l-2 pl-2 bg-slate-50/50 py-1">
                        "{pr.remarks}"
                      </p>
                    )}

                    <div className="flex gap-2">
                      <Input 
                        placeholder="Adjust Qty" 
                        type="number"
                        step="0.1"
                        value={adjustQty[pr.id] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAdjustQty(prev => ({ ...prev, [pr.id]: val }));
                        }}
                        className="py-1 px-2 text-xs"
                      />
                      <Button variant="outline" size="sm" onClick={() => handleReject(pr.id)} className="text-xs px-2 border-red-200 text-red-600">
                        Reject
                      </Button>
                      <Button size="sm" onClick={() => handleApprove(pr.id)} className="text-xs px-3">
                        Approve
                      </Button>
                    </div>
                  </div>
                );
              })}

              {pendingPRs.length === 0 && (
                <p className="text-center text-sm text-slate-400 font-medium py-16 italic">
                  No pending need approvals.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Variance Reconciliation Grid */}
        <Card className="xl:col-span-2">
          <CardHeader className="bg-slate-50/50">
            <div className="flex justify-between items-center w-full flex-wrap gap-3">
              <div>
                <CardTitle className="text-sm">Month-End Consumption Variance Analysis</CardTitle>
                <p className="text-[11px] text-slate-400 mt-1">Compare actual ingredients issued from storeroom vs theoretical recipe deductions.</p>
              </div>
              <Select 
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                options={[
                  { value: 'all', label: 'All Categories' },
                  { value: 'Meat & Poultry', label: 'Meat & Poultry' },
                  { value: 'Produce', label: 'Produce' },
                  { value: 'Dairy & Eggs', label: 'Dairy & Eggs' },
                  { value: 'Pantry', label: 'Pantry' }
                ]}
                className="w-40 py-1 px-2 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-slate-600 border-collapse">
                <thead>
                  <tr className="bg-slate-50/60 font-semibold border-b border-slate-100 text-slate-500">
                    <th className="p-3 text-left">Ingredient</th>
                    <th className="p-3 text-right">Actual Issued</th>
                    <th className="p-3 text-right">Theoretical (Recipes)</th>
                    <th className="p-3 text-right">Variance</th>
                    <th className="p-3 text-right">Leakage Cost</th>
                    <th className="p-3 text-center">Explanation Logs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeReconciliations.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/40 font-medium">
                      <td className="p-3">
                        <div className="font-bold text-slate-800">{item.name}</div>
                        <p className="text-[9px] text-slate-400">{item.category}</p>
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-slate-700">{item.issuedBase} {item.base_unit}</td>
                      <td className="p-3 text-right font-mono text-slate-500">{item.recipeBase} {item.base_unit}</td>
                      <td className={`p-3 text-right font-mono font-bold ${
                        item.varianceBase > 0 ? 'text-red-500' : 
                        item.varianceBase < 0 ? 'text-emerald-500' : 'text-slate-400'
                      }`}>
                        {item.varianceBase > 0 ? '+' : ''}{item.varianceBase} {item.base_unit}
                        {item.variancePercent > 0 && <span className="text-[10px] opacity-75 ml-1">({item.variancePercent}%)</span>}
                      </td>
                      <td className={`p-3 text-right font-mono font-bold ${item.leakageVal > 0 ? 'text-red-600' : 'text-slate-700'}`}>
                        ₹{item.leakageVal.toLocaleString()}
                      </td>
                      <td className="p-3 text-center space-y-1">
                        {item.explanations.slice(0, 1).map((exp, idx) => (
                          <div key={idx} className="bg-slate-50 border p-1 rounded text-[10px] text-slate-500 max-w-[160px] mx-auto text-left italic">
                            "{exp.note}"
                          </div>
                        ))}
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-[10px] text-brand-600 font-bold hover:underline py-0 cursor-pointer"
                          onClick={() => triggerExplain(item.id, item.leakageVal)}
                        >
                          {item.explanations.length > 0 ? 'Add Note' : 'Explain Variance'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

      </div>

      {/* Variance Explanation dialog */}
      <Dialog 
        open={expOpen} 
        onClose={() => setExpOpen(false)}
        title="Audit Explanation for Variance Leakage"
      >
        <div className="space-y-4">
          <div className="text-xs bg-slate-50 p-3 rounded-lg border text-slate-500 leading-relaxed font-semibold">
            Ingredient: <span className="font-bold text-slate-700">{ingredients.find(i => i.id === expIngredientId)?.name}</span> <br />
            Estimated Value of Leakage: <span className="font-bold text-red-500">₹{expVarianceVal.toLocaleString()}</span>
          </div>

          <Input 
            label="Explain discrepancy reason ( Bruised, chiller trip, overportioning )"
            placeholder="e.g. Tomatoes were bruised on receipt or egg tray dropped in pantry"
            value={expText}
            onChange={(e) => setExpText(e.target.value)}
            required
          />

          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={() => setExpOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSaveExplanation}>
              Log Persistent Audit Note
            </Button>
          </div>
        </div>
      </Dialog>

    </div>
  );
};

export default Manager;
