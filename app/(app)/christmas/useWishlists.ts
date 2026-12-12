'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { WishlistsResponse } from '@/lib/wishlists'
import { userTz } from '../monthly/weeks'

export function useWishlists(year: number | null) {
  const q = useQuery<WishlistsResponse>({
    queryKey: ['wishlists', year],
    queryFn: async () => {
      const params = new URLSearchParams({ tz: userTz() })
      if (year !== null) params.set('year', String(year))
      const res = await fetch(`/api/wishlists?${params}`)
      if (!res.ok) throw new Error('Failed to load wishlists')
      return res.json()
    },
  })
  return { ...q, shownYear: year ?? q.data?.year ?? new Date().getFullYear() }
}

/** fetch + JSON body + readable error; invalidates the wishlists query on success. */
export function useWishlistMutation<V>(
  request: (v: V) => { url: string; method: string; body?: unknown },
  onDone?: () => void,
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: V) => {
      const { url, method, body } = request(v)
      const res = await fetch(url, {
        method,
        headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      })
      if (!res.ok) {
        const b = await res.json().catch(() => null) as { error?: unknown } | null
        throw new Error(typeof b?.error === 'string' ? b.error : 'Something went wrong')
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['wishlists'] }); onDone?.() },
  })
}
