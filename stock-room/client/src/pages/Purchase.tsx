import React, { useState } from 'react';
import { useAppContext } from '../hooks/AppContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { useToast } from '../components/ui/Toast';

export const Purchase = () => {
  const {
    properties,
    ingredients,
    purchaseRequests,
    purchaseOrders,
    chainStock,
    consolidateRequests,
    refetch
  } = useAppContext();

  const { toast } = useToast();

  const [selectedPropFilter, setSelectedPropFilter] = useState('all');
  const [selectedRequests, setSelectedRequests] = useState<string[]>([]);
  const [recentPoNumber, setRecentPoNumber] = useState<string | null>(null);

  // 1. Consolidated purchase orders preview calculations
  const consolidatedPOs = purchaseOrders.filter(po => po.id === recentPoNumber);
  
  // Group consolidated POs by vendor for preview
  const groupedPOs: Record<string, typeof consolidatedPOs> = {};
  consolidatedPOs.forEach(po => {
    if (!groupedPOs[po.vendor]) {
      groupedPOs[po.vendor] = [];
    }
    groupedPOs[po.vendor].push(po);
  });

  // 2. Filter approved requests for consolidator
  const approvedRequests = purchaseRequests.filter(
    r => r.status === 'Approved' && 
    (selectedPropFilter === 'all' || r.property === `Property ${selectedPropFilter}`)
  );

  const handleSelectRequest = (prId: string) => {
    setSelectedRequests(prev => {
      if (prev.includes(prId)) {
        return prev.filter(id => id !== prId);
      } else {
        return [...prev, prId];
      }
    });
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedRequests(approvedRequests.map(r => r.id));
    } else {
      setSelectedRequests([]);
    }
  };

  // Build Consolidated Purchase Order
  const handleConsolidate = async () => {
    if (selectedRequests.length === 0) return;
    
    const poNum = await consolidateRequests(selectedRequests);
    if (poNum) {
      setRecentPoNumber(poNum);
      setSelectedRequests([]);
      toast(`Purchase order set ${poNum} successfully sent to vendors!`, 'success');
    }
  };

  // --- CSV Export Helper ---
  const handleExportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Ingredient,Property A,Property B,Property C,Property D,Total,Vendor,Lead Time,Price per Purchase Unit\n';

    ingredients.forEach(ing => {
      const stock = chainStock?.[ing.id] || {};
      const propA = stock['Property A'] || 0;
      const propB = stock['Property B'] || 0;
      const propC = stock['Property C'] || 0;
      const propD = stock['Property D'] || 0;
      const total = propA + propB + propC + propD;

      csvContent += `"${ing.name}",${propA},${propB},${propC},${propD},${total},"${ing.vendor}",${ing.lead_time},${ing.price}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `StockRoom_Chain_Stock_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('Stock matrix exported to CSV', 'success');
  };

  // --- PDF Export Print Sheet Helper ---
  const handleExportPDF = () => {
    if (!recentPoNumber || consolidatedPOs.length === 0) {
      toast('Generate a consolidated order first to export PDF', 'warning');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast('Popups blocked! Please allow popups to export order sheets.', 'error');
      return;
    }

    // Generate HTML for vendor print
    let vendorSheetsHtml = '';
    Object.keys(groupedPOs).forEach(vName => {
      const pos = groupedPOs[vName];
      const grandTotal = pos.reduce((acc, po) => acc + po.totalPrice, 0);

      vendorSheetsHtml += `
        <div style="page-break-after: always; font-family: sans-serif; padding: 40px; color: #1e293b;">
          <div style="display: flex; justify-content: space-between; border-bottom: 2px solid #0284c7; padding-bottom: 20px;">
            <div>
              <h1 style="color: #0284c7; margin: 0; font-size: 28px;">STOCKROOM ERP</h1>
              <p style="margin: 5px 0 0 0; font-size: 12px; color: #64748b;">Chain procurement invoice request sheet</p>
            </div>
            <div style="text-align: right;">
              <h2 style="margin: 0; font-size: 16px; color: #475569;">PURCHASE ORDER</h2>
              <p style="margin: 5px 0 0 0; font-size: 14px; font-weight: bold; color: #0f172a;">PO Number: ${recentPoNumber}</p>
              <p style="margin: 3px 0 0 0; font-size: 12px; color: #64748b;">Date: ${new Date().toLocaleDateString()}</p>
            </div>
          </div>

          <div style="margin-top: 30px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; font-size: 13px;">
            <div>
              <h3 style="margin: 0 0 8px 0; font-size: 12px; text-transform: uppercase; color: #64748b;">Vendor:</h3>
              <p style="margin: 0; font-weight: bold; font-size: 15px; color: #0f172a;">${vName}</p>
              <p style="margin: 4px 0 0 0; color: #475569;">Procurement Department</p>
            </div>
            <div style="text-align: right;">
              <h3 style="margin: 0 0 8px 0; font-size: 12px; text-transform: uppercase; color: #64748b;">Ship To:</h3>
              <p style="margin: 0; font-weight: bold; font-size: 14px; color: #0f172a;">StockRoom Corporate Chain Ltd</p>
              <p style="margin: 4px 0 0 0; color: #475569;">Multi-Property Hotel outlets</p>
            </div>
          </div>

          <table style="width: 100%; border-collapse: collapse; margin-top: 40px; font-size: 13px;">
            <thead>
              <tr style="background-color: #f8fafc; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #475569;">
                <th style="padding: 10px; text-align: left;">Property Outlet</th>
                <th style="padding: 10px; text-align: left;">Ingredient Description</th>
                <th style="padding: 10px; text-align: right;">Quantity Ordered</th>
                <th style="padding: 10px; text-align: right;">Purchase Price</th>
                <th style="padding: 10px; text-align: right;">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              ${pos.map(po => {
                const ing = ingredients.find(i => i.id === po.ingredient);
                return `
                  <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 12px 10px; font-weight: bold;">${po.property}</td>
                    <td style="padding: 12px 10px;">${ing?.name}</td>
                    <td style="padding: 12px 10px; text-align: right; font-weight: bold;">${po.quantity} ${po.unit}</td>
                    <td style="padding: 12px 10px; text-align: right;">₹${ing?.price.toLocaleString()}</td>
                    <td style="padding: 12px 10px; text-align: right; font-weight: bold; color: #0284c7;">₹${po.totalPrice.toLocaleString()}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>

          <div style="margin-top: 40px; display: flex; justify-content: flex-end;">
            <div style="width: 250px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; font-size: 14px;">
              <div style="display: flex; justify-content: space-between; font-weight: bold;">
                <span style="color: #475569;">Total Cost:</span>
                <span style="color: #0284c7; font-size: 16px;">₹${grandTotal.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div style="margin-top: 80px; font-size: 11px; text-align: center; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px;">
            This order is generated electronically. Delivery lead times are vendor-committed.
          </div>
        </div>
      `;
    });

    printWindow.document.write(`
      <html>
        <head><title>PO-${recentPoNumber}</title></head>
        <body onload="window.print(); window.close();" style="margin: 0; padding: 0;">
          ${vendorSheetsHtml}
        </body>
      </html>
    `);
    printWindow.document.close();
    toast('PO PDF Order Sheets sent to print spooler', 'success');
  };

  return (
    <div className="space-y-6">
      
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Chain Purchase Console</h2>
          <p className="text-xs text-slate-400 font-medium mt-0.5">Meena's Workspace • Multi-property matrix, procurement consolidation</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExportCSV} className="text-xs font-bold gap-1.5 cursor-pointer">
          📥 Export CSV
        </Button>
      </div>

      {/* 1. Chain Wide Stock Grid Matrix */}
      <Card>
        <CardHeader className="bg-slate-50/50">
          <CardTitle>Chain-Wide Stock Matrix</CardTitle>
          <p className="text-xs text-slate-400 mt-1">Real-time total stock levels (Store + Kitchen) across the four corporate outlets.</p>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-slate-600 border-collapse">
              <thead>
                <tr className="bg-slate-50/60 font-semibold border-b border-slate-100 text-slate-500">
                  <th className="p-3 text-left">Ingredient</th>
                  <th className="p-3 text-center">Property A</th>
                  <th className="p-3 text-center">Property B</th>
                  <th className="p-3 text-center">Property C</th>
                  <th className="p-3 text-center">Property D</th>
                  <th className="p-3 text-center">Total Stock</th>
                  <th className="p-3 text-left">Preferred Vendor</th>
                  <th className="p-3 text-right">Lead Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ingredients.map(ing => {
                  const stock = chainStock?.[ing.id] || {};
                  
                  const propA = stock['Property A'] || 0;
                  const propB = stock['Property B'] || 0;
                  const propC = stock['Property C'] || 0;
                  const propD = stock['Property D'] || 0;
                  const total = propA + propB + propC + propD;

                  // Check if any property is breached
                  const isBreached = (pId: string, val: number) => {
                    const par = ing.par_levels[pId] || 0;
                    return val <= par;
                  };

                  return (
                    <tr key={ing.id} className="hover:bg-slate-50/30">
                      <td className="p-3 font-bold text-slate-800">{ing.name}</td>
                      <td className={`p-3 text-center font-mono font-semibold ${isBreached('A', propA) ? 'text-red-500 font-bold bg-red-50/30' : 'text-slate-600'}`}>
                        {propA} {ing.base_unit}
                      </td>
                      <td className={`p-3 text-center font-mono font-semibold ${isBreached('B', propB) ? 'text-red-500 font-bold bg-red-50/30' : 'text-slate-600'}`}>
                        {propB} {ing.base_unit}
                      </td>
                      <td className={`p-3 text-center font-mono font-semibold ${isBreached('C', propC) ? 'text-red-500 font-bold bg-red-50/30' : 'text-slate-600'}`}>
                        {propC} {ing.base_unit}
                      </td>
                      <td className={`p-3 text-center font-mono font-semibold ${isBreached('D', propD) ? 'text-red-500 font-bold bg-red-50/30' : 'text-slate-600'}`}>
                        {propD} {ing.base_unit}
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-slate-800">
                        {total} {ing.base_unit}
                      </td>
                      <td className="p-3 font-medium text-slate-500">{ing.vendor}</td>
                      <td className="p-3 text-right font-semibold text-slate-400 font-mono">{ing.lead_time} days</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 2. Purchase Request Consolidator Grid */}
      <Card>
        <CardHeader className="bg-slate-50/50">
          <div className="flex justify-between items-center w-full flex-wrap gap-3">
            <div>
              <CardTitle>PO Consolidator Dashboard</CardTitle>
              <p className="text-xs text-slate-400 mt-1">Select approved purchase requests from outlets to compile a unified corporate purchase order sheet.</p>
            </div>
            
            <div className="flex items-center gap-3">
              <Select 
                value={selectedPropFilter}
                onChange={(e) => setSelectedPropFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Properties' },
                  { value: 'A', label: 'Property A' },
                  { value: 'B', label: 'Property B' },
                  { value: 'C', label: 'Property C' },
                  { value: 'D', label: 'Property D' }
                ]}
                className="w-40 py-1 px-2 text-xs"
              />

              <Button 
                variant="primary" 
                size="sm"
                onClick={handleConsolidate}
                disabled={selectedRequests.length === 0}
                className="text-xs font-bold cursor-pointer"
              >
                🛠️ Build Consolidated Order
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-slate-600 border-collapse">
              <thead>
                <tr className="bg-slate-50/60 font-semibold border-b border-slate-100 text-slate-500">
                  <th className="p-3 text-center" style={{ width: '40px' }}>
                    <input 
                      type="checkbox"
                      checked={approvedRequests.length > 0 && selectedRequests.length === approvedRequests.length}
                      onChange={handleSelectAll}
                      className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 h-4 w-4"
                    />
                  </th>
                  <th className="p-3 text-left">Request ID</th>
                  <th className="p-3 text-left">Outlet Property</th>
                  <th className="p-3 text-left">Ingredient</th>
                  <th className="p-3 text-right">Quantity Approved</th>
                  <th className="p-3 text-left">Preferred Vendor</th>
                  <th className="p-3 text-right">Lead Time</th>
                  <th className="p-3 text-right">Est Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {approvedRequests.map(pr => {
                  const ing = ingredients.find(i => i.id === pr.ingredient);
                  const isChecked = selectedRequests.includes(pr.id);
                  const estCost = pr.quantity * (ing?.price || 0);

                  return (
                    <tr key={pr.id} className={`hover:bg-slate-50/30 font-medium ${isChecked ? 'bg-brand-50/10' : ''}`}>
                      <td className="p-3 text-center">
                        <input 
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleSelectRequest(pr.id)}
                          className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 h-4 w-4"
                        />
                      </td>
                      <td className="p-3 font-bold text-slate-800">{pr.id}</td>
                      <td className="p-3">{pr.property}</td>
                      <td className="p-3 font-bold text-slate-700">{ing?.name}</td>
                      <td className="p-3 text-right font-bold font-mono text-slate-800">{pr.quantity} {pr.unit}</td>
                      <td className="p-3 font-medium text-slate-500">{ing?.vendor}</td>
                      <td className="p-3 text-right font-mono text-slate-400">{ing?.lead_time} days</td>
                      <td className="p-3 text-right font-mono font-bold text-slate-700">₹{estCost.toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            
            {approvedRequests.length === 0 && (
              <p className="text-center text-sm text-slate-400 font-medium py-16 italic">
                No approved purchase requests available for consolidation. Go to Arjun's (F&B Manager) Dashboard to approve chef requests.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. Consolidated PO Preview & PDF Exporter */}
      {recentPoNumber && consolidatedPOs.length > 0 && (
        <Card className="border-emerald-200 bg-emerald-50/10 animate-slide-up">
          <CardHeader className="bg-emerald-50/20 border-b border-emerald-100 flex flex-row items-center justify-between">
            <div>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider block w-max mb-1">
                ORDER SENT TO VENDORS
              </span>
              <CardTitle className="text-sm">Consolidated Purchase Order Invoice: {recentPoNumber}</CardTitle>
            </div>
            <Button size="sm" variant="secondary" onClick={handleExportPDF} className="text-xs font-bold gap-1.5 cursor-pointer">
              🖨️ Export PO PDF Sheet
            </Button>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="space-y-4">
              {Object.keys(groupedPOs).map(vName => {
                const pos = groupedPOs[vName];
                const subTotal = pos.reduce((acc, po) => acc + po.totalPrice, 0);

                return (
                  <div key={vName} className="bg-white border rounded-xl p-4 space-y-3 shadow-sm text-xs">
                    <div className="flex justify-between items-center font-bold text-slate-800">
                      <span>Vendor: {vName}</span>
                      <span className="text-emerald-600 text-sm font-extrabold">Subtotal: ₹{subTotal.toLocaleString()}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">Shipping to respective properties. Expected delivery lead time: {pos[0].expected_delivery ? 'Calculated' : 'Immediate'}</p>
                    
                    <div className="divide-y divide-slate-100 pt-1 text-[11px]">
                      {pos.map(po => {
                        const ing = ingredients.find(i => i.id === po.ingredient);
                        return (
                          <div key={po.purchaseRequestId} className="py-2 flex justify-between text-slate-500 font-semibold">
                            <span>{po.property} — {ing?.name}</span>
                            <span className="font-mono text-slate-700 font-bold">{po.quantity} {po.unit} (₹{po.totalPrice.toLocaleString()})</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

    </div>
  );
};

export default Purchase;
