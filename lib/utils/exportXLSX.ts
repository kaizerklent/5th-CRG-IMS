import * as XLSX from 'xlsx';
import {
  InventoryItem, BorrowRequest, Vehicle, VehicleExpense,
  VendorReturn, AdminHistory, POLTransaction,
} from '@/lib/types/inventory';

function download(wb: XLSX.WorkBook, filename: string) {
  XLSX.writeFile(wb, filename);
}

function sheet(wb: XLSX.WorkBook, name: string, data: Record<string, any>[], cols: { wch: number }[]) {
  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = cols;
  XLSX.utils.book_append_sheet(wb, ws, name);
}

const today = () => new Date().toISOString().split('T')[0];

// ─── Inventory Items ──────────────────────────────────────────────────────────

export function exportInventory(items: InventoryItem[]) {
  const rows = items.map(i => ({
    'Item Name':         i.name,
    'Category':          i.category,
    'Asset Type':        i.isUnique ? 'Unique' : 'Bulk',
    'Quantity':          i.quantity,
    'Condition':         i.condition,
    'Status':            i.status,
    'Inventory No.':     i.inventoryNumber,
    'Serial No.':        i.serialNumber,
    'Office/Department': i.officeOwner,
    'Date Acquired':     i.dateAcquired,
    'Last Inventory':    i.inventoryDate,
    'Value (₱)':         i.value ?? '',
    'Borrowed By':       i.borrowedBy || '',
    'Notes':             i.notes,
    'Photo Count':       (i.imageUrls?.length ?? (i.imageUrl ? 1 : 0)),
  }));

  const wb = XLSX.utils.book_new();
  sheet(wb, 'Inventory', rows, [
    { wch: 30 }, { wch: 16 }, { wch: 10 }, { wch: 8 },
    { wch: 14 }, { wch: 18 }, { wch: 18 }, { wch: 18 },
    { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
    { wch: 20 }, { wch: 30 }, { wch: 12 },
  ]);
  download(wb, `5th-CRG-Inventory-${today()}.xlsx`);
}

// ─── Borrow Requests ──────────────────────────────────────────────────────────

export function exportBorrows(requests: BorrowRequest[]) {
  const rows = requests.flatMap(r =>
    r.items.map(i => ({
      'Ref ID':           r.id.slice(0, 8),
      'Borrower':         r.borrowerName,
      'Department':       r.borrowerDepartment,
      'Contact':          r.borrowerContact,
      'Item':             i.itemName,
      'Category':         i.category,
      'Inventory No.':    i.inventoryNumber,
      'Serial No.':       i.serialNumber,
      'Quantity':         i.quantity,
      'Borrow Date':      r.borrowDate,
      'Due Date':         r.returnDate || 'Not set',
      'Status':           r.status,
      'Return Condition': r.returnCondition || '',
      'Return Notes':     r.returnNotes || '',
      'Notes':            r.notes,
    }))
  );

  const wb = XLSX.utils.book_new();
  sheet(wb, 'Borrow Requests', rows, [
    { wch: 10 }, { wch: 24 }, { wch: 20 }, { wch: 16 },
    { wch: 30 }, { wch: 14 }, { wch: 16 }, { wch: 16 },
    { wch: 8  }, { wch: 14 }, { wch: 14 }, { wch: 10 },
    { wch: 14 }, { wch: 30 }, { wch: 24 },
  ]);
  download(wb, `5th-CRG-Borrow-Requests-${today()}.xlsx`);
}

// ─── Vehicles ─────────────────────────────────────────────────────────────────
// assignedDriver REMOVED

export function exportVehicles(vehicles: Vehicle[]) {
  const rows = vehicles.map(v => ({
    'Vehicle Name': v.name,
    'Plate Number': v.plateNumber,
    'Type':         v.type,
    'Year':         v.year,
    'Notes':        v.notes,
  }));

  const wb = XLSX.utils.book_new();
  sheet(wb, 'Vehicles', rows, [
    { wch: 24 }, { wch: 14 }, { wch: 14 }, { wch: 8 }, { wch: 30 },
  ]);
  download(wb, `5th-CRG-Vehicles-${today()}.xlsx`);
}

// ─── Vehicle Expenses ─────────────────────────────────────────────────────────

export function exportVehicleExpenses(expenses: VehicleExpense[]) {
  const rows = expenses.map(e => ({
    'Date':          e.date,
    'Vehicle':       e.vehicleName,
    'Expense Type':  e.expenseType,
    'Cost (₱)':      e.cost,
    'Vendor/Shop':   e.vendor || '',
    'Odometer':      e.odometer || '',
    'Notes':         e.notes,
    'Receipt Count': (e.receiptPhotoUrls?.length ?? (e.receiptPhotoUrl ? 1 : 0)),
  }));

  const wb = XLSX.utils.book_new();
  sheet(wb, 'Vehicle Expenses', rows, [
    { wch: 14 }, { wch: 24 }, { wch: 18 }, { wch: 14 },
    { wch: 24 }, { wch: 12 }, { wch: 30 }, { wch: 12 },
  ]);
  download(wb, `5th-CRG-Vehicle-Expenses-${today()}.xlsx`);
}

// ─── Vendor Returns ───────────────────────────────────────────────────────────

export function exportVendorReturns(returns: VendorReturn[]) {
  const rows = returns.map(r => ({
    'Item Name':      r.itemName,
    'Inventory No.':  r.inventoryNumber,
    'Serial No.':     r.serialNumber,
    'Category':       r.category,
    'Item Value (₱)': r.itemValue ?? '',
    'Vendor Name':    r.vendorName,
    'Vendor Contact': r.vendorContact,
    'Vendor Address': r.vendorAddress,
    'Return Date':    r.returnDate,
    'Reason':         r.reason,
    'Notes':          r.notes,
    'Proof Photos':   r.proofPhotoUrls.length,
    'Processed By':   r.adminName,
  }));

  const wb = XLSX.utils.book_new();
  sheet(wb, 'Turn Ins', rows, [
    { wch: 30 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
    { wch: 14 }, { wch: 28 }, { wch: 20 }, { wch: 35 },
    { wch: 14 }, { wch: 40 }, { wch: 30 }, { wch: 12 }, { wch: 20 },
  ]);
  download(wb, `5th-CRG-Turn-Ins-${today()}.xlsx`);
}

// ─── Admin History ────────────────────────────────────────────────────────────

export function exportHistory(logs: AdminHistory[]) {
  const rows = logs.map(l => ({
    'Action':       l.action,
    'Item Name':    l.itemName || '',
    'Details':      l.details || '',
    'Performed By': l.adminName || '',
    'Date & Time':  l.timestamp?.toDate
      ? l.timestamp.toDate().toISOString()
      : (l.timestamp?.toString() || ''),
  }));

  const wb = XLSX.utils.book_new();
  sheet(wb, 'Admin History', rows, [
    { wch: 12 }, { wch: 30 }, { wch: 50 }, { wch: 24 }, { wch: 22 },
  ]);
  download(wb, `5th-CRG-Admin-History-${today()}.xlsx`);
}

// ─── POL Transactions (fuel allocation / dispense history) ────────────────────
// Works for both a single vehicle's history (pass that vehicle's transactions)
// or the full org-wide history (pass orgPOL/default/polHistory transactions).
// 'Vehicle' reads "Organisation" for top-ups, since those aren't tied to a
// specific vehicle.

export function exportPOLTransactions(transactions: POLTransaction[], scopeLabel?: string) {
  const rows = transactions.map(t => ({
    'Date':               t.date,
    'Type':                t.type === 'add' ? 'Top Up' : 'Dispense',
    'Fuel':                t.fuel,
    'Litres':              t.liters,
    'Vehicle':             t.vehicleName || 'Organisation',
    'Balance After (L)':   t.balance,
    'DA Number':           t.daNumber || '',
    'Slip Number':         t.slipNumber || '',
    'Note':                t.note || '',
    'Documents':           t.documentUrls?.length ?? 0,
    'Recorded By':         t.adminName,
    'Date & Time':         t.createdAt?.toDate
      ? t.createdAt.toDate().toISOString()
      : (t.createdAt?.toString() || ''),
  }));

  const wb = XLSX.utils.book_new();
  sheet(wb, 'POL Transactions', rows, [
    { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 10 },
    { wch: 22 }, { wch: 16 }, { wch: 18 }, { wch: 16 },
    { wch: 35 }, { wch: 12 }, { wch: 20 }, { wch: 24 },
  ]);
  const suffix = scopeLabel ? `-${scopeLabel.replace(/\s+/g, '-')}` : '';
  download(wb, `5th-CRG-POL-Transactions${suffix}-${today()}.xlsx`);
}