import type { CategoryListParams } from '../api/categories.ts';

export const categoryKeys = {
  all: ['categories'] as const,
  lists: () => [...categoryKeys.all, 'list'] as const,
  list: (params: CategoryListParams) =>
    [...categoryKeys.lists(), params] as const,
  options: () => [...categoryKeys.all, 'options'] as const,
};
