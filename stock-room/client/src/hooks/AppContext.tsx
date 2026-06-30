import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useToast } from '../components/ui/Toast';
import { 
  Property, 
  User, 
  Ingredient, 
  Recipe, 
  Transaction, 
  PurchaseRequest, 
  PurchaseOrder, 
  Settings, 
  Alert,
  IngredientStockStatus
} from '../types';

interface AppContextType {
  // Simulator State
  role: 'Store Keeper' | 'Head Chef' | 'F&B Manager' | 'Purchase Manager' | null;
  property: string; // "A", "B", "C", "D"
  isOnline: boolean;
  
  // Database State
  properties: Property[];
  users: User[];
  ingredients: Ingredient[];
  recipes: Recipe[];
  transactions: Transaction[];
  purchaseRequests: PurchaseRequest[];
  purchaseOrders: PurchaseOrdersType[];
  settings: Settings | null;
  alerts: Alert[];
  
  // Computed Stock State
  stocks: IngredientStockStatus[];
  chainStock: Record<string, Record<string, number>> | null;
  
  // Offline State
  offlineQueueCount: number;
  
  // Actions
  login: (role: 'Store Keeper' | 'Head Chef' | 'F&B Manager' | 'Purchase Manager', id?: string, password?: string) => Promise<boolean>;
  logout: () => void;
  setProperty: (prop: string) => void;
  setOnline: (online: boolean) => void;
  refetch: () => Promise<void>;
  
  // Transaction Posting
  postTransactions: (txs: Omit<Transaction, 'id' | 'timestamp'>[]) => Promise<boolean>;
  raisePurchaseRequest: (qty: number, ingredientId: string, remarks?: string) => Promise<boolean>;
  updateRequestStatus: (id: string, status: string, remarks?: string) => Promise<boolean>;
  consolidateRequests: (ids: string[]) => Promise<string | null>;
  posOrderCheckout: (dishId: string, qty: number) => Promise<boolean>;
}

