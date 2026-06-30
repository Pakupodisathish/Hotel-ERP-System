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
  conversion_factor: number; // e.g. 1 Case = 20000g, 1 Crate = 15000g, 1 Flat = 30 pcs
  par_levels: Record<string, number>; // property_id -> base_unit quantity
  vendor: string;
  lead_time: number; // in days
  price: number; // per purchase unit
}

export interface RecipeIngredient {
  ingredient_id: string;
  quantity: number; // in base units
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
  property: string; // property name
  ingredient: string; // ingredient ID
  type: TransactionType;
  quantity: number; // in input unit
  unit: string; // input unit (e.g. Case, Kg, Gram, ml, Litre, Piece)
  converted_quantity: number; // in base_unit (can be negative for deducts/transfers out)
  reason: string;
  user: string;
  remarks?: string;
  location?: 'store' | 'kitchen'; // store vs kitchen context
}

export type PurchaseRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Ordered' | 'Delivered';

export interface PurchaseRequest {
  id: string;
  property: string; // property name
  ingredient: string; // ingredient ID
  quantity: number; // requested quantity in purchase units
  unit: string; // purchase unit
  status: PurchaseRequestStatus;
  created_at: string;
  user: string;
  remarks: string;
  poId?: string; // linked PO number if ordered
}

export interface PurchaseOrder {
  id: string; // PO number (e.g. PO-2026-0001)
  purchaseRequestId: string | null;
  property: string; // property name
  ingredient: string; // ingredient ID
  vendor: string;
  quantity: number; // quantity ordered in purchase units
  unit: string;
  totalPrice: number; // quantity * price per purchase unit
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

// Computed API DTOs
export interface IngredientStockStatus {
  id: string;
  name: string;
  category: string;
  base_unit: string;
  purchase_unit: string;
  conversion_factor: number;
  par_level: number; // specific to property
  vendor: string;
  lead_time: number;
  price: number;
  
  // Computed values
  storeStock: number;   // base_unit
  kitchenStock: number; // base_unit
  totalStock: number;   // base_unit
  status: 'Safe' | 'Warning' | 'Critical';
  avgDailyUsage: number; // base_unit per day
  daysRemaining: number; // days till 0
}
