import { jsPDF } from 'jspdf';
import { formatIDR, type InventoryItem } from '../data/studioData';

export interface InventoryReportPayload {
  items: InventoryItem[];
  totalKitValue: number;
  restockCount: number;
  estRestockCost: number;
  onlyRestock?: boolean;
  studio: {
    brandName: string;
    email: string;
    phone?: string;
    address?: string;
  };
}

export async function downloadInventoryReportPdf(
  payload: InventoryReportPayload
): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const pageW = 297;
  const pageH = 210;
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  let y = 16;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(17, 17, 17);
  doc.text(payload.studio.brandName || 'Makeupartist.byagnayu', marginX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(95, 95, 95);
  const contact = [payload.studio.email, payload.studio.phone].filter(Boolean).join(' · ');
  if (contact) doc.text(contact, marginX, y + 4.8);
  if (payload.studio.address) doc.text(payload.studio.address, marginX, y + 9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(17, 17, 17);
  doc.text(
    payload.onlyRestock ? 'DAFTAR INVENTORY — PERLU RESTOCK' : 'LAPORAN INVENTORY & PRO-KIT',
    pageW - marginX,
    y,
    { align: 'right' }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(90, 90, 90);
  const printedDate = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  doc.text(`Dicetak: ${printedDate}`, pageW - marginX, y + 4.8, { align: 'right' });

  y += 13;
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.5);
  doc.line(marginX, y, pageW - marginX, y);
  y += 6;

  // Summary boxes
  const gap = 4;
  const boxW = (contentW - gap * 3) / 4;
  const boxH = 16;
  const boxes = [
    { label: 'TOTAL ITEM / SKU', value: `${payload.items.length} Produk`, color: [17, 17, 17] as [number, number, number] },
    { label: 'TOTAL NILAI PRO-KIT', value: formatIDR(payload.totalKitValue), color: [47, 107, 71] as [number, number, number] },
    { label: 'ITEM PERLU RESTOCK', value: `${payload.restockCount} SKU`, color: payload.restockCount > 0 ? ([122, 92, 54] as [number, number, number]) : ([47, 107, 71] as [number, number, number]) },
    { label: 'ESTIMASI BUDGET RESTOCK', value: formatIDR(payload.estRestockCost), color: [17, 17, 17] as [number, number, number] },
  ];

  boxes.forEach((b, i) => {
    const bx = marginX + i * (boxW + gap);
    doc.setFillColor(247, 247, 247);
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.25);
    doc.roundedRect(bx, y, boxW, boxH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(115, 115, 115);
    doc.text(b.label, bx + 3.5, y + 5.3);

    doc.setFontSize(10);
    doc.setTextColor(b.color[0], b.color[1], b.color[2]);
    doc.text(b.value, bx + 3.5, y + 11.8);
  });

  y += boxH + 7;

  // Columns strictly bounded inside [marginX .. marginX + contentW] (14 .. 283 mm)
  const colNo = marginX + 1.5;      // 15.5
  const colBrand = marginX + 9.5;   // 23.5 (width ~59mm)
  const colCat = marginX + 71;      // 85   (width ~42mm)
  const colType = marginX + 115;    // 129  (width ~34mm)
  const colPrice = marginX + 174;   // 188  right-aligned (width ~24mm)
  const colStock = marginX + 188;   // 202  centered (width ~14mm)
  const colStatus = marginX + 201;  // 215  (width ~18mm)
  const colMeta = marginX + 221;    // 235  (width ~46mm -> ends at 281mm, strictly < 283mm)
  const metaWidth = pageW - marginX - 2 - colMeta;

  const drawHeader = () => {
    doc.setFillColor(242, 242, 242);
    doc.rect(marginX, y, contentW, 7.5, 'F');
    doc.setDrawColor(195, 195, 195);
    doc.line(marginX, y + 7.5, pageW - marginX, y + 7.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(60, 60, 60);
    doc.text('NO', colNo, y + 5);
    doc.text('BRAND & PRODUK', colBrand, y + 5);
    doc.text('KATEGORI / NEGARA', colCat, y + 5);
    doc.text('JENIS PRODUK', colType, y + 5);
    doc.text('HARGA SATUAN', colPrice, y + 5, { align: 'right' });
    doc.text('STOK', colStock, y + 5, { align: 'center' });
    doc.text('STATUS', colStatus, y + 5);
    doc.text('EXPIRED / SUPPLIER', colMeta, y + 5);
    y += 7.5;
  };

  drawHeader();

  if (payload.items.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(120, 120, 120);
    doc.text('Belum ada data inventory produk atau alat.', marginX + 4, y + 8);
    y += 14;
  } else {
    doc.setFontSize(7.4);
    payload.items.forEach((item, idx) => {
      const nameText = `${item.brand ? item.brand + ' — ' : ''}${item.name}${item.shade ? ` (${item.shade})` : ''}`;
      const catText = `${item.category || '-'} · ${item.brandCountry || '-'}`;
      const expText = item.expiryDate ? `Exp: ${item.expiryDate}` : 'No Exp';
      const supText = item.supplier ? ` · ${item.supplier}` : '';

      const wrappedName = doc.splitTextToSize(nameText, 59);
      const wrappedCat = doc.splitTextToSize(catText, 41);
      const wrappedType = doc.splitTextToSize(item.productType || 'Lainnya', 33);
      const wrappedMeta = doc.splitTextToSize(`${expText}${supText}`, Math.max(24, metaWidth));

      const maxLines = Math.max(
        wrappedName.length,
        wrappedCat.length,
        wrappedType.length,
        wrappedMeta.length
      );
      const rowH = Math.max(7.2, maxLines * 3.7 + 3);

      if (y + rowH > pageH - 22) {
        doc.addPage();
        y = 16;
        drawHeader();
      }

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(90, 90, 90);
      doc.text(String(idx + 1), colNo, y + 4.7);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(17, 17, 17);
      doc.text(wrappedName, colBrand, y + 4.7);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(65, 65, 65);
      doc.text(wrappedCat, colCat, y + 4.7);
      doc.text(wrappedType, colType, y + 4.7);
      doc.text(formatIDR(item.unitPrice || 0), colPrice, y + 4.7, { align: 'right' });
      doc.text(`${item.stock}/1`, colStock, y + 4.7, { align: 'center' });

      const status = item.stock <= 0 ? 'Restock' : 'Aman';
      if (item.stock <= 0) doc.setTextColor(140, 47, 47);
      else doc.setTextColor(47, 107, 71);
      doc.setFont('helvetica', 'bold');
      doc.text(status, colStatus, y + 4.7);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text(wrappedMeta, colMeta, y + 4.7);

      doc.setDrawColor(235, 235, 235);
      doc.line(marginX, y + rowH, pageW - marginX, y + rowH);
      y += rowH;
    });
  }

  // Footer total
  if (y + 12 > pageH - 10) {
    doc.addPage();
    y = 16;
  }
  doc.setFillColor(247, 247, 247);
  doc.rect(marginX, y, contentW, 8, 'F');
  doc.setDrawColor(17, 17, 17);
  doc.line(marginX, y, pageW - marginX, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(17, 17, 17);
  doc.text(`TOTAL NILAI ASET INVENTORY (${payload.items.length} SKU)`, colNo, y + 5.3);
  doc.setTextColor(47, 107, 71);
  doc.text(formatIDR(payload.totalKitValue), pageW - marginX - 2, y + 5.3, { align: 'right' });

  const todayKey = new Date().toISOString().slice(0, 10);
  const filename = `Inventory-ProKit-${todayKey}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  if (isMobile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title: filename.replace(/\.pdf$/i, ''), files: [file] });
      return;
    } catch {
      // Fallback to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
