// Default content used only by the explicit seed script. Runtime GET handlers query MongoDB.
export const INITIAL_ARTICLES = [
  {
    title: '5 Essential Rules for Progressive Overload',
    content: 'Progressive overload involves gradually increasing the weight, frequency, or number of repetitions in your strength training routine. This challenges your body and allows your musculoskeletal system to get stronger.',
    author: 'Fitness Instructor',
    authorRole: 'FitnessInstructor',
    category: 'Hypertrophy',
    readTime: '4 min',
    tags: ['Hypertrophy', 'Strength', 'Basics'],
    topics: ['Progressive Overload', 'Strength Progression'],
    relatedExerciseIds: ['bench-press', 'barbell-squat'],
    excerpt: 'Progressive overload involves gradually increasing weight, frequency, or repetitions in your routine to trigger continued musculoskeletal adaptation.',
    status: 'published'
  },
  {
    title: 'Optimizing Post-Workout Protein Synthesis',
    content: 'Consuming high-quality protein within 2 hours after your workout delivers the essential amino acids required to rebuild and repair muscle fibers damaged during intense exercise.',
    author: 'Fitness Instructor',
    authorRole: 'FitnessInstructor',
    category: 'Nutrition',
    readTime: '6 min',
    tags: ['Nutrition', 'Protein', 'Recovery'],
    topics: ['Protein Timing', 'Muscle Recovery'],
    excerpt: 'Consuming high-quality protein post-workout delivers essential amino acids required to rebuild and repair muscle fibers damaged during intense exercise.',
    status: 'published'
  },
  {
    title: 'Deadlift Biomechanics: Neutral Spine & Hip Hinge Masterclass',
    content: 'Lumbar flexion during heavy deadlifts increases shear stress on spinal discs. To prevent lower back rounding, engage lats to brace the thoracic spine, maintain intra-abdominal pressure via the Valsalva maneuver, and drive through the floor with your midfoot while wedging hips close to the barbell.',
    author: 'Fitness Instructor',
    authorRole: 'FitnessInstructor',
    category: 'Technique',
    readTime: '5 min',
    tags: ['Deadlift', 'Biomechanics', 'Back Safety', 'Technique'],
    topics: ['Deadlift Form', 'Spinal Mechanics', 'Injury Prevention'],
    relatedExerciseIds: ['barbell-deadlift', 'romanian-deadlift'],
    relatedGoals: ['Strength', 'Powerlifting'],
    excerpt: 'Master spinal alignment, intra-abdominal pressure, and hip hinge kinematics to eliminate lumbar shear stress during heavy deadlifts.',
    status: 'published'
  }
];

