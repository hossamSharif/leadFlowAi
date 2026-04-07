import ExcelJS from 'exceljs';
import { createClient } from '@/lib/supabase/server';
import type { Lead } from '@/types';

export async function generateExcelFromSupabase(jobId: string, userId: string): Promise<{
  buffer: Buffer;
  query: string;
}> {
  const supabase = await createClient();

  const { data: job } = await supabase
    .from('scrape_jobs')
    .select('query, location')
    .eq('id', jobId)
    .eq('user_id', userId)
    .single();

  const { data: leads } = await supabase
    .from('leads')
    .select('*')
    .eq('scrape_job_id', jobId)
    .eq('user_id', userId)
    .order('rating', { ascending: false, nullsFirst: false });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'LeadFlow AI';
  workbook.created = new Date();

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
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Website', key: 'website', width: 35 },
    { header: 'Address', key: 'address', width: 45 },
    { header: 'Google Maps', key: 'googleUrl', width: 50 },
    { header: 'Clean Status', key: 'cleanStatus', width: 14 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'WA Status', key: 'waStatus', width: 14 },
    { header: 'Email Status', key: 'emailStatus', width: 14 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Arial' };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1a73e8' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 30;

  (leads || []).forEach((lead: Lead, i: number) => {
    const row = sheet.addRow({
      index: i + 1,
      name: lead.name,
      category: lead.category,
      rating: lead.rating,
      reviewCount: lead.review_count,
      phone: lead.phone_formatted || lead.phone,
      email: lead.email,
      website: lead.website,
      address: lead.address,
      googleUrl: lead.google_maps_url,
      cleanStatus: lead.clean_status,
      priority: lead.priority,
      waStatus: lead.wa_outreach_status,
      emailStatus: lead.email_outreach_status,
    });

    row.font = { size: 10, name: 'Arial' };
    if (i % 2 === 0) {
      row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F9FA' } };
    }
  });

  if ((leads || []).length > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: (leads || []).length + 1, column: 14 },
    };
  }

  // Summary sheet
  const summary = workbook.addWorksheet('Summary');
  const allLeads = leads || [];
  const summaryData = [
    ['Search Query', job?.query || ''],
    ['Location', job?.location || ''],
    ['Total Results', allLeads.length],
    [
      'Average Rating',
      allLeads.length > 0
        ? Number((allLeads.reduce((s: number, l: Lead) => s + (l.rating || 0), 0) / allLeads.filter((l: Lead) => l.rating).length).toFixed(1))
        : 'N/A',
    ],
    ['With Phone', allLeads.filter((l: Lead) => l.phone).length],
    ['With Email', allLeads.filter((l: Lead) => l.email).length],
    ['With Website', allLeads.filter((l: Lead) => l.website).length],
    ['Exported On', new Date().toLocaleDateString()],
  ];

  summaryData.forEach((row) => summary.addRow(row));
  summary.getColumn(1).font = { bold: true, name: 'Arial' };
  summary.getColumn(1).width = 20;
  summary.getColumn(2).width = 40;

  const buffer = await workbook.xlsx.writeBuffer();
  return { buffer: Buffer.from(buffer), query: job?.query || 'leads' };
}
