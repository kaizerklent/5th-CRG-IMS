'use client';
// components/admin/shared/PropertySticker.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Shared 5CRG property sticker — blue card shown in item detail views and the
// borrow picker. Replaces near-identical inline implementations in:
//   • BorrowTab.tsx
//   • InventoryTab.tsx
//   • DashboardTab.tsx  (read-only version used in the borrower drawer)
//
// Props:
//   officeOwner      — office / department name
//   inventoryNumber  — inventory number (shown in monospace)
//   dateAcquired     — YYYY-MM-DD string
//   inventoryDate    — YYYY-MM-DD string
//   showLogo         — whether to render the 5CRG logo image (default: true)
//                      set false in contexts where /logo/ may not resolve
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  officeOwner:     string;
  inventoryNumber: string;
  dateAcquired:    string;
  inventoryDate:   string;
  showLogo?:       boolean;
}

function formatDate(val: string): string {
  if (!val) return '—';
  const d = new Date(val + 'T00:00:00');
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function PropertySticker({
  officeOwner,
  inventoryNumber,
  dateAcquired,
  inventoryDate,
  showLogo = true,
}: Props) {
  const rows = [
    { label: 'Office:',          value: officeOwner,                        mono: false },
    { label: 'Inventory Nr.:',   value: inventoryNumber,                    mono: true  },
    { label: 'Date Acquired:',   value: formatDate(dateAcquired),           mono: false },
    { label: 'Inventory Date:',  value: formatDate(inventoryDate),          mono: false },
  ];

  return (
    <div style={{
      width: '100%',
      maxWidth: 320,
      background: '#1e56b0',
      borderRadius: 10,
      padding: '14px 16px 12px',
      fontFamily: 'Arial, sans-serif',
      position: 'relative',
      overflow: 'hidden',
      border: '2px solid #174496',
      margin: '0 auto',
    }}>
      {/* Diagonal stripe texture */}
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.05,
        backgroundImage: 'repeating-linear-gradient(45deg, white 0px, white 1px, transparent 1px, transparent 10px)',
      }}/>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}>
        <div style={{
          width: 36, height: 36, borderRadius: '50%',
          background: 'rgba(255,255,255,0.18)',
          border: '1.5px solid rgba(255,255,255,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0, overflow: 'hidden',
        }}>
          {showLogo ? (
            <img
              src="/logo/639041159_928934899785899_6548860578269527636_n.png"
              alt="5CRG logo"
              style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: '50%' }}
            />
          ) : (
            /* Fallback SVG shield when logo isn't available */
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5">
              <circle cx="12" cy="12" r="9"/>
              <path d="M12 8v4l3 3" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M3.6 9h16.8M3.6 15h16.8" strokeLinecap="round" opacity="0.5"/>
            </svg>
          )}
        </div>

        <div style={{ textAlign: 'center', flex: 1 }}>
          <p style={{
            color: 'rgba(255,255,255,0.8)', fontSize: 8,
            letterSpacing: '1.4px', textTransform: 'uppercase', margin: '0 0 2px',
          }}>
            5th Civil Relations Group
          </p>
          <p style={{
            color: 'white', fontSize: 19, fontWeight: 900,
            letterSpacing: '3px', textTransform: 'uppercase', margin: 0, lineHeight: 1,
          }}>
            PROPERTY
          </p>
        </div>

        {/* Spacer to balance the logo */}
        <div style={{ width: 36 }}/>
      </div>

      {/* Divider */}
      <div style={{ height: 1, background: 'rgba(255,255,255,0.3)', marginBottom: 10 }}/>

      {/* Fields */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {rows.map(({ label, value, mono }) => (
          <div key={label} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{
              color: 'rgba(255,255,255,0.78)', fontSize: 9.5,
              textTransform: 'uppercase', letterSpacing: '0.7px',
              width: 108, flexShrink: 0,
            }}>
              {label}
            </span>
            <div style={{
              flex: 1, background: 'white',
              borderRadius: 3, padding: '3px 8px', minHeight: 22,
            }}>
              <span style={{
                color: value && value !== '—' ? '#1a3870' : '#aab4c8',
                fontSize: 11, fontWeight: 600,
                fontFamily: mono ? 'monospace' : 'Arial, sans-serif',
              }}>
                {value || '—'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div style={{ marginTop: 10, borderTop: '1px solid rgba(255,255,255,0.2)', paddingTop: 7 }}>
        <p style={{
          color: 'rgba(255,255,255,0.5)', fontSize: 7.5,
          textAlign: 'center', textTransform: 'uppercase',
          letterSpacing: '0.9px', margin: 0,
        }}>
          Tampering of this sticker is punishable by law
        </p>
      </div>
    </div>
  );
}

// ─── Print helper — call from any component that needs a print button ─────────

export function printPropertySticker(fields: {
  officeOwner:     string;
  inventoryNumber: string;
  dateAcquired:    string;
  inventoryDate:   string;
}) {
  const fmt = (val: string) => {
    if (!val) return '';
    const d = new Date(val + 'T00:00:00');
    if (isNaN(d.getTime())) return val;
    return d.toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const html = `<!DOCTYPE html><html><head><title>Property Sticker</title>
<style>
  @page { size: 9cm 6cm; margin: 0; } * { box-sizing: border-box; }
  body { margin: 0; padding: 6px; background: white; }
  .sticker { width: 100%; height: 100%; background: #1e56b0; border-radius: 7px; padding: 10px 12px; font-family: Arial, sans-serif; color: white; position: relative; overflow: hidden; }
  .header { display: flex; align-items: center; justify-content: center; margin-bottom: 8px; }
  .title-sub { font-size: 7px; letter-spacing: 1.2px; text-transform: uppercase; opacity: 0.8; margin: 0 0 2px; text-align: center; }
  .title-main { font-size: 16px; font-weight: 900; letter-spacing: 3px; text-transform: uppercase; margin: 0; text-align: center; }
  .divider { height: 0.5px; background: rgba(255,255,255,0.3); margin-bottom: 8px; }
  .row { display: flex; gap: 6px; align-items: center; margin-bottom: 5px; }
  .row-label { font-size: 8px; text-transform: uppercase; letter-spacing: 0.6px; opacity: 0.75; width: 88px; flex-shrink: 0; }
  .row-value { flex: 1; background: white; border-radius: 2px; padding: 2px 6px; color: #1a3870; font-size: 9.5px; font-weight: 700; min-height: 18px; }
  .footer { margin-top: 8px; border-top: 0.5px solid rgba(255,255,255,0.2); padding-top: 5px; font-size: 6.5px; text-align: center; text-transform: uppercase; letter-spacing: 0.8px; opacity: 0.5; }
</style></head><body>
  <div class="sticker">
    <div class="header"><div><p class="title-sub">5th Civil Relations Group</p><p class="title-main">PROPERTY</p></div></div>
    <div class="divider"></div>
    <div class="row"><span class="row-label">Office:</span><span class="row-value">${fields.officeOwner || ''}</span></div>
    <div class="row"><span class="row-label">Inventory Nr.:</span><span class="row-value" style="font-family:monospace">${fields.inventoryNumber || ''}</span></div>
    <div class="row"><span class="row-label">Date Acquired:</span><span class="row-value">${fmt(fields.dateAcquired)}</span></div>
    <div class="row"><span class="row-label">Inventory Date:</span><span class="row-value">${fmt(fields.inventoryDate)}</span></div>
    <div class="footer">Tampering of this sticker is punishable by law</div>
  </div>
  <script>window.onload = () => { window.print(); window.close(); }<\/script>
</body></html>`;

  const win = window.open('', '_blank', 'width=400,height=300');
  if (win) { win.document.write(html); win.document.close(); }
}