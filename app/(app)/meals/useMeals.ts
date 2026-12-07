'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FamilyMember, Meal, MealInput, PlanEntry, Slot } from '@/lib/meals'

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: unknown }
    throw new Error(typeof data.error === 'string' ? data.error : 'Something went wrong')
  }
  return res.json().catch(() => ({}))
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Failed to load')
  return res.json()
}

export const useMealsList = () => useQuery<Meal[]>({ queryKey: ['meals'], queryFn: () => get('/api/meals') })
export const useMeal = (id: string) => useQuery<Meal>({ queryKey: ['meals', id], queryFn: () => get(`/api/meals/${id}`) })
export const useFamily = () =>
  useQuery<FamilyMember[]>({ queryKey: ['meals-family'], queryFn: () => get('/api/meals/family'), staleTime: 5 * 60_000 })
export const usePlan = (weekStart: string) =>
  useQuery<PlanEntry[]>({ queryKey: ['meal-plan', weekStart], queryFn: () => get(`/api/meals/plan?week_start=${weekStart}`) })

export function useMealMutations() {
  const qc = useQueryClient()
  const refreshMeals = () => qc.invalidateQueries({ queryKey: ['meals'] })
  const refreshPlan = () => {
    qc.invalidateQueries({ queryKey: ['meal-plan'] })
    qc.invalidateQueries({ queryKey: ['groceries'] })
  }

  return {
    save: useMutation({
      mutationFn: ({ id, input }: { id: string | null; input: MealInput }) =>
        send(id ? `/api/meals/${id}` : '/api/meals', id ? 'PUT' : 'POST', input) as Promise<{ id?: string }>,
      onSuccess: () => { refreshMeals(); refreshPlan() },
    }),
    remove: useMutation({
      mutationFn: (id: string) => send(`/api/meals/${id}`, 'DELETE'),
      onSuccess: () => { refreshMeals(); refreshPlan() },
    }),
    rate: useMutation({
      mutationFn: ({ id, stars }: { id: string; stars: number }) => send(`/api/meals/${id}/rating`, 'PUT', { stars }),
      onSuccess: refreshMeals,
    }),
    favorite: useMutation({
      mutationFn: ({ id, value }: { id: string; value: boolean }) => send(`/api/meals/${id}/favorite`, 'PUT', { value }),
      onSuccess: refreshMeals,
    }),
    plan: useMutation({
      mutationFn: (e: { day: string; slot: Slot; meal_id: string; cook_user_id?: string | null }) =>
        send('/api/meals/plan', 'PUT', e),
      onSuccess: refreshPlan,
    }),
    lock: useMutation({
      mutationFn: (e: { day: string; slot: Slot; value: boolean }) => send('/api/meals/plan/lock', 'PUT', e),
      onSuccess: refreshPlan,
    }),
    randomize: useMutation({
      mutationFn: (weekStart: string) => send('/api/meals/plan/randomize', 'POST', { week_start: weekStart }),
      onSuccess: refreshPlan,
    }),
    unplan: useMutation({
      mutationFn: (e: { day: string; slot: Slot }) => send('/api/meals/plan', 'DELETE', e),
      onSuccess: refreshPlan,
    }),
  }
}

export interface GroceryItem { id: string; meal_id: string | null; meal_title: string | null; text: string; checked: boolean }

export function useGroceries(weekStart: string) {
  const qc = useQueryClient()
  const key = ['groceries', weekStart]
  const refresh = () => qc.invalidateQueries({ queryKey: key })
  return {
    list: useQuery<GroceryItem[]>({ queryKey: key, queryFn: () => get(`/api/meals/groceries?week_start=${weekStart}`) }),
    add: useMutation({
      mutationFn: (text: string) => send('/api/meals/groceries', 'POST', { week_start: weekStart, text }),
      onSuccess: refresh,
    }),
    check: useMutation({
      mutationFn: ({ id, checked }: { id: string; checked: boolean }) =>
        send(`/api/meals/groceries/${id}`, 'PUT', { checked }),
      onMutate: async ({ id, checked }) => {
        await qc.cancelQueries({ queryKey: key })
        qc.setQueryData<GroceryItem[]>(key, (old) => old?.map((g) => (g.id === id ? { ...g, checked } : g)))
      },
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => send(`/api/meals/groceries/${id}`, 'DELETE'),
      onSuccess: refresh,
    }),
  }
}
