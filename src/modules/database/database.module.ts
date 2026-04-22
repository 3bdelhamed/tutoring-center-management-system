import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import * as path from 'path';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        url: configService.get<string>('DATABASE_URL'),
        synchronize: false,
        logging: configService.get<string>('NODE_ENV') === 'development',
        entities: [
          path.join(
            __dirname,
            '../..',
            'modules',
            '**',
            'entities',
            '*.entity{.ts,.js}',
          ),
        ],
        migrations: [
          path.join(__dirname, '../..', 'database', 'migrations', '*{.ts,.js}'),
        ],
      }),
    }),
  ],
})
export class DatabaseModule {}
