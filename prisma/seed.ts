import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { Pool } from 'pg';
import { PrismaClient } from 'generated/prisma/client';

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not defined');
  }

  const pool = new Pool({
    connectionString,
  });

  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({
    adapter,
  });

  try {
    const roles = [
      {
        name: 'ADMIN',
        description: 'Complete system access',
      },
      {
        name: 'INVENTORY_MANAGER',
        description: 'Manage inventory operations',
      },
      {
        name: 'WAREHOUSE_USER',
        description: 'Perform warehouse operations',
      },
      {
        name: 'VIEWER',
        description: 'Read-only access',
      },
    ];

    for (const role of roles) {
      await prisma.role.upsert({
        where: {
          name: role.name,
        },

        update: {
          description: role.description,
          isActive: true,
        },

        create: role,
      });
    }

    
    const adminRole = await prisma.role.findUniqueOrThrow({
      where: {
        name: 'ADMIN',
      },
    });

    const email =
      process.env.DEFAULT_ADMIN_EMAIL?.toLowerCase();

    const password =
      process.env.DEFAULT_ADMIN_PASSWORD;

    if (!email || !password) {
      throw new Error(
        'Default admin credentials are not defined',
      );
    }

    const passwordHash = await bcrypt.hash(
      password,
      Number(process.env.BCRYPT_SALT_ROUNDS ?? 12),
    );

    const adminUser = await prisma.user.upsert({
      where: {
        email,
      },

      update: {
        passwordHash,
        isActive: true,
      },

      create: {
        email,
        passwordHash,
        firstName: 'System',
        lastName: 'Administrator',
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: adminUser.id,
          roleId: adminRole.id,
        },
      },

      update: {},

      create: {
        userId: adminUser.id,
        roleId: adminRole.id,
      },
    });

    console.log('Database seed completed successfully');
    console.log(`Admin email: ${email}`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Database seed failed:', error);
  process.exit(1);
});