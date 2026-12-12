import CardTheme from '../models/CardTheme.js';
import SiteContent from '../models/SiteContent.js';
import RoleConfig from '../models/RoleConfig.js';

// Initial values seed MongoDB; runtime reads are database-backed and can be edited in Admin.
const DEFAULT_MASTER_OPTIONS = {
  fitnessGoals: ['Fat Loss & Fitness', 'Muscle Hypertrophy & Strength', 'Weight Loss & Fat Burn', 'Athletic Performance & Speed', 'Endurance & Cardiovascular Health', 'Functional Fitness & Mobility', 'General Fitness & Wellness'],
  dietGoals: ['Fat Loss', 'Muscle Gain', 'Weight Loss', 'Body Recomposition', 'General Fitness', 'Endurance'],
  dietTemplateGoals: ['Muscle Gain', 'Fat Loss', 'Maintenance', 'Athletic Performance'],
  dietTemplateTypes: ['High-Protein', 'Keto', 'Vegetarian', 'Vegan', 'Mediterranean', 'Paleo'],
  programGoals: ['Muscle Building', 'Weight Loss', 'Hypertrophy', 'Strength', 'General Fitness', 'Fat Loss', 'Endurance'],
  programLevels: ['Starter', 'Steady', 'Driven'],
  goalAreas: ['Weight Loss', 'Muscle Gain', 'Strength & Power', 'Endurance & Stamina', 'Flexibility & Mobility', 'General Fitness'],
  difficulties: ['Beginner', 'Intermediate', 'Advanced'],
  levels: ['Beginner', 'Intermediate', 'Advanced'],
  muscleGroups: ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Full Body'],
  equipmentTypes: ['Bodyweight', 'Dumbbells', 'Barbell', 'Cables', 'Machine', 'Kettlebell', 'Resistance Bands'],
  equipmentOptions: ['Full Gym', 'Dumbbells Only', 'Home Bodyweight', 'Resistance Bands', 'Kettlebells'],
  equipmentTracks: ['Gym (Equipment Required)', 'Home (No Equipment)', 'Dumbbells Only'],
  dietaryTypes: ['Balanced', 'High-Protein', 'Keto', 'Low Carb', 'Vegetarian', 'Vegan', 'Mediterranean'],
  dietaryRestrictions: ['Halal only', 'Vegetarian', 'Vegan', 'High Protein', 'Lactose Intolerant', 'Gluten Free', 'No Beef', 'No Seafood', 'No Restrictions'],
  dietaryOptions: ['Halal only', 'Vegetarian', 'Vegan', 'High Protein', 'Lactose Intolerant', 'Gluten Free', 'No Beef', 'No Seafood', 'No Restrictions'],
  planDurations: ['2 Weeks', '1 Month', '3 Months', '6 Months'],
  mealSlots: ['Breakfast', 'Morning Snack', 'Lunch', 'Afternoon Snack', 'Dinner', 'Post-Workout', 'Snack'],
  dietMealSlots: [
    { id: 'breakfast', label: 'Breakfast', icon: 'Coffee', color: '#f59e0b', desc: 'Complex carbs + high protein' },
    { id: 'lunch', label: 'Lunch', icon: 'Sun', color: '#10b981', desc: 'Main balanced meal (Lean protein + Carbs + Greens)' },
    { id: 'snack', label: 'Evening Snack', icon: 'Zap', color: '#8b5cf6', desc: 'Pre-workout booster or light tea & nuts' },
    { id: 'dinner', label: 'Dinner', icon: 'Moon', color: '#3b82f6', desc: 'Light protein + vegetables & moderate hydration' },
    { id: 'extra', label: 'Extra / Post-Workout', icon: 'Cookie', color: '#ec4899', desc: 'Recovery shake, fruit, or interim snacks' },
  ],
  mealSlotOptions: [
    { id: 'all', label: 'All Meal Times', icon: '🍽️' },
    { id: 'breakfast', label: 'Breakfast', icon: '🌅' },
    { id: 'lunch', label: 'Lunch', icon: '☀️' },
    { id: 'snack', label: 'Evening Snack', icon: '☕' },
    { id: 'dinner', label: 'Dinner', icon: '🌙' },
  ],
  healthGoalOptions: [
    { id: 'all', label: 'All Dishes', icon: '🥗' },
    { id: 'gym', label: 'High Protein', icon: '💪', minProtein: 18 },
    { id: 'low_calorie', label: 'Low Calorie', icon: '🔥', maxCalories: 220 },
    { id: 'high_fiber', label: 'High Fiber', icon: '🌿', tag: 'high-fiber' },
  ],
  foodCategories: [
    { id: 'daal', label: 'Daal (Lentils & Pulses)', urdu: 'دالیں' },
    { id: 'sabzi', label: 'Sabzi (Vegetables)', urdu: 'سبزیاں' },
    { id: 'gosht', label: 'Gosht (Meat, Chicken & Fish)', urdu: 'گوشت و مرغی' },
    { id: 'chawal', label: 'Chawal (Rice & Biryani)', urdu: 'چاول' },
    { id: 'roti_paratha', label: 'Roti & Paratha (Breads)', urdu: 'روٹی و پراٹھا' },
    { id: 'nashta', label: 'Nashta (Breakfast Items)', urdu: 'روایتی ناشتہ' },
    { id: 'drinks', label: 'Drinks & Chai', urdu: 'مشروبات و چائے' },
    { id: 'sweets', label: 'Mithai & Desserts', urdu: 'مٹھائیاں' },
    { id: 'fast_food', label: 'Desi Fast Food', urdu: 'فاسٹ فوڈ' },
    { id: 'snacks', label: 'Chaat & Snacks', urdu: 'سیکس و چاٹ' },
    { id: 'bbq', label: 'BBQ & Kababs', urdu: 'تکہ کباب' },
    { id: 'chutney_raita', label: 'Raita & Chutney', urdu: 'رائتہ و چٹنی' },
  ],
  gymTypes: ['Unisex Fitness Center', 'Men-Only Gym', 'Women-Only Gym', '24/7 Access Club', 'CrossFit Box & Functional Fitness', 'Powerlifting & Heavy Strength Club', 'Mixed Martial Arts & Combat Center', 'Boutique Yoga & Pilates Studio'],
  cities: ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Peshawar', 'Multan', 'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Abbottabad', 'Bahawalpur', 'Sargodha', 'Sukkur'],
  areaSuggestions: ['Lines Area', 'Clifton', 'Gulshan', 'DHA', 'Saddar', 'Johar'],
  trainingTags: ['Cardio', 'Strength', 'Weight Loss', 'HIIT', 'Yoga', 'CrossFit', '24 Hours'],
  gymAmenities: ['Air Conditioned', 'Locker Rooms', 'Showers', 'Steam / Sauna Bath', 'Cardio Zone', 'Free Weights Area', 'CrossFit Rig', 'Personal Training', 'Free Wi-Fi', 'Parking Facility', 'Nutrition & Supplements Bar', 'Ladies Specific Timings', 'Open 24/7', 'Water Dispenser / RO Plant'],
  gymEquipmentCategories: ['Cardio', 'Strength Machine', 'Free Weights', 'Functional', 'Other'],
  gymEquipmentStatuses: ['Available', 'Maintenance', 'Out of Order'],
  trainerSpecialties: ['Weight Loss', 'Hypertrophy', 'Strength & Conditioning', 'Mobility', 'Sports Rehab'],
  complaintCategories: ['General', 'Billing', 'GymFacility', 'Trainer', 'TechnicalBug'],
  articleCategories: ['Training', 'Nutrition', 'Recovery', 'Mindset', 'Safety'],
  articleBuilderCategories: ['Training', 'Nutrition', 'Biomechanics', 'Recovery', 'Technique'],
  articleStatuses: ['draft', 'published'],
  adminBroadcastAudiences: [
    { value: 'Entire Platform', label: 'Entire Platform (All Registered Members)' },
    { value: 'All Users', label: 'All Users (Trainees & Regular Members)' },
    { value: 'Gym Owners Only', label: 'Gym Owners Only' },
    { value: 'Trainers Only', label: 'Certified Trainers Only' },
  ],
  adminBroadcastCategories: [
    { value: 'Announcement', label: 'Platform Announcement' },
    { value: 'SystemNotice', label: 'System Notice / Maintenance' },
    { value: 'FeatureUpdate', label: 'New Feature / App Update' },
    { value: 'Promotion', label: 'Promotional Offer / Discount' },
    { value: 'UrgentAlert', label: 'Urgent Security / Safety Alert' },
  ],
  adminModerationPresets: ['Harassment, bullying, or hate speech', 'Explicit, adult, or inappropriate media', 'Commercial spam, scam, or unauthorized promotion', 'Misinformation, impersonation, or deceptive conduct', 'Safety violation or prohibited substance promotion'],
  adminRejectionReasons: ['Incomplete or unclear facility photos', 'Commercial operating license / permit verification required', 'Pricing or fee structure requires clarification', 'Facility address or geographical location could not be verified', 'Duplicate or unauthorized facility listing'],
  adminComplaintResolutions: ['Issue investigated and resolved. Necessary corrective actions taken.', 'Payment/billing error verified and credit adjustment processed.', 'Facility management notified and required maintenance scheduled.', 'Trainer warned regarding policy violation; coaching adjustments made.', 'Inquiry reviewed. Provided guidance and closed ticket.'],
  adminBanDurations: [
    { label: '24 Hours (1 Day)', value: '24h' },
    { label: '7 Days (1 Week)', value: '7d' },
    { label: '30 Days (1 Month)', value: '30d' },
    { label: '1 Year (365 Days)', value: '1y' },
    { label: 'Permanent Ban', value: 'permanent' },
  ],
  nextGoals: [
    { id: 'MuscleBuilding', icon: 'Dumbbell', color: '#6366f1', label: '💪 Build Muscle', desc: 'Hypertrophy & progressive overload' },
    { id: 'Endurance', icon: 'Activity', color: '#22d3ee', label: '🏃 Improve Endurance', desc: 'Cardiovascular capacity & stamina' },
    { id: 'MaintainWeight', icon: 'Scale', color: '#10b981', label: '⚖️ Maintain Weight', desc: 'Metabolic equilibrium & healthy habits' },
    { id: 'Strength', icon: 'Zap', color: '#f59e0b', label: '⚡ Increase Strength', desc: 'Maximum power & compound strength' },
    { id: 'CustomGoal', icon: 'Target', color: '#f472b6', label: '🎯 Custom Goal', desc: 'Personalized adaptive roadmap with AI Coach' },
  ],
  outcomeGoals: [
    { id: 'fully_achieved', title: 'Goal Fully Achieved', desc: 'Hit target lifts/measurements, felt strong progress throughout the 4 weeks.', color: '#10b981', bgColor: 'rgba(16, 185, 129, 0.1)', borderColor: 'rgba(16, 185, 129, 0.35)', icon: '🏆' },
    { id: 'near_target', title: 'Near Target', desc: 'Solid improvements, very close to goal with minor recovery/schedule gaps.', color: '#3b82f6', bgColor: 'rgba(59, 130, 246, 0.1)', borderColor: 'rgba(59, 130, 246, 0.35)', icon: '🎯' },
    { id: 'needs_refinement', title: 'Needs Refinement', desc: 'Partial results; struggled with some movements, fatigue or volume mismatch.', color: '#f59e0b', bgColor: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.35)', icon: '⚠️' },
    { id: 'low_impact', title: 'Incomplete Impact', desc: 'Did not achieve the primary objective; routine was too tough or missed targets.', color: '#ef4444', bgColor: 'rgba(239, 68, 68, 0.1)', borderColor: 'rgba(239, 68, 68, 0.35)', icon: '❌' },
  ],
  storeCategories: ['Proteins', 'Supplements', 'Gym Wear', 'Accessories', 'Equipment'],
  gymEquipmentPresets: [
    { id: 'strength', label: 'Strength Machines', items: ['Chest Press', 'Lat Pulldown', 'Leg Press', 'Leg Extension', 'Cable Machine'] },
    { id: 'free_weights', label: 'Free Weights', items: ['Dumbbells', 'Barbells', 'Weight Plates', 'Kettlebells', 'Bench'] },
    { id: 'cardio', label: 'Cardio', items: ['Treadmill', 'Exercise Bike', 'Elliptical', 'Rowing Machine'] },
    { id: 'functional', label: 'Functional Training', items: ['Resistance Bands', 'TRX', 'Plyo Box', 'Battle Ropes'] },
  ],
  coverPresets: [
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1470&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?q=80&w=1470&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?q=80&w=1470&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?q=80&w=1470&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?q=80&w=1470&auto=format&fit=crop',
  ],
  logoPresets: [
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?q=80&w=300&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1574680096145-d05b474e2155?q=80&w=300&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=300&auto=format&fit=crop',
  ],
};