type PurchaseOrdersType = PurchaseOrder;

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider = ({ children }: { children: React.ReactNode }) => {
  const { toast } = useToast();
  
  // 1. Simulator state hooks
  const [role, setRole] = useState<'Store Keeper' | 'Head Chef' | 'F&B Manager' | 'Purchase Manager' | null>(() => {
    return (localStorage.getItem('sim_role') as any) || null;
  });
  
  const [property, setPropertyState] = useState<string>(() => {
    return localStorage.getItem('sim_property') || 'A';
  });

  const [isOnline, setIsOnline] = useState<boolean>(() => {
    const offlineFlag = localStorage.getItem('sim_offline');
    return offlineFlag !== 'true';
  });

  const [offlineQueue, setOfflineQueue] = useState<any[]>(() => {
    const queue = localStorage.getItem('offline_tx_queue');
    return queue ? JSON.parse(queue) : [];
  });

  // 2. Database state hooks
  const [properties, setProperties] = useState<Property[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [purchaseRequests, setPurchaseRequests] = useState<PurchaseRequest[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  
  // Computed stock
  const [stocks, setStocks] = useState<IngredientStockStatus[]>([]);
  const [chainStock, setChainStock] = useState<Record<string, Record<string, number>> | null>(null);

  // 3. Actions
  const login = async (newRole: any, id?: string, password?: string): Promise<boolean> => {
    if (!id || !password) {
      setRole(newRole);
      localStorage.setItem('sim_role', newRole);
      toast(`Logged in as ${newRole}`, 'success');
      return true;
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole, id, password })
      });

      if (res.ok) {
        const body = await res.json();
        setRole(newRole);
        localStorage.setItem('sim_role', newRole);
        toast(`Logged in as ${body.user.name}!`, 'success');
        return true;
      } else {
        const body = await res.json();
        toast(body.error || 'Login failed', 'error');
        return false;
      }
    } catch (err) {
      toast('Server connection failed', 'error');
      return false;
    }
  };

  const logout = () => {
    setRole(null);
    localStorage.removeItem('sim_role');
    toast('Logged out successfully', 'info');
  };

  const setProperty = (prop: string) => {
    setPropertyState(prop);
    localStorage.setItem('sim_property', prop);
    toast(`Switched context to Property ${prop}`, 'info');
  };

  const setOnline = (online: boolean) => {
    setIsOnline(online);
    if (!online) {
      localStorage.setItem('sim_offline', 'true');
      toast('Switched to OFFLINE mode. Transactions will be queued.', 'warning');
    } else {
      localStorage.removeItem('sim_offline');
      toast('Switched to ONLINE mode. Synchronizing...', 'success');
    }
  };

  // 4. API Fetch implementation
  const refetch = useCallback(async () => {
    if (!isOnline) return;

    try {
      // Fetch DB data
      const dataRes = await fetch('/api/data');
      if (dataRes.ok) {
        const data = await dataRes.json();
        setProperties(data.properties);
        setUsers(data.users);
        setIngredients(data.ingredients);
        setRecipes(data.recipes);
        setTransactions(data.transactions);
        setPurchaseRequests(data.purchaseRequests);
        setPurchaseOrders(data.purchaseOrders);
        setSettings(data.settings);
        setAlerts(data.alerts);
      }

      // Fetch computed stock for active property
      const stockRes = await fetch(`/api/stock/${property}`);
      if (stockRes.ok) {
        const stockData = await stockRes.json();
        setStocks(stockData);
      }

      // Fetch chain stock matrix
      const chainRes = await fetch('/api/stock/chain');
      if (chainRes.ok) {
        const chainData = await chainRes.json();
        setChainStock(chainData);
      }
    } catch (err) {
      console.error('API Poll failed:', err);
    }
  }, [property, isOnline]);

  // Sync offline queue to server
  const syncOfflineQueue = useCallback(async () => {
    if (offlineQueue.length === 0 || !isOnline) return;

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(offlineQueue)
      });

      if (res.ok) {
        toast(`Synced ${offlineQueue.length} offline transactions successfully!`, 'success');
        setOfflineQueue([]);
        localStorage.removeItem('offline_tx_queue');
        refetch();
      } else {
        throw new Error('Sync failed');
      }
    } catch (err) {
      console.error('Offline queue sync failed:', err);
    }
  }, [offlineQueue, isOnline, refetch, toast]);

  // Synchronize when online status changes
  useEffect(() => {
    if (isOnline) {
      syncOfflineQueue();
    }
  }, [isOnline, syncOfflineQueue]);

  // Polling loop
  useEffect(() => {
    refetch();
    const interval = setInterval(refetch, 5000);
    return () => clearInterval(interval);
  }, [refetch]);

  // 5. Transaction Actions
  const postTransactions = async (txs: Omit<Transaction, 'id' | 'timestamp'>[]): Promise<boolean> => {
    const formattedTxs = txs.map(tx => ({
      ...tx,
      timestamp: new Date().toISOString(),
      user: role === 'Store Keeper' ? 'Kavitha' : 'Ramesh'
    }));

    if (!isOnline) {
      // Queue offline
      const updatedQueue = [...offlineQueue, ...formattedTxs];
      setOfflineQueue(updatedQueue);
      localStorage.setItem('offline_tx_queue', JSON.stringify(updatedQueue));
      toast('Transaction saved in offline cache queue.', 'warning');
      
      // Optimistic update of local stock representation
      setStocks(prev => {
        return prev.map(s => {
          const matchTx = formattedTxs.find(tx => tx.ingredient === s.id);
          if (matchTx) {
            const qty = Number(matchTx.converted_quantity);
            let storeStock = s.storeStock;
            let kitchenStock = s.kitchenStock;
            
            if (matchTx.type === 'Receive') storeStock += qty;
            else if (matchTx.type === 'Issue') {
              storeStock -= qty;
              kitchenStock += qty;
            } else if (matchTx.type === 'Consume') kitchenStock -= qty;
            else if (matchTx.type === 'Waste') {
              if (matchTx.location === 'store') storeStock -= qty;
              else kitchenStock -= qty;
            } else if (matchTx.type === 'Adjust') {
              if (matchTx.location === 'kitchen') kitchenStock += qty;
              else storeStock += qty;
            }

            return {
              ...s,
              storeStock,
              kitchenStock,
              totalStock: storeStock + kitchenStock
            };
          }
          return s;
        });
      });
      return true;
    }

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formattedTxs)
      });
      if (res.ok) {
        toast('Transactions processed successfully!', 'success');
        refetch();
        return true;
      }
      return false;
    } catch (err) {
      toast('API connection error. Transaction queued.', 'warning');
      const updatedQueue = [...offlineQueue, ...formattedTxs];
      setOfflineQueue(updatedQueue);
      localStorage.setItem('offline_tx_queue', JSON.stringify(updatedQueue));
      return true;
    }
  };

  const raisePurchaseRequest = async (qty: number, ingredientId: string, remarks = ''): Promise<boolean> => {
    try {
      const activeIng = ingredients.find(i => i.id === ingredientId);
      const res = await fetch('/api/purchase-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          property: `Property ${property}`,
          ingredient: ingredientId,
          quantity: qty,
          unit: activeIng?.purchase_unit || 'Case',
          user: 'Ramesh (Head Chef)',
          remarks
        })
      });
      if (res.ok) {
        toast('Purchase request submitted to F&B Manager.', 'success');
        refetch();
        return true;
      }
      return false;
    } catch (err) {
      toast('Error submitting request', 'error');
      return false;
    }
  };

  const updateRequestStatus = async (id: string, status: string, remarks = ''): Promise<boolean> => {
    try {
      const res = await fetch('/api/purchase-requests/update-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status, remarks })
      });
      if (res.ok) {
        toast(`Request ${id} marked as ${status}.`, 'success');
        refetch();
        return true;
      }
      return false;
    } catch (err) {
      toast('Error updating request status', 'error');
      return false;
    }
  };

  const consolidateRequests = async (ids: string[]): Promise<string | null> => {
    try {
      const res = await fetch('/api/purchase-requests/consolidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestIds: ids })
      });
      if (res.ok) {
        const body = await res.json();
        toast(`Consolidated into Purchase Order ${body.poNumber}!`, 'success');
        refetch();
        return body.poNumber;
      }
      return null;
    } catch (err) {
      toast('Consolidation failed', 'error');
      return null;
    }
  };

  const posOrderCheckout = async (dishId: string, qty: number): Promise<boolean> => {
    try {
      const res = await fetch('/api/pos/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          property: `Property ${property}`,
          dishId,
          quantity: qty
        })
      });
      if (res.ok) {
        toast(`Mock POS Order Processed! Deducted recipe ingredients.`, 'success');
        refetch();
        return true;
      }
      return false;
    } catch (err) {
      toast('POS mock sale failed', 'error');
      return false;
    }
  };

  return (
    <AppContext.Provider value={{
      role,
      property,
      isOnline,
      properties,
      users,
      ingredients,
      recipes,
      transactions,
      purchaseRequests,
      purchaseOrders,
      settings,
      alerts,
      stocks,
      chainStock,
      offlineQueueCount: offlineQueue.length,
      login,
      logout,
      setProperty,
      setOnline,
      refetch,
      postTransactions,
      raisePurchaseRequest,
      updateRequestStatus,
      consolidateRequests,
      posOrderCheckout
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within AppProvider');
  return context;
};
export default AppContext;
