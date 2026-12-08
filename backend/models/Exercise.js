import mongoose from 'mongoose';

const exerciseSchema = new mongoose.Schema({
  exerciseId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  name: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Full Body', 'Other'],
    default: 'Chest'
  },
  targetMuscles: [{
    type: String
  }],
  equipmentRequired: {
    type: String,
    default: 'Bodyweight'
  },
  difficulty: {
    type: String,
    enum: ['Beginner', 'Intermediate', 'Advanced'],
    default: 'Beginner'
  },
  defaultSets: {
    type: Number,
    default: 3
  },
  defaultReps: {
    type: Number,
    default: 10
  },
  defaultDuration: {
    type: Number,
    default: 0
  },
  instructions: {
    type: String,
    default: ''
  },
  fitnessPaths: [{
    type: String
  }],
  medicalAvoidIf: [{
    type: String
  }],
  jointPainAvoidIf: [{
    type: String
  }],
  mediaUrl: {
    type: String,
    default: ''
  },
  thumbnailUrl: {
    type: String,
    default: ''
  },
  videoUrl: {
    type: String,
    default: ''
  },
  gifUrl: {
    type: String,
    default: ''
  },
  description: {
    type: String,
    default: ''
  },
  targetGender: {
    type: String,
    enum: ['All', 'Female', 'Male'],
    default: 'All',
    index: true
  },
  isHomeWorkout: {
    type: Boolean,
    default: false,
    index: true
  },
  primaryBenefits: [{
    type: String
  }],
  aliases: [{
    type: String
  }],
  tags: [{
    type: String
  }],
  primaryMuscle: {
    type: String,
    default: ''
  },
  movementPatterns: [{
    type: String
  }],
  movementPattern: {
    type: String,
    default: ''
  },
  forceType: {
    type: String,
    enum: ['Push', 'Pull', 'Static', 'Dynamic', 'Isometric', 'Compound', 'Hinge', 'Squat', 'Lunge', 'Rotation', 'Carry', 'Other', ''],
    default: 'Dynamic'
  },
  jointsInvolved: [{
    type: String
  }],
  trainingGoals: [{
    type: String
  }],
  trainingQualities: [{
    type: String
  }],
  sportTags: [{
    type: String
  }],
  secondaryMuscles: [{
    type: String
  }],
  experienceLevels: [{
    type: String,
    enum: ['Beginner', 'Intermediate', 'Advanced']
  }],
  primaryPurpose: {
    type: String,
    default: ''
  },
  secondaryPurpose: {
    type: String,
    default: ''
  },
  recommendedFor: [{
    type: String
  }],
  notRecommendedFor: [{
    type: String
  }],
  contraindications: [{
    type: String
  }],
  precautions: [{
    type: String
  }],
  safetyNotes: [{
    type: String
  }],
  commonMistakes: [{
    type: String
  }],
  regressions: [{
    type: String
  }],
  easierVariation: [{
    type: String
  }],
  progressions: [{
    type: String
  }],
  harderVariation: [{
    type: String
  }],
  alternatives: [{
    type: String
  }],
  alternativeExercise: [{
    type: String
  }],
  coachingCues: [{
    type: String
  }],
  formCues: [{
    type: String
  }],
  breathing: {
    type: String,
    default: ''
  },
  breathingPattern: {
    type: String,
    default: ''
  },
  setup: {
    type: String,
    default: ''
  },
  executionSteps: [{
    type: String
  }],
  programming: {
    repRange: {
      min: { type: Number, default: 6 },
      max: { type: Number, default: 12 }
    },
    setRange: {
      min: { type: Number, default: 3 },
      max: { type: Number, default: 4 }
    },
    restSeconds: { type: Number, default: 60 },
    tempo: { type: String, default: '2-0-2' },
    recommendedRPE: { type: Number, default: 8 },
    beginnerPrescription: {
      sets: { type: Number, default: 3 },
      reps: { type: String, default: '10-12' },
      rest: { type: Number, default: 60 },
      notes: { type: String, default: '' }
    },
    intermediatePrescription: {
      sets: { type: Number, default: 3 },
      reps: { type: String, default: '8-10' },
      rest: { type: Number, default: 60 },
      notes: { type: String, default: '' }
    },
    advancedPrescription: {
      sets: { type: Number, default: 4 },
      reps: { type: String, default: '6-8' },
      rest: { type: Number, default: 90 },
      notes: { type: String, default: '' }
    }
  },
  calorieEstimation: {
    metValue: { type: Number, default: 5.0 },
    intensity: {
      type: String,
      enum: ['low', 'moderate', 'high', 'vigorous'],
      default: 'moderate'
    },
    estimatedKcalPerMinute: { type: Number, default: 6.0 }
  },
  aiGeneratedMetadata: {
    type: Boolean,
    default: false
  },
  instructorApproved: {
    type: Boolean,
    default: true
  },
  reviewStatus: {
    type: String,
    enum: ['draft', 'approved', 'flagged'],
    default: 'approved'
  },
  status: {
    type: String,
    enum: ['active', 'archived'],
    default: 'active',
    index: true
  },
  isAiTrackable: {
    type: Boolean,
    default: false
  },
  aiDetection: {
    enabled: { type: Boolean, default: false },
    detectorId: { type: String, default: null },
    detectorVersion: { type: String, default: null }
  },
  createdBy: {
    type: String,
    default: 'System'
  },
  createdById: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  authorRole: {
    type: String,
    default: 'FitnessInstructor'
  },
  updatedBy: {
    type: String,
    default: 'System'
  }
}, { timestamps: true });

