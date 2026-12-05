import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const BUCKET = 'case-files';

export async function POST(request: NextRequest) {
  try {
    const { userId, fileName, content, folder = 'AI Generated', mimeType = 'text/plain' } = await request.json();

    if (!userId || !fileName || !content) {
      return NextResponse.json({ error: 'Missing required fields: userId, fileName, content' }, { status: 400 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Build storage path
    const timestamp = Date.now();
    const safeFileName = fileName.replace(/[^a-zA-Z0-9._\- ]/g, '_');
    const storagePath = `${userId}/dashboard-secure/${folder}/${timestamp}_${safeFileName}`;

    // Convert content string to Blob/Buffer
    const contentBuffer = Buffer.from(content, 'utf-8');
    const contentBlob = new Blob([contentBuffer], { type: mimeType });

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, contentBlob, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      console.error('Vault write upload error:', uploadError);
      return NextResponse.json({ error: 'Failed to upload file to vault storage' }, { status: 500 });
    }

    // Register file in file_uploads table
    const { data: fileRecord, error: dbError } = await supabase
      .from('file_uploads')
      .insert({
        user_id: userId,
        file_name: safeFileName,
        storage_path: storagePath,
        mime_type: mimeType,
        file_size: contentBuffer.length,
        context: 'vault',
        category: folder,
      })
      .select('id, file_name, context, created_at')
      .single();

    if (dbError) {
      // Attempt to clean up the uploaded file if DB insert fails
      await supabase.storage.from(BUCKET).remove([storagePath]);
      console.error('Vault write DB error:', dbError);
      return NextResponse.json({ error: 'Failed to register file in vault' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      fileId: fileRecord.id,
      fileName: fileRecord.file_name,
      folder,
      createdAt: fileRecord.created_at,
    });
  } catch (err: any) {
    console.error('Vault write-file error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
