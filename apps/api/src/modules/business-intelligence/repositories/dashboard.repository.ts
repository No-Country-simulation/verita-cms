import {Injectable} from '@nestjs/common';
import type {DateRange} from '../dtos/dashboard-query.dto';
import {BiConnection} from './bi-connection';
import {ExplorationRepository} from './exploration.repository';
export {safeCount,ctr} from '../utils/legacy-metrics';
/** Compatibility shape and global-cut semantics; analytical SQL belongs to the shared readers. */
@Injectable()
export class DashboardRepository {
  constructor(private readonly connection:BiConnection) {}
  dashboard(tenantId:string,range:DateRange){return new ExplorationRepository(this.connection).legacyDashboard(tenantId,range);}
}
