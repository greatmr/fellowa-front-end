'use client'

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query'

import {
  createTierForHook,
  deleteTierForHook,
  getTierForHook,
  listAllTiersForHook,
  pricingPreviewForHook,
  reopenTierForHook,
  listTierRolesForHook,
  listTiersForHook,
  updateTierForHook,
  uploadTierCoverForHook,
} from '@/features/tiers/server/actions'
import type {
  CreateTierPayload,
  Tier,
  TierCover,
  TierDetail,
  TierPricingPreview,
  TierRole,
  UpdateTierPayload,
} from '@/features/tiers/types/tier'
import {
  unwrapApiActionResult,
  type ApiActionResult,
} from '@/lib/api/action-result'
import type { ApiError } from '@/lib/api/errors'

export const tierKeys = {
  all: ['tiers'] as const,
  list: (viewerId: number) => ['tiers', 'list', viewerId] as const,
  /** Under `list`, so every write invalidates both. */
  listWithArchived: (viewerId: number) =>
    ['tiers', 'list', viewerId, 'with-archived'] as const,
  /** One tier for its edit page (`GET /tire/:id`); under `list` so writes refresh it. */
  detail: (viewerId: number, tierId: number) =>
    ['tiers', 'list', viewerId, 'detail', tierId] as const,
  preview: (viewerId: number, price: number, discount: number | null) =>
    ['tiers', 'preview', viewerId, price, discount] as const,
  roles: (viewerId: number) => ['tiers', 'roles', viewerId] as const,
  mutation: (name: string, viewerId: number) =>
    ['tiers', name, viewerId] as const,
}

type QueryOptions<T> = Omit<
  UseQueryOptions<T, ApiError>,
  'queryKey' | 'queryFn' | 'enabled'
>
type MutationOptions<TData, TVariables> = Omit<
  UseMutationOptions<TData, ApiError, TVariables>,
  'mutationFn' | 'mutationKey'
>

const validId = (value: number) => Number.isSafeInteger(value) && value > 0

export function useTiersQuery(
  viewerId: number,
  options?: QueryOptions<Tier[]>
) {
  return useQuery<Tier[], ApiError>({
    ...options,
    queryKey: tierKeys.list(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await listTiersForHook(viewerId)),
    enabled: validId(viewerId),
  })
}

/**
 * The tiers page's own list: active and archived (BE-TIER-09). Everything that
 * offers a tier to join or gate a post keeps `useTiersQuery` (active only).
 */
export function useTiersWithArchivedQuery(viewerId: number) {
  return useQuery<Tier[], ApiError>({
    queryKey: tierKeys.listWithArchived(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await listAllTiersForHook(viewerId)),
    enabled: validId(viewerId),
  })
}

/** The edit page's own read, never the list (BE-TIER-12). */
export function useTierQuery(viewerId: number, tierId: number) {
  return useQuery<TierDetail, ApiError>({
    queryKey: tierKeys.detail(viewerId, tierId),
    queryFn: async () =>
      unwrapApiActionResult(await getTierForHook(viewerId, tierId)),
    enabled: validId(viewerId) && validId(tierId),
  })
}

/**
 * The server's yearly figures for what is typed, so the builder shows them
 * while the owner types and nothing is computed in the browser. Off when the
 * price is not a valid amount.
 */
export function useTierPricingPreview(
  viewerId: number,
  price: number | null,
  discount: number | null
) {
  return useQuery<TierPricingPreview, ApiError>({
    queryKey: tierKeys.preview(viewerId, price ?? 0, discount),
    queryFn: async () =>
      unwrapApiActionResult(
        await pricingPreviewForHook(viewerId, price ?? 0, discount)
      ),
    enabled: validId(viewerId) && price !== null && validId(price),
    placeholderData: (previous) => previous,
    staleTime: 60_000,
  })
}

export function useTierRolesQuery(
  viewerId: number,
  options?: QueryOptions<TierRole[]>
) {
  return useQuery<TierRole[], ApiError>({
    ...options,
    queryKey: tierKeys.roles(viewerId),
    queryFn: async () =>
      unwrapApiActionResult(await listTierRolesForHook(viewerId)),
    enabled: validId(viewerId),
  })
}

/** Uploads only; the cover joins a tier when the tier is saved. */
export function useUploadTierCoverMutation(viewerId: number) {
  return useMutation<TierCover, ApiError, File>({
    mutationKey: tierKeys.mutation('cover', viewerId),
    mutationFn: async (image) => {
      const form = new FormData()
      form.append('image', image)
      return unwrapApiActionResult(await uploadTierCoverForHook(viewerId, form))
    },
  })
}

function useTierMutation<TData, TVariables>(
  name: string,
  viewerId: number,
  action: (
    viewerId: number,
    variables: TVariables
  ) => Promise<ApiActionResult<TData>>,
  options?: MutationOptions<TData, TVariables>
) {
  const queryClient = useQueryClient()
  return useMutation<TData, ApiError, TVariables>({
    ...options,
    mutationKey: tierKeys.mutation(name, viewerId),
    mutationFn: async (variables) =>
      unwrapApiActionResult(await action(viewerId, variables)),
    onSuccess: async (data, variables, onMutateResult, context) => {
      await queryClient.invalidateQueries({ queryKey: tierKeys.list(viewerId) })
      await options?.onSuccess?.(data, variables, onMutateResult, context)
    },
  })
}

export function useCreateTierMutation(
  viewerId: number,
  options?: MutationOptions<number, CreateTierPayload>
) {
  return useTierMutation('create', viewerId, createTierForHook, options)
}

export function useUpdateTierMutation(
  viewerId: number,
  options?: MutationOptions<number, UpdateTierPayload>
) {
  return useTierMutation('update', viewerId, updateTierForHook, options)
}

export function useDeleteTierMutation(
  viewerId: number,
  options?: MutationOptions<null, number>
) {
  return useTierMutation('delete', viewerId, deleteTierForHook, options)
}

export function useReopenTierMutation(
  viewerId: number,
  options?: MutationOptions<number, number>
) {
  return useTierMutation('reopen', viewerId, reopenTierForHook, options)
}
