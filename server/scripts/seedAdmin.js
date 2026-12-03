import mongoose from 'mongoose';
import env from '../config/env.js';
import { configureSrvDnsFallback } from '../config/db.js';
import User from '../models/User.js';

/**
 * Securely creates the initial admin user using environment variables.
 * Usage: npm run seed:admin (inside server/)
 */
async function seedAdmin() {
  if (!env.mongoUri) {
    console.error('[Seed] MONGO_URI is not configured in server/.env.');
    process.exit(1);
  }

  if (!env.adminEmail || !env.adminPassword) {
    console.error('[Seed] ADMIN_EMAIL and ADMIN_PASSWORD must be configured in server/.env.');
    process.exit(1);
  }

  if (env.adminPassword.length < 6) {
    console.error('[Seed] ADMIN_PASSWORD must be at least 6 characters.');
    process.exit(1);
  }

  try {
    configureSrvDnsFallback(env.mongoUri);
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });

    const existingUser = await User.findOne({ email: env.adminEmail });

    if (existingUser) {
      if (existingUser.role === 'admin') {
        console.log(`[Seed] Admin account already exists for ${env.adminEmail}. No changes made.`);
        await mongoose.disconnect();
        process.exit(0);
      }

      console.error(
        `[Seed] Cannot create admin: ${env.adminEmail} already exists with role "${existingUser.role}".`
      );
      await mongoose.disconnect();
      process.exit(1);
    }

    const adminUser = await User.create({
      name: env.adminName,
      email: env.adminEmail,
      password: env.adminPassword,
      role: 'admin',
      isActive: true,
    });

    console.log(`[Seed] Admin user created successfully: ${adminUser.email} (id: ${adminUser._id})`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error(`[Seed] Failed to create admin user: ${error.message}`);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

seedAdmin();

