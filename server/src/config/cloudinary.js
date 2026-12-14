import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

const isRealValue = (val) => Boolean(val && !val.startsWith('your_'));

export const isCloudinaryConfigured = () =>
  isRealValue(env.cloudinaryCloudName) &&
  isRealValue(env.cloudinaryApiKey) &&
  isRealValue(env.cloudinaryApiSecret);

export const refreshCloudinaryConfig = () => {
  if (isCloudinaryConfigured()) {
    cloudinary.config({
      cloud_name: env.cloudinaryCloudName,
      api_key: env.cloudinaryApiKey,
      api_secret: env.cloudinaryApiSecret,
    });
  }
};

refreshCloudinaryConfig();

export default cloudinary;
