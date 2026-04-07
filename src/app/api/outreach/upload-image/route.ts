import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const IMAGES_DIR = path.join(process.cwd(), 'data', 'outreach-images');
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function ensureDir() {
  if (!fs.existsSync(IMAGES_DIR)) {
    fs.mkdirSync(IMAGES_DIR, { recursive: true });
  }
}

function cleanupPreviousImages() {
  ensureDir();
  const files = fs.readdirSync(IMAGES_DIR);
  for (const file of files) {
    try {
      fs.unlinkSync(path.join(IMAGES_DIR, file));
    } catch {}
  }
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('image') as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: 'No image provided' }, { status: 400 });
    }

    if (!ALLOWED_TYPES[file.type]) {
      return NextResponse.json(
        { success: false, error: 'Invalid image type. Allowed: JPEG, PNG, WebP' },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { success: false, error: 'Image too large. Maximum size: 5MB' },
        { status: 400 }
      );
    }

    // Clean up previous images (keep only latest)
    cleanupPreviousImages();

    const ext = ALLOWED_TYPES[file.type];
    const imageId = uuidv4();
    const filename = `${imageId}.${ext}`;
    const filepath = path.join(IMAGES_DIR, filename);

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filepath, buffer);

    return NextResponse.json({ success: true, imageId });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { imageId } = await req.json();
    if (!imageId) {
      return NextResponse.json({ success: false, error: 'Missing imageId' }, { status: 400 });
    }

    ensureDir();
    const files = fs.readdirSync(IMAGES_DIR);
    const match = files.find((f) => f.startsWith(imageId));
    if (match) {
      fs.unlinkSync(path.join(IMAGES_DIR, match));
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message }, { status: 500 });
  }
}