const INITIAL_CARD_THEMES = [
  {
    id: 'gold',
    name: 'Championship Gold',
    swatch: '#eab308',
    accent: '#f59e0b',
    accentDark: '#b45309',
    text: '#1c1917',
    subText: '#44403c',
    surfaceGradient: 'linear-gradient(150deg, #fef08a 0%, #eab308 32%, #ca8a04 68%, #fef3c7 100%)',
    surfaceBg: '#e5b83b',
    surfaceSecondary: '#ca8a04',
    borderColor: '#fde047',
    pillBg: 'linear-gradient(90deg, #fde047 0%, #f59e0b 100%)',
    pillText: '#1c1917',
    tileBg: 'rgba(255, 251, 235, 0.56)',
    tileBorder: 'rgba(180, 83, 9, 0.25)',
    btnBg: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
    btnText: '#1c1917',
    photoFrameBg: 'linear-gradient(145deg, #ca8a04 0%, #78350f 100%)',
    photoBg: '#92400e',
    isDark: false,
    order: 1,
  },
  {
    id: 'obsidian',
    name: 'Obsidian Slate',
    swatch: '#3b82f6',
    accent: '#60a5fa',
    accentDark: '#1d4ed8',
    text: '#f8fafc',
    subText: '#cbd5e1',
    surfaceGradient: 'linear-gradient(155deg, #1e293b 0%, #0f172a 52%, #020617 100%)',
    surfaceBg: '#0f172a',
    surfaceSecondary: '#020617',
    borderColor: '#3b82f6',
    pillBg: 'linear-gradient(90deg, #2563eb 0%, #1d4ed8 100%)',
    pillText: '#ffffff',
    tileBg: 'rgba(15, 23, 42, 0.68)',
    tileBorder: 'rgba(59, 130, 246, 0.32)',
    btnBg: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
    btnText: '#ffffff',
    photoFrameBg: 'linear-gradient(145deg, #1e293b 0%, #020617 100%)',
    photoBg: '#0f172a',
    isDark: true,
    order: 2,
  },
  {
    id: 'emerald',
    name: 'Emerald Titan',
    swatch: '#10b981',
    accent: '#34d399',
    accentDark: '#047857',
    text: '#ecfdf5',
    subText: '#a7f3d0',
    surfaceGradient: 'linear-gradient(150deg, #065f46 0%, #064e3b 50%, #022c22 100%)',
    surfaceBg: '#064e3b',
    surfaceSecondary: '#022c22',
    borderColor: '#34d399',
    pillBg: 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
    pillText: '#022c22',
    tileBg: 'rgba(2, 44, 34, 0.66)',
    tileBorder: 'rgba(52, 211, 153, 0.34)',
    btnBg: 'linear-gradient(135deg, #34d399 0%, #10b981 100%)',
    btnText: '#022c22',
    photoFrameBg: 'linear-gradient(145deg, #065f46 0%, #022c22 100%)',
    photoBg: '#064e3b',
    isDark: true,
    order: 3,
  },
  {
    id: 'crimson',
    name: 'Crimson Fury',
    swatch: '#ef4444',
    accent: '#f87171',
    accentDark: '#991b1b',
    text: '#fef2f2',
    subText: '#fecaca',
    surfaceGradient: 'linear-gradient(150deg, #7f1d1d 0%, #450a0a 55%, #1c0505 100%)',
    surfaceBg: '#7f1d1d',
    surfaceSecondary: '#1c0505',
    borderColor: '#f87171',
    pillBg: 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)',
    pillText: '#ffffff',
    tileBg: 'rgba(69, 10, 10, 0.68)',
    tileBorder: 'rgba(248, 113, 113, 0.34)',
    btnBg: 'linear-gradient(135deg, #f87171 0%, #dc2626 100%)',
    btnText: '#ffffff',
    photoFrameBg: 'linear-gradient(145deg, #7f1d1d 0%, #1c0505 100%)',
    photoBg: '#450a0a',
    isDark: true,
    order: 4,
  },
  {
    id: 'platinum',
    name: 'Platinum Ice',
    swatch: '#cbd5e1',
    accent: '#64748b',
    accentDark: '#334155',
    text: '#0f172a',
    subText: '#475569',
    surfaceGradient: 'linear-gradient(150deg, #ffffff 0%, #e2e8f0 45%, #cbd5e1 100%)',
    surfaceBg: '#e2e8f0',
    surfaceSecondary: '#cbd5e1',
    borderColor: '#94a3b8',
    pillBg: 'linear-gradient(90deg, #e2e8f0 0%, #94a3b8 100%)',
    pillText: '#0f172a',
    tileBg: 'rgba(255, 255, 255, 0.78)',
    tileBorder: 'rgba(100, 116, 139, 0.28)',
    btnBg: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
    btnText: '#ffffff',
    photoFrameBg: 'linear-gradient(145deg, #cbd5e1 0%, #64748b 100%)',
    photoBg: '#64748b',
    isDark: false,
    order: 5,
  },
  {
    id: 'royal',
    name: 'Royal Amethyst',
    swatch: '#a855f7',
    accent: '#c084fc',
    accentDark: '#6b21a8',
    text: '#faf5ff',
    subText: '#e9d5ff',
    surfaceGradient: 'linear-gradient(150deg, #581c87 0%, #3b0764 55%, #1e0536 100%)',
    surfaceBg: '#3b0764',
    surfaceSecondary: '#1e0536',
    borderColor: '#c084fc',
    pillBg: 'linear-gradient(90deg, #a855f7 0%, #7e22ce 100%)',
    pillText: '#ffffff',
    tileBg: 'rgba(59, 7, 100, 0.68)',
    tileBorder: 'rgba(192, 132, 252, 0.34)',
    btnBg: 'linear-gradient(135deg, #c084fc 0%, #9333ea 100%)',
    btnText: '#ffffff',
    photoFrameBg: 'linear-gradient(145deg, #581c87 0%, #1e0536 100%)',
    photoBg: '#3b0764',
    isDark: true,
    order: 6,
  },
  {
    id: 'cyber',
    name: 'Cyber Volt',
    swatch: '#06b6d4',
    accent: '#22d3ee',
    accentDark: '#0e7490',
    text: '#ecfeff',
    subText: '#a5f3fc',
    surfaceGradient: 'linear-gradient(150deg, #164e63 0%, #083344 55%, #021720 100%)',
    surfaceBg: '#083344',
    surfaceSecondary: '#021720',
    borderColor: '#22d3ee',
    pillBg: 'linear-gradient(90deg, #06b6d4 0%, #0284c7 100%)',
    pillText: '#021720',
    tileBg: 'rgba(8, 51, 68, 0.68)',
    tileBorder: 'rgba(34, 211, 238, 0.34)',
    btnBg: 'linear-gradient(135deg, #22d3ee 0%, #06b6d4 100%)',
    btnText: '#021720',
    photoFrameBg: 'linear-gradient(145deg, #164e63 0%, #021720 100%)',
    photoBg: '#083344',
    isDark: true,
    order: 7,
  },
  {
    id: 'rose',
    name: 'Rose Titanium',
    swatch: '#f43f5e',
    accent: '#fb7185',
    accentDark: '#be123c',
    text: '#fff1f2',
    subText: '#fecdd3',
    surfaceGradient: 'linear-gradient(150deg, #881337 0%, #4c0519 55%, #24020b 100%)',
    surfaceBg: '#4c0519',
    surfaceSecondary: '#24020b',
    borderColor: '#fb7185',
    pillBg: 'linear-gradient(90deg, #f43f5e 0%, #e11d48 100%)',
    pillText: '#ffffff',
    tileBg: 'rgba(76, 5, 25, 0.68)',
    tileBorder: 'rgba(251, 113, 133, 0.34)',
    btnBg: 'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)',
    btnText: '#ffffff',
    photoFrameBg: 'linear-gradient(145deg, #881337 0%, #24020b 100%)',
    photoBg: '#4c0519',
    isDark: true,
    order: 8,
  },
];

