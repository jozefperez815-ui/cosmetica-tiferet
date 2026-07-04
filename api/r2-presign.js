import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@supabase/supabase-js';

// Vercel Serverless Function handler
export default async function handler(req, res) {
  if (req.method !== 'POST') {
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

    // En Market-Tec, un usuario es dueño de una tienda y solo él puede subir cosas.
    // Usaremos su ID de usuario como carpeta (o lo que nos pase la petición validando)
    const storeId = user.id;

    // 2. Extraer datos del request
    const { filename, contentType } = req.body;
    if (!filename || !contentType) {
      return res.status(400).json({ error: 'filename and contentType are required' });
    }

    // Ruta en el bucket: products/{store_id}/{filename} para evitar colisiones
    const bucketPath = `products/${storeId}/${Date.now()}-${filename}`;

    // 3. Configurar Cliente R2
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    const bucketName = process.env.R2_BUCKET_NAME;
    const publicUrl = process.env.R2_PUBLIC_URL;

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

    // 4. Generar URL Pre-firmada para subir el archivo
    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: bucketPath,
      ContentType: contentType,
    });

    // URL válida por 60 segundos
    const presignedUrl = await getSignedUrl(s3Client, command, { expiresIn: 60 });

    // 5. Devolver la URL temporal y la URL pública final
    const finalPublicUrl = `${publicUrl.replace(/\/$/, '')}/${bucketPath}`;

    return res.status(200).json({
      presignedUrl,
      publicUrl: finalPublicUrl,
      path: bucketPath
    });

  } catch (err) {
    console.error('Error generating presigned URL:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
