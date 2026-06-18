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

// ─── Org-level POL pool ───────────────────────────────────────────────────────
// The government issues a quarterly allocation to the organisation as a whole.
// This single shared pool is stored at orgPOL/default in Firestore.
// All vehicles dispense from this pool; individual vehicle history is kept
// in vehiclePOL/{vehicleId}/polHistory subcollections.

export interface OrgFuelAllocation {
  balance: number;       // litres remaining across all vehicles
  allocation: number;    // total litres received this quarter
  quarter: string;       // e.g. "Q2 2025"
  updatedAt: Timestamp | null;
}

export interface OrgPOL {
  fuels: {
    [fuelName: string]: OrgFuelAllocation;
  };
}

// ─── Vehicle POL (kept for per-vehicle history only) ──────────────────────────
// vehiclePOL/{vehicleId} still exists but only as a parent for the
// polHistory subcollection. The fuel balance lives on OrgPOL now.

export interface VehiclePOL {
  vehicleId: string;
  fuels: {                // legacy — kept so old code doesn't break at compile time
    [fuelName: string]: { balance: number; allocation: number };
  };
}

// ─── POL Transaction ──────────────────────────────────────────────────────────
// Written to vehiclePOL/{vehicleId}/polHistory for per-vehicle history,
// AND to orgPOL/default/polHistory for the org-wide audit trail.

export interface POLTransaction {
  id: string;
  type: 'add' | 'dispense';
  fuel: string;
  liters: number;
  note: string;
  slipNumber: string;      // gas slip number   e.g. "GS-0042"
  daNumber: string;        // delivery advice   e.g. "DA-2024-001"
  documentUrls: string[];  // uploaded gas slip / DA photo URLs
  date: string;            // YYYY-MM-DD
  balance: number;         // org pool balance AFTER this transaction
  vehicleId: string;       // which vehicle dispensed (empty string for top-ups)
  vehicleName: string;     // display name of vehicle
  adminName: string;
  createdAt: Timestamp | null;
}

// ─── Vehicle Usage Log ────────────────────────────────────────────────────────

export interface VehicleUsage {
  id: string;
  vehicleId: string;
  vehicleName: string;
  driver: string;
  date: string;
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