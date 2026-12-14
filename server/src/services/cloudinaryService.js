import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');

export const uploadBufferToCloudinary = async (
  buffer,
  folder = 'bug-repro-screenshots',
  originalName = 'screenshot.png'
) => {
  if (isCloudinaryConfigured()) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: 'image' },
        (error, result) => {
          if (error) return reject(error);
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
          });
        }
      );
      stream.end(buffer);
    });
  }

  // Fallback to local uploads directory when Cloudinary credentials are not set
  await fs.mkdir(uploadsDir, { recursive: true });
  const ext = path.extname(originalName) || '.png';
  const safeFileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
  const filePath = path.join(uploadsDir, safeFileName);
  await fs.writeFile(filePath, buffer);

  return {
    url: `/uploads/${safeFileName}`,
    publicId: `local:${safeFileName}`,
  };
};
