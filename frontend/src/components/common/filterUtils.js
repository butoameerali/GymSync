export const countActiveFilters = (filters = {}) => {
  let count = 0;
  if (filters.genderAccess) count += 1;
  if (filters.femaleTrainer) count += 1;
  if (filters.hasTrainer) count += 1;
  if (filters.minPrice !== '' && filters.minPrice != null) count += 1;
  if (filters.maxPrice !== '' && filters.maxPrice != null) count += 1;
  if (filters.area && filters.area.trim()) count += 1;
  if (filters.tag && filters.tag.trim()) count += 1;
  if (filters.maxDistanceKm) count += 1;
  if (filters.postType) count += 1;
  if (filters.difficulty) count += 1;
  if (filters.role) count += 1;
  return count;
};
