import ExcelJS from 'exceljs';
import { getDB } from './db';

export async function generateExcel(jobId: string): Promise<Buffer> {
  const db = getDB();

  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId) as any;
  const leads = db
    .prepare('SELECT * FROM leads WHERE job_id = ? ORDER BY rating DESC')
    .all(jobId) as any[];

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Google Maps Lead Scraper';
  workbook.created = new Date();

  // ======== LEADS SHEET ========
  const sheet = workbook.addWorksheet('Leads', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = [
    { header: '#', key: 'index', width: 5 },
    { header: 'Business Name', key: 'name', width: 35 },
    { header: 'Category', key: 'category', width: 20 },
    { header: 'Rating', key: 'rating', width: 8 },
    { header: 'Reviews', key: 'reviewCount', width: 10 },
    { header: 'Phone', key: 'phone', width: 22 },
    { header: 'Website', key: 'website', width: 35 },
    { header: 'Address', key: 'address', width: 45 },
    { header: 'Google Maps', key: 'googleUrl', width: 50 },
    { header: 'Outreach Status', key: 'outreachStatus', width: 16 },
    { header: 'Has WhatsApp', key: 'hasWhatsapp', width: 14 },
    { header: 'Message Sent At', key: 'messageSentAt', width: 22 },
  ];

  // Style header
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Arial' };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1a73e8' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 30;

  // Add data rows
  leads.forEach((lead, i) => {
    const row = sheet.addRow({
      index: i + 1,
      name: lead.name,
      category: lead.category,
      rating: lead.rating,
      reviewCount: lead.review_count,
      phone: lead.phone,
      website: lead.website,
      address: lead.address,
      googleUrl: lead.google_maps_url,
      outreachStatus: lead.outreach_status || 'pending',
      hasWhatsapp: lead.has_whatsapp === 1 ? 'Yes' : lead.has_whatsapp === 0 ? 'No' : 'Unknown',
      messageSentAt: lead.message_sent_at ? new Date(lead.message_sent_at).toLocaleString() : '',
    });

    row.font = { size: 10, name: 'Arial' };

    if (i % 2 === 0) {
      row.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF8F9FA' },
      };
    }
  });

  // Auto-filter
  if (leads.length > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: leads.length + 1, column: 12 },
    };
  }

  // ======== SUMMARY SHEET ========
  const summary = workbook.addWorksheet('Summary');

  const summaryData = [
    ['Search Query', job?.query || ''],
    ['Location', job?.location || ''],
    ['Total Results', leads.length],
    [
      'Average Rating',
      leads.length > 0
        ? Number((leads.reduce((s: number, l: any) => s + (l.rating || 0), 0) / leads.filter((l: any) => l.rating).length).toFixed(1))
        : 'N/A',
    ],
    ['With Phone', leads.filter((l: any) => l.phone).length],
    ['With Website', leads.filter((l: any) => l.website).length],
    ['Scraped On', new Date().toLocaleDateString()],
  ];

  summaryData.forEach((row) => summary.addRow(row));

  summary.getColumn(1).font = { bold: true, name: 'Arial' };
  summary.getColumn(1).width = 20;
  summary.getColumn(2).width = 40;

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
