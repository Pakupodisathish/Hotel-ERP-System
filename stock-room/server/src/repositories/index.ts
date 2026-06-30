import BaseRepository from './BaseRepository';
import { 
  Property, 
  User, 
  Ingredient, 
  Recipe, 
  Transaction, 
  PurchaseRequest, 
  PurchaseOrder, 
  Alert, 
  Settings 
} from '../types';

export const propertiesRepo = new BaseRepository<Property>('properties');
export const usersRepo = new BaseRepository<User>('users');
export const ingredientsRepo = new BaseRepository<Ingredient>('ingredients');
export const recipesRepo = new BaseRepository<Recipe>('recipes');
export const transactionsRepo = new BaseRepository<Transaction>('transactions');
export const purchaseRequestsRepo = new BaseRepository<PurchaseRequest>('purchase_requests');
export const purchaseOrdersRepo = new BaseRepository<PurchaseOrder>('purchase_orders');
export const alertsRepo = new BaseRepository<Alert>('alerts');
export const settingsRepo = new BaseRepository<Settings>('settings');