const INITIAL_SITE_CONTENT = [
  {
    key: 'legal_privacy',
    title: 'Privacy Policy',
    intro: 'This page explains how GymSync uses the information needed to provide your account, fitness tools, gym membership, and community features.',
    sections: [
      { heading: 'Information we use', body: 'GymSync stores account details, profile preferences, workout activity, membership status, and content you choose to share in the community.' },
      { heading: 'How we use it', body: 'We use this information to operate the service, personalize fitness features, process memberships and purchases, and keep the community safe.' },
      { heading: 'Your choices', body: 'You can update your profile, manage your content, download your available account data, or request account deletion from Profile settings.' },
      { heading: 'Medical Disclaimer', body: 'GymSync provides general fitness information and a way to follow plans made by trainers; it is not a medical service; it does not diagnose, treat, or prescribe; anyone with a health condition or injury must consult their own physician before starting any exercise or diet; users are responsible for their own health decisions.' },
    ],
  },
  {
    key: 'legal_terms',
    title: 'Terms of Service',
    intro: 'By using GymSync, you agree to use the platform responsibly and provide accurate account and payment information.',
    sections: [
      { heading: 'Community conduct', body: 'Do not post abusive, misleading, illegal, or infringing content. Report material that violates the community rules.' },
      { heading: 'Fitness guidance', body: 'Workout suggestions are informational and are not a substitute for advice from a qualified health professional.' },
      { heading: 'Medical Disclaimer', body: 'GymSync provides general fitness information and a way to follow plans made by trainers; it is not a medical service; it does not diagnose, treat, or prescribe; anyone with a health condition or injury must consult their own physician before starting any exercise or diet; users are responsible for their own health decisions.' },
      { heading: 'Memberships and purchases', body: 'Gym memberships and store orders are subject to the selected provider’s availability, pricing, and approval process.' },
    ],
  },
  {
    key: 'legal_regulations',
    title: 'Government Regulations',
    intro: 'GymSync is designed to support applicable privacy, consumer-protection, and e-commerce requirements in the areas where it operates.',
    sections: [
      { heading: 'Payments', body: 'Payment records are handled through the selected payment method and are subject to its verification and approval procedures.' },
      { heading: 'Data requests', body: 'Use the Profile page to access available account controls, including data export and account deletion.' },
      { heading: 'Questions or complaints', body: 'Contact the relevant gym or use GymSync’s complaint workflow when you need help resolving a service issue.' },
      { heading: 'Medical Disclaimer', body: 'GymSync provides general fitness information and a way to follow plans made by trainers; it is not a medical service; it does not diagnose, treat, or prescribe; anyone with a health condition or injury must consult their own physician before starting any exercise or diet; users are responsible for their own health decisions.' },
    ],
  },
  {
    key: 'legal_disclaimer',
    title: 'Medical & Dietary Disclaimer',
    intro: 'Please review this mandatory safety notice carefully before using GymSync workouts, tracking, or nutritional protocols.',
    sections: [
      { heading: 'Medical Disclaimer', body: 'GymSync provides general fitness information and a way to follow plans made by trainers; it is not a medical service; it does not diagnose, treat, or prescribe; anyone with a health condition or injury must consult their own physician before starting any exercise or diet; users are responsible for their own health decisions.' },
      { heading: 'Not a Healthcare Provider', body: 'Content, workouts, and tools provided are for educational and informational purposes only and do not constitute medical, diagnostic, or dietary prescription advice. Always consult a qualified physician before beginning any new exercise or nutrition program.' },
      { heading: 'User Responsibility', body: 'Users are solely responsible for listening to their own bodies, respecting personal physical limits, and ensuring proper technique and form. Stop exercising immediately if you feel pain, dizziness, or shortness of breath.' },
    ],
  },
  {
    key: 'master_options',
    title: 'Platform Master Options',
    intro: 'Dynamic onboarding & fitness options managed from Admin.',
    metadata: { ...DEFAULT_MASTER_OPTIONS },
  },
  {
    key: 'form_schemas',
    title: 'Dynamic Form Schemas',
    intro: 'Reusable form definitions managed from Admin.',
    metadata: {
      equipment_form: [
        { name: 'name', label: 'Machine / Equipment Name', type: 'text', required: true, placeholder: 'e.g., Squat Rack, Treadmill' },
        { name: 'category', label: 'Category', type: 'select', optionKey: 'gymEquipmentCategories', defaultValue: 'Strength Machine' },
        { name: 'quantity', label: 'Quantity', type: 'number', min: 1, defaultValue: 1 },
        { name: 'status', label: 'Status', type: 'select', optionKey: 'gymEquipmentStatuses', defaultValue: 'Available' },
        { name: 'notes', label: 'Notes (Optional)', type: 'textarea', rows: 2, placeholder: 'Brand, weight range, or maintenance notes...' },
      ],
    },
  },
  {
    key: 'certificate_template',
    title: 'Official Achievement Certificate Template',
    intro: 'Certificate copy and branding strings.',
    metadata: {
      brandHeader: 'GYMSYNC  •  OFFICIAL ACHIEVEMENT',
      headingTitle: 'CERTIFICATE OF COMPLETION',
      certifyLabel: 'THIS CERTIFIES THAT',
      completionLine: 'has successfully completed the program',
      footerText: 'Verified by GymSync Fitness Platform',
    },
  },
  {
    key: 'system_contacts',
    title: 'System Contacts',
    intro: 'Configurable contact card metadata for GymSync assistant.',
    metadata: {
      contacts: [{ id: 'gymsync_ai', name: 'GymSync AI', role: 'Coach, Nutrition & Gym Support', avatar: '⚡', isSystem: true, isPremium: true, persona: 'unified' }],
    },
  },
];

