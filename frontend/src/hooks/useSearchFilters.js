import { useEffect, useState } from 'react';
import { fetchAppBootstrap } from '../services/appConfigService';

export const FALLBACK_SEARCH_FILTERS = {
  aiEnabled: true,
  categories: [
    { id: 'all', label: 'All', enabled: true },
    { id: 'users', label: 'People & Trainers', enabled: true },
    { id: 'gyms', label: 'Gyms', enabled: true },
    { id: 'posts', label: 'Posts', enabled: true },
    { id: 'programs', label: 'Programs', enabled: true },
  ],
  groups: [
    {
      id: 'role',
      label: 'Account Role',
      type: 'pills',
      appliesTo: ['users'],
      enabled: true,
      order: 1,
      options: [
        { label: 'Anyone', value: '' },
        { label: 'Members', value: 'User' },
        { label: 'Trainers', value: 'GymTrainer' },
        { label: 'Instructors', value: 'FitnessInstructor' },
        { label: 'Gym Owners', value: 'GymOwner' },
      ],
    },
    {
      id: 'genderAccess',
      label: 'Gym Access',
      type: 'pills',
      appliesTo: ['gyms'],
      enabled: true,
      order: 2,
      options: [
        { label: 'All Gyms', value: '' },
        { label: 'Women / Ladies', value: 'women' },
        { label: 'Co-Ed / Mixed', value: 'coed' },
      ],
    },
    {
      id: 'trainerOptions',
      label: 'Trainer Options',
      type: 'toggles',
      appliesTo: ['gyms'],
      enabled: true,
      order: 3,
      options: [
        { label: 'Trainer Included', key: 'hasTrainer' },
        { label: 'Female Trainer', key: 'femaleTrainer' },
      ],
    },
    {
      id: 'priceRange',
      label: 'Monthly Fee (Rs.)',
      type: 'range',
      appliesTo: ['gyms'],
      enabled: true,
      order: 4,
      minKey: 'minPrice',
      maxKey: 'maxPrice',
      options: [
        { label: 'Under 3,000', min: '', max: '3000' },
        { label: '3,000 – 6,000', min: '3000', max: '6000' },
        { label: '6,000+', min: '6000', max: '' },
      ],
    },
    {
      id: 'area',
      label: 'Area / City',
      type: 'text_pills',
      appliesTo: ['all', 'gyms', 'users', 'posts'],
      enabled: true,
      order: 5,
      placeholder: 'Type area or city (e.g. Clifton, DHA)...',
      options: ['Lines Area', 'Clifton', 'Gulshan', 'DHA', 'Saddar', 'Johar'],
    },
    {
      id: 'tag',
      label: 'Training & Tags',
      type: 'pills',
      appliesTo: ['all', 'gyms', 'posts', 'programs'],
      enabled: true,
      order: 6,
      options: ['Cardio', 'Strength', 'Weight Loss', 'HIIT', 'Yoga', 'CrossFit', '24 Hours'],
    },
    {
      id: 'postType',
      label: 'Post Type',
      type: 'pills',
      appliesTo: ['posts'],
      enabled: true,
      order: 7,
      options: [
        { label: 'All Types', value: '' },
        { label: 'Workout', value: 'workout' },
        { label: 'Cardio', value: 'cardio' },
        { label: 'Strength', value: 'strength' },
        { label: 'Nutrition', value: 'nutrition' },
        { label: 'Transformation', value: 'transformation' },
        { label: 'Fitness Tip', value: 'tip' },
        { label: 'Gym Offer', value: 'offer' },
      ],
    },
    {
      id: 'difficulty',
      label: 'Program Level',
      type: 'pills',
      appliesTo: ['programs'],
      enabled: true,
      order: 8,
      options: [
        { label: 'All Levels', value: '' },
        { label: 'Beginner', value: 'Beginner' },
        { label: 'Intermediate', value: 'Intermediate' },
        { label: 'Advanced', value: 'Advanced' },
      ],
    },
  ],
};

/** Load admin-managed & AI-synced search filter configuration with safe fallback. */
export default function useSearchFilters() {
  const [config, setConfig] = useState(FALLBACK_SEARCH_FILTERS);

  useEffect(() => {
    let active = true;
    fetchAppBootstrap()
      .then((data) => {
        if (active && data?.searchFilters && Array.isArray(data.searchFilters.groups)) {
          setConfig(data.searchFilters);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return config;
}
