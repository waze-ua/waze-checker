import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

// Entities and migrations are registered here as the schema grows (see
// migrations/). Runtime modules use autoLoadEntities instead.
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [],
  migrations: [],
  synchronize: false,
  logging: false,
});