const INITIAL_ROLE_CONFIGS = [
  {
    role: 'Admin',
    navigation: [
      { id: 'overview', label: 'System Metrics', icon: 'BarChart2' },
      { id: 'users', label: 'User & Role Management', icon: 'Users' },
      { id: 'instructor_tasks', label: 'Instructor Tasks', icon: 'CheckSquare' },
      { id: 'gyms', label: 'Gym Facility Approvals', icon: 'Building' },
      { id: 'store_oversight', label: 'Store & Product Oversight', icon: 'ShoppingBag' },
      { id: 'suggestions', label: 'Discover & Ads Spotlight', icon: 'Sparkles' },
      { id: 'moderation', label: 'Post Moderation', icon: 'ShieldAlert' },
      { id: 'complaints', label: 'Complaints Queue', icon: 'MessageSquare' },
      { id: 'payments', label: 'Payment Verifications', icon: 'CreditCard' },
      { id: 'broadcast', label: 'Subscriber Broadcast', icon: 'Megaphone' },
      { id: 'audit', label: 'Senior Audit Logs', icon: 'FileText' },
    ],
    permissions: {
      dashboard: ['view_admin'],
      admin_tools: ['view_kpis', 'manage_users', 'approve_gyms', 'moderate_complaints', 'verify_payments', 'view_audit_logs'],
      exercises: ['view', 'manage_if_authorized'],
      profile: ['view_own', 'edit_own'],
    },
  },
  {
    role: 'SuperAdmin',
    navigation: [
      { id: 'overview', label: 'System Metrics', icon: 'BarChart2' },
      { id: 'users', label: 'User & Role Management', icon: 'Users' },
      { id: 'instructor_tasks', label: 'Instructor Tasks', icon: 'CheckSquare' },
      { id: 'gyms', label: 'Gym Facility Approvals', icon: 'Building' },
      { id: 'store_oversight', label: 'Store & Product Oversight', icon: 'ShoppingBag' },
      { id: 'suggestions', label: 'Discover & Ads Spotlight', icon: 'Sparkles' },
      { id: 'moderation', label: 'Post Moderation', icon: 'ShieldAlert' },
      { id: 'complaints', label: 'Complaints Queue', icon: 'MessageSquare' },
      { id: 'payments', label: 'Payment Verifications', icon: 'CreditCard' },
      { id: 'broadcast', label: 'Subscriber Broadcast', icon: 'Megaphone' },
      { id: 'audit', label: 'Senior Audit Logs', icon: 'FileText' },
    ],
    permissions: {
      dashboard: ['view_superadmin'],
      admin_tools: ['view_kpis', 'manage_users', 'manage_roles', 'approve_gyms', 'moderate_complaints', 'verify_payments', 'view_audit_logs', 'system_config'],
      exercises: ['view', 'manage_if_authorized'],
      profile: ['view_own', 'edit_own'],
    },
  },
  {
    role: 'ComplaintModerator',
    navigation: [
      { id: 'overview', label: 'Moderation Metrics', icon: 'BarChart2' },
      { id: 'moderation', label: 'Post Moderation', icon: 'ShieldAlert' },
      { id: 'complaints', label: 'Complaints Queue', icon: 'MessageSquare' },
    ],
    permissions: {
      dashboard: ['view_moderator'],
      complaint_moderation: ['view_queue', 'assign', 'resolve', 'delete_flagged_content'],
      profile: ['view_own', 'edit_own'],
    },
  },
  {
    role: 'GymOwner',
    navigation: [
      { id: 'overview', label: 'Facility Dashboard', icon: 'Activity' },
      { id: 'branches', label: 'My Gyms / Branches', icon: 'Building' },
      { id: 'members', label: 'Members & Payments', icon: 'CreditCard' },
      { id: 'attendance', label: 'Attendance Check-In', icon: 'Clock' },
      { id: 'plans', label: 'Member Plans', icon: 'FileText' },
      { id: 'tours', label: 'Tour Requests', icon: 'Calendar' },
      { id: 'trainers', label: 'Gym Trainers', icon: 'Users' },
      { id: 'settings', label: 'Facility Info & Settings', icon: 'Edit' },
      { id: 'equipment', label: 'Equipment Inventory', icon: 'Dumbbell' },
      { id: 'offers', label: 'My Offers', icon: 'DollarSign' },
    ],
    permissions: {
      dashboard: ['view_gym_owner'],
      gym_management: ['register_facility', 'edit_facility', 'view_members', 'manage_members', 'check_in_out', 'manage_trainers', 'stats'],
      social: ['view_feed', 'create_post', 'edit_own_post', 'delete_own_post', 'like', 'comment', 'chat'],
      complaints: ['submit', 'view_gym_support'],
      profile: ['view_own', 'edit_own'],
    },
  },
  {
    role: 'GymTrainer',
    navigation: [
      { id: 'overview', label: 'Trainer Overview', icon: 'Activity' },
      { id: 'members', label: 'Assigned Trainees', icon: 'Users' },
      { id: 'attendance', label: 'Daily Attendance', icon: 'Clock' },
      { id: 'exercises', label: 'Manage Exercises', icon: 'Dumbbell' },
      { id: 'plans', label: 'Programs & Plans', icon: 'Calendar' },
      { id: 'diets', label: 'Diet Plan Assignment', icon: 'Utensils' },
      { id: 'chat', label: 'Trainee Messages', icon: 'MessageSquare' },
    ],
    permissions: {
      dashboard: ['view_trainer'],
      trainees: ['view_assigned', 'assign_workout_plan', 'assign_diet_plan', 'track_progress', 'chat'],
      exercises: ['view_library'],
      profile: ['view_own', 'edit_own'],
    },
  },
  {
    role: 'FitnessInstructor',
    navigation: [
      { id: 'overview', label: 'Instructor Overview', icon: 'Activity' },
      { id: 'exercises', label: 'Exercise Library Management', icon: 'Dumbbell' },
      { id: 'programs', label: 'Workout Programs', icon: 'Calendar' },
      { id: 'diet', label: 'Diet Plans', icon: 'Utensils' },
      { id: 'articles', label: 'Educational Articles', icon: 'FileText' },
      { id: 'requests', label: 'Admin Requests', icon: 'MessageSquare' },
    ],
    permissions: {
      dashboard: ['view_instructor'],
      exercises: ['create', 'edit', 'delete', 'manage_ai_detectors'],
      workout_programs: ['create', 'edit', 'delete'],
      diet_plans: ['create', 'edit', 'delete'],
      articles: ['create', 'edit', 'delete'],
      requests: ['view', 'respond'],
      profile: ['view_own', 'edit_own'],
    },
  },
  {
    role: 'StoreManager',
    navigation: [
      { id: 'overview', label: 'Store Overview', icon: 'BarChart2' },
      { id: 'products', label: 'Product Inventory', icon: 'Package' },
      { id: 'orders', label: 'Order Processing', icon: 'ShoppingCart' },
    ],
    permissions: {
      dashboard: ['view_store_manager'],
      store_management: ['create_product', 'edit_product', 'delete_product', 'manage_inventory', 'view_all_orders', 'verify_payments'],
      profile: ['view_own', 'edit_own'],
    },
  },
  {
    role: 'User',
    navigation: [
      { id: 'overview', label: 'Fitness Overview', icon: 'Activity' },
      { id: 'membership', label: 'Gym Membership', icon: 'Building' },
      { id: 'history', label: 'Workout History', icon: 'Calendar' },
      { id: 'complaints', label: 'Support & Complaints', icon: 'HelpCircle' },
    ],
    permissions: {
      dashboard: ['view_trainee'],
      workout: ['player', 'ai_trainer', 'pushup_ai', 'running_gps', 'history'],
      exercises: ['view'],
      gyms: ['discover', 'join', 'view_membership', 'view_attendance'],
      social: ['view_feed', 'create_post', 'edit_own_post', 'delete_own_post', 'like', 'comment', 'friend_request', 'chat'],
      store: ['browse', 'cart', 'checkout', 'purchase', 'view_own_orders'],
      complaints: ['submit', 'view_own'],
      profile: ['view_own', 'edit_own', 'health_bio_privacy', 'hide_height_weight'],
    },
  },
  {
    role: 'Guest',
    navigation: [],
    permissions: {
      landing: ['view'],
      auth: ['login', 'register'],
      exercises: ['view_public'],
      gyms: ['view_public'],
      profile: ['view_public'],
    },
  },
];

