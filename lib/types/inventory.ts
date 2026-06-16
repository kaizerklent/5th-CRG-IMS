import { Timestamp } from 'firebase/firestore';

// ─── Inventory ────────────────────────────────────────────────────────────────

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  subCategory: string;
  isUnique: boolean;
  isConsumable: boolean;
  quantity: number;
  condition: string;
  status: 'Available' | 'Unavailable' | 'Returned to Vendor' | 'Out of Stock';
  inventoryNumber: string;
  serialNumber: string;
  officeOwner: string;
  dateAcquired: string;
  inventoryDate: string;
  imageUrl: string | null;
  imageUrls?: string[];
  value: number | null;
  notes: string;
  borrowedBy: string | null;
  borrowRequestId: string | null;
  createdAt: Timestamp | null;
}

// ─── Borrow ───────────────────────────────────────────────────────────────────

export interface BorrowedItem {
  itemId: string;
  itemName: string;
  category: string;
  subCategory: string;
  inventoryNumber: string;
  serialNumber: string;
  quantity: number;
  isConsumable: boolean;
}

export interface BorrowRequest {
  id: string;
  borrowerName: string;
  borrowerDepartment: string;
  borrowerContact: string;
  items: BorrowedItem[];
  borrowDate: string;
  returnDate: string | null;
  notes: string;
  status: 'Approved' | 'Returned';
  createdAt: Timestamp | null;
  returnedAt: Timestamp | null;
  returnCondition: 'Good' | 'Fair' | 'Damaged' | null;
  returnNotes: string | null;
  returnedBy: string | null;
  damagePhotoUrl: string | null;
  damagePhotoUrls?: string[];
  verifiedSerialNumbers?: string[];
  verificationChecklist?: boolean;
  verificationPhotoUrls?: string[];
}

// ─── Admin History ────────────────────────────────────────────────────────────

export interface AdminHistory {
  id: string;
  action: 'add' | 'update' | 'delete' | 'vendorReturn' | 'consume' | 'polTransaction';
  itemId: string;
  itemName: string;
  adminName: string;
  details: string;
  timestamp: Timestamp | null;
}

// ─── Vehicles ─────────────────────────────────────────────────────────────────

export interface Vehicle {
  id: string;
  name: string;
  plateNumber: string;
  type: string;
  year: string;
  // assignedDriver REMOVED — use VehicleUsage for per-trip driver tracking
  notes: string;
  createdAt: Timestamp | null;
}

export interface VehicleExpense {
  id: string;
  vehicleId: string;
  vehicleName: string;
  date: string;
  expenseType: string;
  cost: number;
  odometer: string;
  vendor: string;
  notes: string;
  receiptPhotoUrl: string | null;
  receiptPhotoUrls?: string[];
  createdAt: Timestamp | null;
}

// ─── Vehicle POL ──────────────────────────────────────────────────────────────

export interface FuelAllocation {
  balance: number;    // current litres remaining
  allocation: number; // ceiling / total allocated
}

export interface VehiclePOL {
  vehicleId: string;
  fuels: {
    [fuelName: string]: FuelAllocation;
  };
}

export interface POLTransaction {
  id: string;
  type: 'add' | 'dispense';
  fuel: string;
  liters: number;
  note: string;
  slipNo?: string;     // gas slip or DA number
  docs?: string[];     // document URLs
  date: string;        // YYYY-MM-DD
  balance: number;     // balance AFTER this transaction
  adminName: string;
  createdAt: Timestamp | null;
}

// ─── Vehicle Usage Log ────────────────────────────────────────────────────────

export interface VehicleUsage {
  id: string;
  vehicleId: string;
  vehicleName: string;
  driver: string;
  date: string;        // YYYY-MM-DD
  destination: string;
  purpose: string;
  mileage: number | null;
  adminName: string;
  createdAt: Timestamp | null;
}

// ─── Custom Categories ────────────────────────────────────────────────────────

export interface CustomCategory {
  id: string;
  name: string;
  subCategories: string[];
  createdAt: Timestamp | null;
}

// ─── Vendor Returns ───────────────────────────────────────────────────────────

export interface VendorReturn {
  id: string;
  itemId: string;
  itemName: string;
  inventoryNumber: string;
  serialNumber: string;
  category: string;
  subCategory: string;
  itemValue: number | null;
  vendorName: string;
  vendorContact: string;
  vendorAddress: string;
  returnDate: string;
  reason: string;
  notes: string;
  proofPhotoUrls: string[];
  adminName: string;
  createdAt: Timestamp | null;
}

// ─── Tab IDs ──────────────────────────────────────────────────────────────────

export type TabId =
  | 'dashboard'
  | 'borrow'
  | 'borrowed'
  | 'returned'
  | 'inventory'
  | 'history'
  | 'vehicle'
  | 'vendor-return'
  | 'profile';