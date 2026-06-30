import React, { useState } from 'react';
import { ToastProvider } from './components/ui/Toast';
import { Button } from './components/ui/Button';
import { AppProvider, useAppContext } from './hooks/AppContext';
import Login from './pages/Login';
import StoreKeeper from './pages/StoreKeeper';
import Chef from './pages/Chef';
import Manager from './pages/Manager';
import Purchase from './pages/Purchase';

const MainApp = () => {
  const {
    role,
    property,
    isOnline,
    recipes,
    login,
    logout,
    setProperty,
    setOnline,
    posOrderCheckout,
    offlineQueueCount
  } = useAppContext();

  // POS Checkout Simulation inside header
  const [posDishId, setPosDishId] = useState('');
  const [posQty, setPosQty] = useState('5');
  const [isPosOpen, setIsPosOpen] = useState(false);

  const handlePosCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!posDishId || !posQty) return;

    if (!isOnline) {
      alert('Mock POS sales events are disabled while offline.');
      return;
    }

    const success = await posOrderCheckout(posDishId, Number(posQty));
    if (success) {
      setPosDishId('');
      setPosQty('5');
      setIsPosOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      
      {/* 1. Global Simulation Control Bar Header */}
      <header className="sticky top-0 z-40 bg-slate-900 text-white shadow-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          
          {/* Logo & Brand */}
          <div className="flex items-center gap-2">
            <span className="text-2xl">📦</span>
            <div>
              <h1 className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-blue-400 to-sky-300 bg-clip-text text-transparent">
                StockRoom
              </h1>
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Hotel ERP Simulator</p>
            </div>
          </div>

          {/* Quick Simulation controls */}
          <div className="flex flex-wrap items-center gap-3.5 text-xs font-semibold">
            
            {/* Active Property */}
            <div className="flex items-center gap-1.5 bg-slate-800/80 px-2.5 py-1.5 border border-slate-700 rounded-lg">
              <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wide">Property:</span>
              <select 
                value={property} 
                onChange={(e) => setProperty(e.target.value)}
                disabled={role === 'Purchase Manager'} // Purchase Manager aggregates all properties
                className="bg-transparent border-none focus:outline-none font-bold text-blue-400 cursor-pointer disabled:opacity-50"
              >
                <option value="A" className="bg-slate-800 text-white">Property A</option>
                <option value="B" className="bg-slate-800 text-white">Property B</option>
                <option value="C" className="bg-slate-800 text-white">Property C</option>
                <option value="D" className="bg-slate-800 text-white">Property D</option>
              </select>
            </div>

            {/* Offline Simulation toggle */}
            <button 
              onClick={() => setOnline(!isOnline)}
              className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                isOnline 
                  ? 'bg-slate-800 border-slate-700 hover:bg-slate-750 text-emerald-400' 
                  : 'bg-amber-600 border-amber-500 hover:bg-amber-700 text-white'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-white'} inline-block`}></span>
              {isOnline ? 'Online' : 'Offline'}
              {offlineQueueCount > 0 && <span className="px-1.5 py-0.5 bg-amber-800 text-[9px] rounded-full">{offlineQueueCount}</span>}
            </button>

            {/* POS Checkout Simulation Trigger */}
            {isOnline && (
              <button 
                onClick={() => setIsPosOpen(!isPosOpen)}
                className="bg-brand-600 hover:bg-brand-700 border border-brand-500 text-white px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
              >
                🛒 Mock POS Event
              </button>
            )}
          </div>

          {/* User simulation context login */}
          <div className="flex items-center gap-2">
            {role ? (
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">{role}</span>
                  <span className="text-xs font-bold text-slate-200">
                    {role === 'Store Keeper' ? 'Kavitha' : 
                     role === 'Head Chef' ? 'Ramesh' : 
                     role === 'F&B Manager' ? 'Arjun' : 'Meena'}
                  </span>
                </div>
                <button 
                  onClick={logout}
                  className="bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2 py-1.5 rounded-lg text-xs font-bold text-red-400 cursor-pointer"
                >
                  Logout
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-400 font-bold uppercase tracking-wide">Not Logged In</span>
            )}
          </div>

        </div>
      </header>

      {/* POS Simulation Drawer Form */}
      {isPosOpen && isOnline && (
        <div className="bg-slate-800 text-white border-b border-slate-700 p-4 shadow-inner animate-slide-up">
          <form onSubmit={handlePosCheckoutSubmit} className="max-w-4xl mx-auto flex flex-wrap items-end gap-4 text-xs font-bold">
            <div className="flex-1 min-w-[200px] flex flex-col gap-1.5">
              <label className="text-slate-400 uppercase tracking-wide font-bold">Select POS Checkout Dish</label>
              <select 
                value={posDishId} 
                onChange={(e) => setPosDishId(e.target.value)}
                required
                className="bg-slate-900 border border-slate-750 rounded-lg px-3 py-2 text-white focus:outline-none"
              >
                <option value="">-- Choose Menu Item --</option>
                {recipes.map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            
            <div className="w-28 flex flex-col gap-1.5">
              <label className="text-slate-400 uppercase tracking-wide font-bold">Portions Sold</label>
              <input 
                type="number" 
                value={posQty} 
                onChange={(e) => setPosQty(e.target.value)}
                min="1" 
                max="100"
                required
                className="bg-slate-900 border border-slate-750 rounded-lg px-3 py-2 text-white text-center focus:outline-none"
              />
            </div>

            <div className="flex gap-2">
              <Button type="submit" variant="secondary" className="px-4 py-2 font-bold cursor-pointer">
                Simulate Checkout (Deduct Stock)
              </Button>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setIsPosOpen(false)}
                className="px-3 py-2 border-slate-700 text-slate-300 bg-transparent hover:bg-slate-700 cursor-pointer"
              >
                Cancel
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* 2. Main content area containing roles routing */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!role ? (
          <Login />
        ) : (
          <div className="space-y-6">
            
            {/* Render Context View */}
            <div className="animate-fade-in">
              {role === 'Store Keeper' && <StoreKeeper />}
              {role === 'Head Chef' && <Chef />}
              {role === 'F&B Manager' && <Manager />}
              {role === 'Purchase Manager' && <Purchase />}
            </div>

          </div>
        )}
      </main>

    </div>
  );
};

export const App = () => {
  return (
    <ToastProvider>
      <AppProvider>
        <MainApp />
      </AppProvider>
    </ToastProvider>
  );
};

export default App;
