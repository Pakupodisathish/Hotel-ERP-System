export interface Property {
  id: string;
  name: string;
}

export interface User {
  id: string;
  name: string;
  role: 'Store Keeper' | 'Head Chef' | 'F&B Manager' | 'Purchase Manager';
  password?: string;
}

export interface Ingredient {
  id: string;
  name: string;
  category: string;
  base_unit: string;
  purchase_unit: string;
  conversion_factor: number;
  par_levels: Record<string, number>;
  vendor: string;
  lead_time: number;
  price: number;
}

export interface RecipeIngredient {
  ingredient_id: string;
  quantity: number;
}

export interface Recipe {
  id: string;
  name: string;
  category: string;
  ingredients: RecipeIngredient[];
}

export type TransactionType = 'Receive' | 'Issue' | 'Consume' | 'Waste' | 'Adjust' | 'Transfer';

export interface Transaction {
  id: string;
  timestamp: string;
  property: string;
  ingredient: string;
  type: TransactionType;
  quantity: number;
  unit: string;
  converted_quantity: number;
  reason: string;
  user: string;
  remarks?: string;
  location?: 'store' | 'kitchen';
}

export type PurchaseRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Ordered' | 'Delivered';

export interface PurchaseRequest {
  id: string;
  property: string;
  ingredient: string;
  quantity: number;
  unit: string;
  status: PurchaseRequestStatus;
  created_at: string;
  user: string;
  remarks: string;
  poId?: string;
}

export interface PurchaseOrder {
  id: string;
  purchaseRequestId: string | null;
  property: string;
  ingredient: string;
  vendor: string;
  quantity: number;
  unit: string;
  totalPrice: number;
  status: 'Ordered' | 'Delivered' | 'Partially Delivered';
  created_at: string;
  expected_delivery: string;
  po_number: string;
}

export interface Settings {
  companyName: string;
  currency: string;
  lowStockBufferPercent: number;
}

export interface Alert {
  id: string;
  property: string;
  ingredient: string;
  severity: 'Safe' | 'Warning' | 'Critical';
  message: string;
  timestamp: string;
}

export interface IngredientStockStatus {
  id: string;
  name: string;
  category: string;
  base_unit: string;
  purchase_unit: string;
  conversion_factor: number;
  par_level: number;
  vendor: string;
  lead_time: number;
  price: number;
  
  // Computed values
  storeStock: number;
  kitchenStock: number;
  totalStock: number;
  status: 'Safe' | 'Warning' | 'Critical';
  avgDailyUsage: number;
  daysRemaining: number;
}
