import {Prisma} from '@prisma/client';
import {ratio as metricRatio} from './measurement-engine';
export function safeCount(count: bigint): number {
  if (count < 0n || count > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('BI_COUNT_OUT_OF_RANGE');
  return Number(count);
}
export function ctr(views: bigint, clicks: bigint): number | null {
  if (views === 0n) return null;
  const result=metricRatio(clicks.toString(),views.toString(),2);
  if(result.status!=='available')throw new Error('BI_COUNT_OUT_OF_RANGE');
  const value=new Prisma.Decimal(result.value).toNumber();
  if(!Number.isFinite(value))throw new Error('BI_COUNT_OUT_OF_RANGE');
  return value;
}
