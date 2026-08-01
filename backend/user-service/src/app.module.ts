import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserOrmEntity } from './infrastructure/persistence/user.orm-entity';
import { UserModule } from './user.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('POSTGRES_HOST', 'localhost'),
        port: config.get<number>('POSTGRES_PORT', 5432),
        username: config.get('POSTGRES_USER', 'repsio'),
        password: config.get('POSTGRES_PASSWORD', 'repsio'),
        database: config.get('POSTGRES_DB', 'repsio_users'),
        entities: [UserOrmEntity],
        synchronize: true, // disable in production; use migrations
      }),
    }),
    UserModule,
  ],
})
export class AppModule {}
