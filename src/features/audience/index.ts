/** Public surface other features and routes may use. */
export { AudienceView } from '@/features/audience/components/audience-view'
export { AudienceKpis } from '@/features/audience/components/audience-kpis'
export {
  MemberIdentity,
  useMemberName,
} from '@/features/audience/components/member-identity'
export {
  useAudienceMetricsQuery,
  useAudienceSummaryQuery,
  useAudienceTiersQuery,
  useTierChangesQuery,
} from '@/features/audience/api/audience-hooks'
export { useDebouncedValue } from '@/features/audience/hooks/use-debounced-value'
export {
  METRICS_PERIODS,
  METRICS_WINDOWS,
  type AudienceMetrics,
  type MetricsCounts,
  type MetricsPeriod,
  type MetricsWindow,
} from '@/features/audience/types/audience'
