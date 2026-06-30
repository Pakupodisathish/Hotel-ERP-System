import React, { useState } from 'react';
import { useAppContext } from '../hooks/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { useToast } from '../components/ui/Toast';

export const Chef = () => {
  const {
    property,
    ingredients,
    recipes,
    stocks,
    transactions,
    raisePurchaseRequest,
    posOrderCheckout
  } = useAppContext();

  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [reqItem, setReqItem] = useState('');
  const [reqQty, setReqQty] = useState('');
  const [reqNotes, setReqNotes] = useState('');

  // 1. Filter Ingredients by Search
  const filteredStocks = stocks.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.category.toLowerCase().includes(search.toLowerCase())
  );

  // Pre-fill raise need form on ingredient tap
  const handleItemTap = (ingId: string, deficit: number) => {
    setReqItem(ingId);
    // Suggest rounding up deficit to nearest purchase unit
    const ing = ingredients.find(i => i.id === ingId);
    if (ing) {
      const suggestPurchaseQty = Math.ceil(deficit / ing.conversion_factor);
      setReqQty(String(Math.max(1, suggestPurchaseQty)));
    }
  };

  // Submit Purchase Need Request
  const handleNeedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqItem || !reqQty) return;

    const qtyVal = Number(reqQty);
    if (qtyVal <= 0) {
      toast('Please enter a valid quantity needed', 'error');
      return;
    }

    const success = await raisePurchaseRequest(qtyVal, reqItem, reqNotes);
    if (success) {
      setReqQty('');
      setReqNotes('');
    }
  };

  // Cook / Prepare Dish
  const handleCook = async (recipeId: string) => {
    const success = await posOrderCheckout(recipeId, 1);
    if (success) {
      toast(`Recipe ingredients for 1x ${recipes.find(r => r.id === recipeId)?.name} deducted!`, 'success');
    }
  };

  // Filter local consumption logs (last 15 records)
  const consumptionLogs = transactions
    .filter(tx => tx.property === `Property ${property}` && (tx.type === 'Consume' || tx.type === 'Waste'))
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 15);

  const selectedReqIng = ingredients.find(i => i.id === reqItem);

  return (
    <div className="max-w-xl mx-auto space-y-6">
      
      {/* Property Badge */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Chef Console</h2>
          <p className="text-xs text-slate-400 font-medium mt-0.5">Property {property} • Ramesh's Kitchen Surface</p>
        </div>
      </div>

      {/* 1. Low Stock Alerts Banner */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Predictive Run-out Alerts</h3>
        <div className="space-y-2">
          {stocks.filter(s => s.status !== 'Safe').map(s => (
            <div 
              key={s.id} 
              className={`p-4 rounded-xl border flex items-start gap-3 text-xs leading-relaxed transition-all ${
                s.status === 'Critical' 
                  ? 'bg-red-50/70 border-red-100 text-red-800' 
                  : 'bg-amber-50/70 border-amber-100 text-amber-800'
              }`}
            >
              <span className="text-lg">{s.status === 'Critical' ? '🚨' : '⚠️'}</span>
              <div className="flex-1">
                <p className="font-bold">
                  {s.name} ({s.status === 'Critical' ? 'Critical' : 'Low Stock'})
                </p>
                <p className="text-[11px] mt-0.5 font-medium">
                  {s.daysRemaining === 0 ? (
                    `Stock has depleted! Breached par of ${s.par_level} ${s.base_unit}.`
                  ) : s.daysRemaining <= 99 ? (
                    `Current stock runs out in ${s.daysRemaining} days (daily use: ${s.avgDailyUsage} ${s.base_unit}).`
                  ) : (
                    `Below par of ${s.par_level} ${s.base_unit}. No recent usage tracked.`
                  )}
                </p>
                {s.daysRemaining < s.lead_time && s.daysRemaining > 0 && (
                  <p className="text-[10px] text-red-500 font-bold mt-1">
                    ⚠️ Lead time is {s.lead_time} days. Run-out predicted before delivery! Order now.
                  </p>
                )}
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className="py-1 px-2 border-slate-200 hover:bg-slate-50 cursor-pointer"
                onClick={() => handleItemTap(s.id, Math.max(0, s.par_level - s.totalStock))}
              >
                Request Refill
              </Button>
            </div>
          ))}

          {stocks.filter(s => s.status !== 'Safe').length === 0 && (
            <div className="bg-emerald-50/60 border border-emerald-100 text-emerald-800 rounded-xl p-4 flex items-center gap-2.5 text-xs font-semibold">
              <span className="text-base">✅</span>
              <span>All ingredient levels are safely above property par bounds.</span>
            </div>
          )}
        </div>
      </div>

      {/* 2. Stock levels Search & Grid */}
      <Card>
        <CardHeader className="bg-slate-50/50">
          <CardTitle>Kitchen & Store Stocks</CardTitle>
          <div className="mt-3">
            <Input 
              placeholder="Search ingredient, category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto">
            {filteredStocks.map(s => {
              const deficit = Math.max(0, s.par_level - s.totalStock);
              return (
                <div 
                  key={s.id} 
                  onClick={() => handleItemTap(s.id, deficit)}
                  className="p-4 hover:bg-slate-50/30 flex justify-between items-center text-xs cursor-pointer transition-colors"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-800 flex items-center gap-1.5">
                      <span>{s.name}</span>
                      <span className={`w-2 h-2 rounded-full ${
                        s.status === 'Critical' ? 'bg-red-500 shadow-sm shadow-red-500' :
                        s.status === 'Warning' ? 'bg-amber-400 shadow-sm shadow-amber-400' :
                        'bg-emerald-500'
                      }`}></span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{s.category}</p>
                  </div>
                  <div className="flex gap-4 items-center">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 font-semibold block uppercase">Store</span>
                      <span className="font-bold font-mono text-slate-700">{s.storeStock} {s.base_unit}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 font-semibold block uppercase">Kitchen</span>
                      <span className="font-bold font-mono text-slate-700">{s.kitchenStock} {s.base_unit}</span>
                    </div>
                    <div className="text-right border-l pl-3 border-slate-100">
                      <span className="text-[10px] text-slate-400 font-semibold block uppercase">Par</span>
                      <span className="font-bold font-mono text-slate-500">{s.par_level} {s.base_unit}</span>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredStocks.length === 0 && (
              <p className="text-center text-sm text-slate-400 font-medium py-12 italic">
                No matching ingredients found.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. Raise Need Request */}
      <Card>
        <CardHeader className="bg-slate-50/50">
          <CardTitle>Raise Supply Need Request</CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleNeedSubmit} className="space-y-4">
            <Select 
              label="Ingredient Needed"
              value={reqItem}
              onChange={(e) => setReqItem(e.target.value)}
              options={[
                { value: '', label: '-- Choose Item --' },
                ...ingredients.map(i => ({ value: i.id, label: i.name }))
              ]}
            />

            <div className="grid grid-cols-2 gap-4">
              <Input 
                label={`Quantity Needed (${selectedReqIng?.purchase_unit || 'Units'})`}
                type="number"
                value={reqQty}
                onChange={(e) => setReqQty(e.target.value)}
                required
                disabled={!reqItem}
              />
              <Input 
                label="Manager Comments / Urgency"
                placeholder="e.g. For Friday banquet"
                value={reqNotes}
                onChange={(e) => setReqNotes(e.target.value)}
                disabled={!reqItem}
              />
            </div>

            <Button type="submit" variant="secondary" className="w-full font-bold" disabled={!reqItem}>
              Flag Supply Request
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 4. Recipe Grid (Cooking Simulation) */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Kitchen Menu Recipes</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recipes.map(recipe => (
            <Card key={recipe.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3 border-none bg-slate-50/20">
                <CardTitle className="text-sm font-bold text-slate-800">{recipe.name}</CardTitle>
                <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded-full font-bold text-slate-500 uppercase tracking-wide">
                  {recipe.category}
                </span>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                <div className="text-[11px] text-slate-400 font-medium space-y-1">
                  {recipe.ingredients.map(ri => {
                    const ing = ingredients.find(i => i.id === ri.ingredient_id);
                    return (
                      <div key={ri.ingredient_id} className="flex justify-between">
                        <span>• {ing?.name}</span>
                        <span className="font-mono text-slate-500">{ri.quantity} {ing?.base_unit}</span>
                      </div>
                    );
                  })}
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full text-xs font-bold border-brand-200 text-brand-700 hover:bg-brand-50"
                  onClick={() => handleCook(recipe.id)}
                >
                  🍳 Prepare Portion
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* 5. Kitchen Consumption Log */}
      <Card>
        <CardHeader className="bg-slate-50/50">
          <CardTitle>Recent Kitchen Usage Logs</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto">
            {consumptionLogs.map(log => {
              const ing = ingredients.find(i => i.id === log.ingredient);
              return (
                <div key={log.id} className="p-4 flex justify-between items-start text-xs hover:bg-slate-50/20">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                      <span className={`w-2 h-2 rounded-full ${log.type === 'Waste' ? 'bg-red-400' : 'bg-emerald-400'}`}></span>
                      <span>{ing?.name}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-medium">{log.remarks || log.reason}</p>
                    <p className="text-[9px] text-slate-350">{new Date(log.timestamp).toLocaleString()}</p>
                  </div>
                  <div className="font-mono font-bold text-red-600">
                    -{log.quantity} {log.unit}
                  </div>
                </div>
              );
            })}

            {consumptionLogs.length === 0 && (
              <p className="text-center text-sm text-slate-400 font-medium py-12 italic">
                No consumption logs captured yet for Property {property}.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

    </div>
  );
};

export default Chef;
