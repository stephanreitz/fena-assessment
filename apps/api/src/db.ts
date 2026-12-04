import { PrismaPg } from '@prisma/adapter-pg';
import { config } from './config';
import { PrismaClient } from './generated/prisma/client';

export type Db = PrismaClient;

export function createDb(connectionString: string = config.databaseUrl): Db {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}
