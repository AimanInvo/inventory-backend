import { Module } from '@nestjs/common';
import { StockMovesController } from './stock-moves.controller';
import { StockMovesService } from './stock-moves.service';

@Module({
  controllers: [StockMovesController],
  providers: [StockMovesService]
})
export class StockMovesModule {}