// Compound indexes for high-frequency catalogue and AI retrieval filters
exerciseSchema.index({ status: 1, _id: -1 });
exerciseSchema.index({ status: 1, category: 1, _id: -1 });
exerciseSchema.index({ status: 1, category: 1 });
exerciseSchema.index({ status: 1, targetMuscles: 1 });
exerciseSchema.index({ status: 1, sportTags: 1 });
exerciseSchema.index({ status: 1, equipmentRequired: 1 });
exerciseSchema.index({ name: 1, status: 1 });

// Ensure bidirectional synchronization of synonymous fields
exerciseSchema.pre('save', function() {
  if (!this.primaryMuscle && Array.isArray(this.targetMuscles) && this.targetMuscles.length > 0) {
    this.primaryMuscle = this.targetMuscles[0];
  } else if (this.primaryMuscle && (!Array.isArray(this.targetMuscles) || this.targetMuscles.length === 0)) {
    this.targetMuscles = [this.primaryMuscle];
  }

  if (!this.movementPattern && Array.isArray(this.movementPatterns) && this.movementPatterns.length > 0) {
    this.movementPattern = this.movementPatterns[0];
  } else if (this.movementPattern && (!Array.isArray(this.movementPatterns) || this.movementPatterns.length === 0)) {
    this.movementPatterns = [this.movementPattern];
  }

  if ((!this.easierVariation || this.easierVariation.length === 0) && Array.isArray(this.regressions) && this.regressions.length > 0) {
    this.easierVariation = this.regressions;
  } else if ((!this.regressions || this.regressions.length === 0) && Array.isArray(this.easierVariation) && this.easierVariation.length > 0) {
    this.regressions = this.easierVariation;
  }

  if ((!this.harderVariation || this.harderVariation.length === 0) && Array.isArray(this.progressions) && this.progressions.length > 0) {
    this.harderVariation = this.progressions;
  } else if ((!this.progressions || this.progressions.length === 0) && Array.isArray(this.harderVariation) && this.harderVariation.length > 0) {
    this.progressions = this.harderVariation;
  }

  if ((!this.alternativeExercise || this.alternativeExercise.length === 0) && Array.isArray(this.alternatives) && this.alternatives.length > 0) {
    this.alternativeExercise = this.alternatives;
  } else if ((!this.alternatives || this.alternatives.length === 0) && Array.isArray(this.alternativeExercise) && this.alternativeExercise.length > 0) {
    this.alternatives = this.alternativeExercise;
  }

  if ((!this.formCues || this.formCues.length === 0) && Array.isArray(this.coachingCues) && this.coachingCues.length > 0) {
    this.formCues = this.coachingCues;
  } else if ((!this.coachingCues || this.coachingCues.length === 0) && Array.isArray(this.formCues) && this.formCues.length > 0) {
    this.coachingCues = this.formCues;
  }

  if ((!this.safetyNotes || this.safetyNotes.length === 0) && Array.isArray(this.precautions) && this.precautions.length > 0) {
    this.safetyNotes = this.precautions;
  } else if ((!this.precautions || this.precautions.length === 0) && Array.isArray(this.safetyNotes) && this.safetyNotes.length > 0) {
    this.precautions = this.safetyNotes;
  }

  if (!this.breathingPattern && this.breathing) {
    this.breathingPattern = this.breathing;
  } else if (this.breathingPattern && !this.breathing) {
    this.breathing = this.breathingPattern;
  }
});

export default mongoose.model('Exercise', exerciseSchema);

