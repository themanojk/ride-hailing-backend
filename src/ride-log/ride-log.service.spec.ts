import { Test, TestingModule } from '@nestjs/testing';
import { RideLogService } from './ride-log.service';

describe('RideLogService', () => {
  let service: RideLogService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RideLogService],
    }).compile();

    service = module.get<RideLogService>(RideLogService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
