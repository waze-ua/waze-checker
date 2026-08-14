import { Module } from '@nestjs/common';
import { WazeClientService } from './waze-client.service';

@Module({
  providers: [WazeClientService],
  exports: [WazeClientService],
})
export class WazeModule {}

// WazeDebugController lives in WazeSessionModule wiring (see app.module.ts)
// to avoid a circular import between waze/ and waze-session/.