export const INITIAL_PLANS = [
  {
    title: '4-Week Hypertrophy Mass Split',
    type: 'Workout',
    category: 'Muscle Building',
    goal: 'Hypertrophy',
    difficulty: 'Intermediate',
    durationWeeks: 4,
    daysPerWeek: 4,
    targetAudience: 'Intermediate lifters wanting muscle mass',
    sportTags: ['Bodybuilding', 'Strength'],
    equipmentRequired: ['Barbell', 'Dumbbells', 'Cables'],
    status: 'published',
    version: 1,
    description: '4-day upper/lower hypertrophy program focusing on mechanical tension and progressive overload.',
    createdBy: 'Fitness Instructor',
    weeks: [
      {
        weekNumber: 1,
        focus: 'Base Hypertrophy Accumulation',
        days: [
          {
            dayNumber: 1,
            title: 'Upper Body Power & Tension',
            focus: 'Chest, Back, Shoulders',
            warmup: [{ text: 'Shoulder dislocates & band pull-aparts', duration: 5 }],
            exercises: [
              { exerciseId: 'bench-press', name: 'Barbell Bench Press', order: 1, sets: 4, reps: '8-10', restSeconds: 90, rpe: 8, intensity: 'High', notes: 'Touch mid-sternum, control descent' },
              { exerciseId: 'bent-over-row', name: 'Bent Over Barbell Row', order: 2, sets: 4, reps: '8-10', restSeconds: 90, rpe: 8, intensity: 'High', notes: 'Hinge at hips, pull elbows back' },
              { exerciseId: 'overhead-press', name: 'Standing Overhead Press', order: 3, sets: 3, reps: '10-12', restSeconds: 60, rpe: 7, intensity: 'Moderate', notes: 'Keep core tight' }
            ],
            cooldown: [{ text: 'Pec stretch & lat hang', duration: 5 }],
            notes: 'Rest 90s on heavy compounds'
          },
          {
            dayNumber: 2,
            title: 'Lower Body Strength',
            focus: 'Quads, Hamstrings, Calves',
            warmup: [{ text: 'Hip flexor stretch & bodyweight squats', duration: 5 }],
            exercises: [
              { exerciseId: 'barbell-squat', name: 'Barbell Back Squat', order: 1, sets: 4, reps: '8', restSeconds: 120, rpe: 8, intensity: 'High', notes: 'Break at knees and hips together' },
              { exerciseId: 'romanian-deadlift', name: 'Romanian Deadlift', order: 2, sets: 3, reps: '10', restSeconds: 90, rpe: 7, intensity: 'Moderate', notes: 'Feel deep hamstring stretch' }
            ],
            cooldown: [{ text: 'Hamstring & quad stretch', duration: 5 }],
            notes: 'Ensure proper foot tripod'
          }
        ]
      }
    ]
  },
  {
    title: 'High-Protein Clean Bulk Plan',
    type: 'Diet',
    category: 'Muscle Gain',
    goal: 'Muscle Gain',
    calories: 2800,
    protein: 200,
    carbs: 320,
    fat: 75,
    dietaryType: 'High-Protein',
    status: 'published',
    version: 1,
    description: 'Nutrient-dense macro distribution targeting 2,800 kcal with 200g protein for lean hypertrophy.',
    createdBy: 'Fitness Instructor',
    meals: [
      {
        mealType: 'Breakfast',
        name: 'Power Oatmeal & Eggs',
        timing: '08:00 AM',
        foodItems: [
          { name: 'Rolled Oats', quantity: 100, unit: 'g', calories: 380, protein: 13, carbs: 68, fat: 7 },
          { name: 'Whole Eggs', quantity: 3, unit: 'items', calories: 215, protein: 18, carbs: 2, fat: 15 },
          { name: 'Whey Protein Scoop', quantity: 30, unit: 'g', calories: 120, protein: 24, carbs: 2, fat: 1.5 }
        ],
        substitutions: ['Egg whites instead of whole eggs', 'Greek yogurt instead of whey']
      },
      {
        mealType: 'Lunch',
        name: 'Grilled Chicken, Jasmine Rice & Veggies',
        timing: '01:00 PM',
        foodItems: [
          { name: 'Chicken Breast', quantity: 200, unit: 'g', calories: 330, protein: 62, carbs: 0, fat: 7 },
          { name: 'Cooked Jasmine Rice', quantity: 250, unit: 'g', calories: 325, protein: 6, carbs: 70, fat: 1 },
          { name: 'Olive Oil Drizzle', quantity: 10, unit: 'ml', calories: 88, protein: 0, carbs: 0, fat: 10 }
        ],
        substitutions: ['Lean ground beef', 'Sweet potatoes instead of rice']
      },
      {
        mealType: 'Dinner',
        name: 'Salmon & Steamed Potatoes',
        timing: '07:30 PM',
        foodItems: [
          { name: 'Atlantic Salmon Fillet', quantity: 180, unit: 'g', calories: 370, protein: 36, carbs: 0, fat: 23 },
          { name: 'Boiled Potatoes', quantity: 250, unit: 'g', calories: 215, protein: 5, carbs: 48, fat: 0.2 }
        ],
        substitutions: ['Tilapia + avocado', 'Quinoa instead of potatoes']
      }
    ]
  }
];
