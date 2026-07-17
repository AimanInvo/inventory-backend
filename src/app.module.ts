import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import configuration from './config/configuration';
import { PrismaModule } from './database/prisma.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { LocationsModule } from './modules/locations/locations.module';
import { ProductsModule } from './modules/products/products.module';
import { RolesModule } from './modules/roles/roles.module';
import { StockDocumentsModule } from './modules/stock-documents/stock-documents.module';
import { StockMovesModule } from './modules/stock-moves/stock-moves.module';
import { UsersModule } from './modules/users/users.module';
import { WarehousesModule } from './modules/warehouses/warehouses.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),

    PrismaModule,
    UsersModule,
    RolesModule,
    ProductsModule,
    CategoriesModule,
    WarehousesModule,
    LocationsModule,
    StockMovesModule,
    StockDocumentsModule,
  ],

  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}