import { NextRequest, NextResponse } from 'next/server';
import { generateExcel } from '@/lib/excel';
import { getDB } from '@/lib/db';

// GET /api/export/[id] — Download Excel file
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const db = getDB();

    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id) as any;

    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    if (job.status !== 'completed') {
      return NextResponse.json(
        { error: 'Job is not completed yet' },
        { status: 400 }
      );
    }

    const buffer = await generateExcel(id);

    const safeQuery = (job.query || 'leads').replace(/[^a-zA-Z0-9]/g, '-');
    const safeLocation = (job.location || 'export').replace(/[^a-zA-Z0-9]/g, '-');
    const filename = `${safeQuery}-${safeLocation}-${Date.now()}.xlsx`;

    return new NextResponse(buffer as unknown as BodyInit, {
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      { error: 'Failed to generate Excel file' },
      { status: 500 }
    );
  }
}
