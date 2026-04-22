import { DataSource } from 'typeorm';
import * as path from 'path';
import * as dotenv from 'dotenv';

dotenv.config();

export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
  entities: [
    path.join(
      __dirname,
      '..',
      'modules',
      '**',
      'entities',
      '*.entity{.ts,.js}',
    ),
  ],
  migrations: [path.join(__dirname, 'migrations', '*{.ts,.js}')],
});
