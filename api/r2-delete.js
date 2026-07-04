import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { createClient } from '@supabase/supabase-js';

// Vercel Serverless Function handler
export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // 1. Verificación de Autenticación de Supabase
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: 'Missing Authorization header' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'Invalid Authorization header format' });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }

    // 2. Extraer datos del request
    const { objectPath } = req.body;
    if (!objectPath) {
      return res.status(400).json({ error: 'objectPath is required' });
    }

    // Por seguridad, aseguramos que un usuario solo pueda borrar cosas en su propia carpeta (products/storeId/...)
    // A menos que la lógica requiera otra cosa, validamos que el path empiece con su storeId.
    if (!objectPath.startsWith(`products/${user.id}/`)) {
      return res.status(403).json({ error: 'Forbidden: You can only delete your own files' });
    }

    // 3. Configurar Cliente R2
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    const bucketName = process.env.R2_BUCKET_NAME;

    if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
      return res.status(500).json({ error: 'R2 Environment variables are missing' });
    }

    const s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });

    // 4. Borrar archivo
    const command = new DeleteObjectCommand({
      Bucket: bucketName,
      Key: objectPath,
    });

    await s3Client.send(command);

    return res.status(200).json({ success: true, message: 'File deleted successfully' });

  } catch (err) {
    console.error('Error deleting object:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