export async function seedDefaultAppConfigsIfMissing() {
  try {
    await Promise.all([
      CardTheme.bulkWrite(INITIAL_CARD_THEMES.map((theme) => ({
        updateOne: { filter: { id: theme.id }, update: { $setOnInsert: theme }, upsert: true },
      })), { ordered: false }),
      SiteContent.bulkWrite(INITIAL_SITE_CONTENT.map((doc) => ({
        updateOne: { filter: { key: doc.key }, update: { $setOnInsert: doc }, upsert: true },
      })), { ordered: false }),
      RoleConfig.bulkWrite(INITIAL_ROLE_CONFIGS.map((config) => ({
        updateOne: { filter: { role: config.role }, update: { $setOnInsert: config }, upsert: true },
      })), { ordered: false }),
    ]);
  } catch (err) {
    console.warn('AppConfig seed skipped:', err.message);
  }
}

export const getBootstrapConfig = async (req, res) => {
  try {
    await seedDefaultAppConfigsIfMissing();
    const [cardThemes, masterDoc, certDoc, formSchemasDoc, systemContactsDoc, roleDocs] = await Promise.all([
      CardTheme.find({ isActive: true }).sort({ order: 1, name: 1 }).lean(),
      SiteContent.findOne({ key: 'master_options' }).lean(),
      SiteContent.findOne({ key: 'certificate_template' }).lean(),
      SiteContent.findOne({ key: 'form_schemas' }).lean(),
      SiteContent.findOne({ key: 'system_contacts' }).lean(),
      RoleConfig.find({ isActive: true }).lean(),
    ]);

    const roleConfigs = {};
    for (const doc of roleDocs) {
      roleConfigs[doc.role] = {
        navigation: doc.navigation || [],
        permissions: doc.permissions || {},
      };
    }

    res.json({
      cardThemes,
      masterOptions: { ...DEFAULT_MASTER_OPTIONS, ...(masterDoc?.metadata || {}) },
      formSchemas: formSchemasDoc?.metadata || {},
      systemContacts: systemContactsDoc?.metadata?.contacts || [{ id: 'gymsync_ai', name: 'GymSync AI', role: 'Coach, Nutrition & Gym Support', avatar: '⚡', isSystem: true, isPremium: true, persona: 'unified' }],
      certificateTemplate: certDoc?.metadata || {},
      roleConfigs,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load app config', error: err.message });
  }
};

export const getCardThemes = async (req, res) => {
  try {
    await seedDefaultAppConfigsIfMissing();
    const themes = await CardTheme.find({ isActive: true }).sort({ order: 1, name: 1 }).lean();
    res.json(themes);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load card themes', error: err.message });
  }
};

export const upsertCardTheme = async (req, res) => {
  try {
    const id = req.params.id || req.body.id;
    if (!id) return res.status(400).json({ message: 'Theme id is required' });
    const theme = await CardTheme.findOneAndUpdate(
      { id },
      { ...req.body, id },
      { new: true, upsert: true, runValidators: true }
    ).lean();
    res.json(theme);
  } catch (err) {
    res.status(500).json({ message: 'Failed to save card theme', error: err.message });
  }
};

export const deleteCardTheme = async (req, res) => {
  try {
    const deleted = await CardTheme.findOneAndDelete({ id: req.params.id });
    if (!deleted) return res.status(404).json({ message: 'Theme not found' });
    res.json({ message: 'Theme deleted', id: req.params.id });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete card theme', error: err.message });
  }
};

export const getSiteContent = async (req, res) => {
  try {
    await seedDefaultAppConfigsIfMissing();
    const doc = await SiteContent.findOne({ key: req.params.key }).lean();
    if (!doc) return res.status(404).json({ message: 'Content not found' });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load site content', error: err.message });
  }
};

export const upsertSiteContent = async (req, res) => {
  try {
    const { key } = req.params;
    const doc = await SiteContent.findOneAndUpdate(
      { key },
      {
        key,
        title: req.body.title,
        intro: req.body.intro,
        sections: req.body.sections,
        metadata: req.body.metadata,
        updatedBy: req.user?.name || 'admin',
      },
      { new: true, upsert: true, runValidators: true }
    ).lean();
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: 'Failed to save site content', error: err.message });
  }
};

export const getRoleConfigs = async (req, res) => {
  try {
    await seedDefaultAppConfigsIfMissing();
    const docs = await RoleConfig.find({ isActive: true }).lean();
    res.json(docs);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load role configs', error: err.message });
  }
};

export const upsertRoleConfig = async (req, res) => {
  try {
    const { role } = req.params;
    const doc = await RoleConfig.findOneAndUpdate(
      { role },
      {
        role,
        navigation: req.body.navigation,
        permissions: req.body.permissions,
        isActive: req.body.isActive !== undefined ? req.body.isActive : true,
      },
      { new: true, upsert: true, runValidators: true }
    ).lean();
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: 'Failed to save role config', error: err.message });
  }
};
