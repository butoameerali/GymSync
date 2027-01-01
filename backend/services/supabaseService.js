import { supabase, isSupabaseConfigured } from '../config/supabase.js';
import Post from '../models/Post.js';
import Exercise from '../models/Exercise.js';
import User from '../models/User.js';
import { safeRegex, safeExactRegex, isValidObjectId } from '../utils/validation.js';

/**
 * Supabase Data Service
 * Centralized service layer managing heavy data (posts, exercises, user profiles, workout records)
 * with graceful fallback to MongoDB when Supabase credentials are not configured or offline.
 */

// ==============================================================================
// 1. POSTS SERVICE
// ==============================================================================

export const fetchAllPosts = async () => {
  let mongoPosts = [];
  try {
    mongoPosts = await Post.find({ isModerated: { $ne: true } })
      .populate('author', 'name role')
      .sort({ createdAt: -1 })
      .lean();
  } catch (e) {
    console.warn('MongoDB fetchAllPosts error:', e.message);
    mongoPosts = [];
  }

  if (isSupabaseConfigured() && supabase) {
    try {
      const supabaseFetch = supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false });
      const { data, error } = await Promise.race([
        supabaseFetch,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase posts timeout (2500ms)')), 2500))
      ]);

      if (!error && Array.isArray(data)) {
        const existingMongoIds = new Set(mongoPosts.map(p => String(p._id)));
        
        for (const p of data) {
          if (p.is_moderated) continue;
          const matchesExisting = (p.mongo_id && existingMongoIds.has(String(p.mongo_id))) ||
                                  existingMongoIds.has(String(p.id));
          if (!matchesExisting) {
            // Also backfill this Supabase post into MongoDB if it's missing from Mongo
            try {
              const newMongoDoc = await Post.create({
                authorName: p.author_name || 'User',
                authorRole: p.author_role || 'User',
                content: p.content || '',
                mediaUrl: p.media_url || '',
                likes: p.likes || [],
                comments: p.comments || [],
                gymId: p.gym_id || null,
                gymName: p.gym_name || '',
                isGymPost: Boolean(p.is_gym_post || p.gym_id),
                postType: p.post_type || 'announcement',
                createdAt: p.created_at ? new Date(p.created_at) : new Date(),
                updatedAt: p.updated_at ? new Date(p.updated_at) : new Date()
              });
              // Update the Supabase record with its new mongo_id
              await supabase
                .from('posts')
                .update({ mongo_id: String(newMongoDoc._id) })
                .eq('id', p.id);

              mongoPosts.push(newMongoDoc.toObject());
              existingMongoIds.add(String(newMongoDoc._id));
            } catch (syncErr) {
              // If MongoDB creation fails, still include it in memory for the response
              mongoPosts.push({
                _id: p.mongo_id || p.id,
                supabaseId: p.id,
                author: p.author_id,
                authorName: p.author_name,
                authorRole: p.author_role,
                content: p.content,
                mediaUrl: p.media_url,
                likes: p.likes || [],
                comments: p.comments || [],
                gymId: p.gym_id || null,
                gymName: p.gym_name || '',
                isGymPost: Boolean(p.is_gym_post || p.gym_id),
                postType: p.post_type || 'announcement',
                reportCount: p.report_count || 0,
                approvalStatus: p.approval_status || 'published',
                commentRestriction: p.comment_restriction || 'SubscribersOnly',
                createdAt: p.created_at,
                updatedAt: p.updated_at
              });
            }
          }
        }
      }
    } catch (err) {
      console.warn(`[Supabase fetchAllPosts Error]: ${err.message}.`);
    }
  }

  // Sort all posts with newest first
  mongoPosts.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return mongoPosts;
};

export const insertPost = async ({
  authorId,
  authorName,
  authorRole,
  title,
  tags,
  locationTag,
  content,
  mediaUrl,
  gymId,
  gymName,
  isGymPost,
  postType,
  eventStart,
  eventEnd,
  eventLocation,
  eventStatus
}) => {
  const normalizedTags = Array.isArray(tags)
    ? tags.map(t => String(t).trim()).filter(Boolean)
    : (typeof tags === 'string' ? tags.split(',').map(t => t.trim()).filter(Boolean) : []);

  // Always save to MongoDB (authoritative primary store)
  const post = new Post({
    author: authorId,
    authorName: authorName || 'User',
    authorRole: authorRole || 'User',
    gymId: gymId || null,
    gymName: gymName || '',
    isGymPost: Boolean(isGymPost || gymId),
    postType: postType || 'announcement',
    title: title ? String(title).trim() : '',
    tags: normalizedTags,
    locationTag: locationTag ? String(locationTag).trim() : '',
    content: content || '',
    mediaUrl: mediaUrl || '',
    eventStart: eventStart ? new Date(eventStart) : null,
    eventEnd: eventEnd ? new Date(eventEnd) : null,
    eventLocation: eventLocation ? String(eventLocation).trim() : '',
    eventStatus: eventStatus === 'ended' ? 'ended' : 'active',
    likes: [],
    comments: []
  });
  const savedPost = await post.save();

  // Mirror to Supabase if configured
  if (isSupabaseConfigured() && supabase) {
    try {
      await supabase
        .from('posts')
        .insert([{
          mongo_id: String(savedPost._id),
          author_id: String(authorId),
          author_name: authorName || 'User',
          author_role: authorRole || 'User',
          gym_id: gymId ? String(gymId) : null,
          gym_name: gymName || '',
          is_gym_post: Boolean(isGymPost || gymId),
          post_type: postType || 'announcement',
          content: content || '',
          media_url: mediaUrl || '',
          likes: [],
          comments: []
        }]);
    } catch (err) {
      console.warn(`[Supabase insertPost Mirror Warning]: ${err.message}`);
    }
  }

  return savedPost;
};

const mirrorPostFieldsToSupabase = (postId, fields) => {
  if (!isSupabaseConfigured() || !supabase) return;
  supabase
    .from('posts')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .or(`id.eq.${postId},mongo_id.eq.${postId}`)
    .then(({ error }) => {
      if (error) console.warn(`[Supabase background mirror Error]: ${error.message}`);
    })
    .catch((err) => {
      console.warn(`[Supabase background mirror Error]: ${err.message}`);
    });
};

export const updatePostLikes = async (postId, userName) => {
  let updatedLikes = null;
  let authorName = null;

  // MongoDB Atomic Update
  if (isValidObjectId(postId)) {
    try {
      const existing = await Post.findById(postId).select('likes authorName').lean();
      if (existing) {
        authorName = existing.authorName || null;
        const isLiked = (existing.likes || []).includes(userName);
        const updateOp = isLiked
          ? { $pull: { likes: userName } }
          : { $addToSet: { likes: userName } };

        const updated = await Post.findByIdAndUpdate(postId, updateOp, { new: true, runValidators: false }).select('likes').lean();
        if (updated) updatedLikes = updated.likes;
      }
    } catch (mErr) {
      console.warn('MongoDB updatePostLikes warning:', mErr.message);
    }
  }

  // Dual-mirror to Supabase (non-blocking when MongoDB already succeeded)
  if (updatedLikes !== null) {
    mirrorPostFieldsToSupabase(postId, { likes: updatedLikes });
    return { likes: updatedLikes, authorName };
  }

  if (isSupabaseConfigured() && supabase) {
    try {
      const { data: post, error: fetchErr } = await supabase
        .from('posts')
        .select('likes, author_name')
        .or(`id.eq.${postId},mongo_id.eq.${postId}`)
        .single();

      if (!fetchErr && post) {
        authorName = post.author_name || null;
        let currentLikes = post.likes || [];
        const isLiked = currentLikes.includes(userName);
        const nextLikes = isLiked
          ? currentLikes.filter(u => u !== userName)
          : [...currentLikes, userName];

        const { error: updateErr } = await supabase
          .from('posts')
          .update({ likes: nextLikes, updated_at: new Date().toISOString() })
          .or(`id.eq.${postId},mongo_id.eq.${postId}`);

        if (!updateErr) updatedLikes = nextLikes;
      }
    } catch (err) {
      console.warn(`[Supabase updatePostLikes Error]: ${err.message}`);
    }
  }

  return { likes: updatedLikes || [], authorName };
};

export const appendPostComment = async (postId, comment) => {
  let updatedComments = null;

  // MongoDB Atomic Push
  if (isValidObjectId(postId)) {
    try {
      const updated = await Post.findByIdAndUpdate(
        postId,
        { $push: { comments: comment } },
        { new: true, runValidators: false }
      ).select('comments').lean();
      if (updated) updatedComments = updated.comments;
    } catch (mErr) {
      console.warn('MongoDB appendPostComment warning:', mErr.message);
    }
  }

  // Dual-mirror to Supabase (non-blocking when MongoDB already succeeded)
  if (updatedComments !== null) {
    mirrorPostFieldsToSupabase(postId, { comments: updatedComments });
    return updatedComments;
  }

  if (isSupabaseConfigured() && supabase) {
    try {
      const { data: post, error: fetchErr } = await supabase
        .from('posts')
        .select('comments')
        .or(`id.eq.${postId},mongo_id.eq.${postId}`)
        .single();

      if (!fetchErr && post) {
        const comments = [...(post.comments || []), comment];
        const { error: updateErr } = await supabase
          .from('posts')
          .update({ comments, updated_at: new Date().toISOString() })
          .or(`id.eq.${postId},mongo_id.eq.${postId}`);

        if (!updateErr) updatedComments = comments;
      }
    } catch (err) {
      console.warn(`[Supabase appendPostComment Error]: ${err.message}`);
    }
  }

  return updatedComments;
};

export const removePost = async (postId, userName, isModerator) => {
  let deletedFromMongo = false;
  let deletedFromSupa = false;
  const normalizedUser = (userName || '').trim().toLowerCase();

  // 1. Try deleting from MongoDB
  try {
    let mongoPost = null;
    if (isValidObjectId(postId)) {
      mongoPost = await Post.findById(postId);
    }
    if (!mongoPost) {
      mongoPost = await Post.findOne({ _id: postId }).catch(() => null);
    }
    if (mongoPost) {
      const ownerName = (mongoPost.authorName || '').trim().toLowerCase();
      if (ownerName !== normalizedUser && !isModerator) {
        throw new Error('Unauthorized');
      }
      await mongoPost.deleteOne();
      deletedFromMongo = true;
    }
  } catch (err) {
    if (err.message === 'Unauthorized') throw err;
    console.warn('MongoDB removePost error:', err.message);
  }

  // 2. Try deleting from Supabase
  if (isSupabaseConfigured() && supabase) {
    try {
      const matchCol = isValidObjectId(postId) ? 'mongo_id' : 'id';
      const { data: post, error: fetchErr } = await supabase
        .from('posts')
        .select('author_name, media_url')
        .eq(matchCol, postId)
        .maybeSingle();

      if (!fetchErr && post) {
        const ownerName = (post.author_name || '').trim().toLowerCase();
        if (ownerName !== normalizedUser && !isModerator) {
          throw new Error('Unauthorized');
        }

        const { error: delErr } = await supabase
          .from('posts')
          .delete()
          .eq(matchCol, postId);

        if (!delErr) deletedFromSupa = true;
      }
    } catch (err) {
      if (err.message === 'Unauthorized') throw err;
      console.warn(`[Supabase removePost Error]: ${err.message}`);
    }
  }

  return deletedFromMongo || deletedFromSupa;
};

export const updatePostById = async (postId, updates, userName, isModerator) => {
  let updatedPost = null;
  const normalizedUser = (userName || '').trim().toLowerCase();

  if (isValidObjectId(postId)) {
    const mongoPost = await Post.findById(postId);
    if (mongoPost) {
      const ownerName = (mongoPost.authorName || '').trim().toLowerCase();
      if (ownerName !== normalizedUser && !isModerator) {
        throw new Error('Unauthorized');
      }
      if (typeof updates.content === 'string') mongoPost.content = updates.content;
      if (typeof updates.postType === 'string') mongoPost.postType = updates.postType;
      if (Array.isArray(updates.tags)) mongoPost.tags = updates.tags;
      if (updates.eventStart !== undefined) {
        mongoPost.eventStart = updates.eventStart ? new Date(updates.eventStart) : null;
      }
      if (updates.eventEnd !== undefined) {
        mongoPost.eventEnd = updates.eventEnd ? new Date(updates.eventEnd) : null;
      }
      if (updates.eventLocation !== undefined) {
        mongoPost.eventLocation = updates.eventLocation ? String(updates.eventLocation).trim() : '';
      }
      if (updates.eventStatus === 'active' || updates.eventStatus === 'ended') {
        mongoPost.eventStatus = updates.eventStatus;
      }
      updatedPost = await mongoPost.save();
    }
  }

  if (isSupabaseConfigured() && supabase) {
    try {
      const matchCol = isValidObjectId(postId) ? 'mongo_id' : 'id';
      const supaUpdates = {};
      if (typeof updates.content === 'string') supaUpdates.content = updates.content;
      if (typeof updates.postType === 'string') supaUpdates.post_type = updates.postType;

      if (Object.keys(supaUpdates).length > 0) {
        if (!updatedPost) {
          const { data: existing } = await supabase
            .from('posts')
            .select('author_name')
            .eq(matchCol, postId)
            .maybeSingle();

          if (existing) {
            const ownerName = (existing.author_name || '').trim().toLowerCase();
            if (ownerName !== normalizedUser && !isModerator) {
              throw new Error('Unauthorized');
            }
          }
        }

        const { data: supaUpdated } = await supabase
          .from('posts')
          .update(supaUpdates)
          .eq(matchCol, postId)
          .select('*')
          .maybeSingle();

        if (!updatedPost && supaUpdated) {
          updatedPost = {
            ...supaUpdated,
            _id: supaUpdated.mongo_id || supaUpdated.id,
            authorName: supaUpdated.author_name,
            postType: supaUpdated.post_type,
            mediaUrl: supaUpdated.media_url,
            createdAt: supaUpdated.created_at,
          };
        }
      }
    } catch (err) {
      if (err.message === 'Unauthorized') throw err;
      console.warn(`[Supabase updatePostById Warning]: ${err.message}`);
    }
  }

  return updatedPost;
};

export const addPostReply = async (postId, commentId, reply) => {
  if (isValidObjectId(postId)) {
    const mongoPost = await Post.findById(postId);
    if (mongoPost) {
      const comment = mongoPost.comments.id(commentId) || mongoPost.comments.find(c => String(c._id) === String(commentId));
      if (!comment) return null;
      comment.replies.push(reply);
      await mongoPost.save();
      mirrorPostFieldsToSupabase(postId, { comments: mongoPost.comments });
      return mongoPost.comments;
    }
  }

  if (isSupabaseConfigured() && supabase) {
    try {
      const { data: post, error: fetchErr } = await supabase
        .from('posts')
        .select('comments')
        .or(`id.eq.${postId},mongo_id.eq.${postId}`)
        .single();

      if (!fetchErr && post && Array.isArray(post.comments)) {
        const comments = [...post.comments];
        const comment = comments.find(c => String(c._id || c.id) === String(commentId));
        if (comment) {
          if (!Array.isArray(comment.replies)) comment.replies = [];
          const replyObj = {
            _id: reply._id || String(Date.now() + Math.random().toString(36).substring(2, 7)),
            id: reply.id || reply._id || String(Date.now() + Math.random().toString(36).substring(2, 7)),
            ...reply,
            date: reply.date || new Date().toISOString()
          };
          comment.replies.push(replyObj);

          const { error: updateErr } = await supabase
            .from('posts')
            .update({ comments, updated_at: new Date().toISOString() })
            .or(`id.eq.${postId},mongo_id.eq.${postId}`);

          if (!updateErr) return comments;
        }
      }
    } catch (err) {
      console.warn(`[Supabase addPostReply Error]: ${err.message}`);
    }
  }

  return null;
};

export const editPostReply = async (postId, commentId, replyId, newText, userName, isModerator) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data: post, error: fetchErr } = await supabase
        .from('posts')
        .select('comments')
        .or(`id.eq.${postId},mongo_id.eq.${postId}`)
        .single();

      if (!fetchErr && post && Array.isArray(post.comments)) {
        const comments = [...post.comments];
        const comment = comments.find(c => String(c._id || c.id) === String(commentId));
        if (comment && Array.isArray(comment.replies)) {
          const reply = comment.replies.find(r => String(r._id || r.id) === String(replyId));
          if (!reply) return null;
          if (reply.author !== userName && reply.authorName !== userName && !isModerator) {
            throw new Error('Unauthorized');
          }
          reply.text = newText;
          const { error: updateErr } = await supabase
            .from('posts')
            .update({ comments, updated_at: new Date().toISOString() })
            .or(`id.eq.${postId},mongo_id.eq.${postId}`);

          if (!updateErr) return comments;
        }
      }
    } catch (err) {
      if (err.message === 'Unauthorized') throw err;
      console.warn(`[Supabase editPostReply Error]: ${err.message}. Falling back to MongoDB.`);
    }
  }

  // MongoDB Fallback
  if (!isValidObjectId(postId)) return null;
  const mongoPost = await Post.findById(postId);
  if (!mongoPost) return null;
  const comment = mongoPost.comments.id(commentId) || mongoPost.comments.find(c => String(c._id) === String(commentId));
  if (!comment) return null;
  const reply = comment.replies.id(replyId) || comment.replies.find(r => String(r._id) === String(replyId));
  if (!reply) return null;
  if (reply.author !== userName && reply.authorName !== userName && !isModerator) {
    throw new Error('Unauthorized');
  }
  reply.text = newText;
  await mongoPost.save();
  return mongoPost.comments;
};

export const deletePostReply = async (postId, commentId, replyId, userName, isModerator) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data: post, error: fetchErr } = await supabase
        .from('posts')
        .select('comments')
        .or(`id.eq.${postId},mongo_id.eq.${postId}`)
        .single();

      if (!fetchErr && post && Array.isArray(post.comments)) {
        const comments = [...post.comments];
        const comment = comments.find(c => String(c._id || c.id) === String(commentId));
        if (comment && Array.isArray(comment.replies)) {
          const reply = comment.replies.find(r => String(r._id || r.id) === String(replyId));
          if (!reply) return null;
          if (reply.author !== userName && reply.authorName !== userName && !isModerator) {
            throw new Error('Unauthorized');
          }
          comment.replies = comment.replies.filter(r => String(r._id || r.id) !== String(replyId));
          const { error: updateErr } = await supabase
            .from('posts')
            .update({ comments, updated_at: new Date().toISOString() })
            .or(`id.eq.${postId},mongo_id.eq.${postId}`);

          if (!updateErr) return comments;
        }
      }
    } catch (err) {
      if (err.message === 'Unauthorized') throw err;
      console.warn(`[Supabase deletePostReply Error]: ${err.message}. Falling back to MongoDB.`);
    }
  }

  // MongoDB Fallback
  if (!isValidObjectId(postId)) return null;
  const mongoPost = await Post.findById(postId);
  if (!mongoPost) return null;
  const comment = mongoPost.comments.id(commentId) || mongoPost.comments.find(c => String(c._id) === String(commentId));
  if (!comment) return null;
  const reply = comment.replies.id(replyId) || comment.replies.find(r => String(r._id) === String(replyId));
  if (!reply) return null;
  if (reply.author !== userName && reply.authorName !== userName && !isModerator) {
    throw new Error('Unauthorized');
  }
  if (typeof comment.replies.pull === 'function') {
    comment.replies.pull(replyId);
  } else {
    comment.replies = comment.replies.filter(r => String(r._id) !== String(replyId));
  }
  await mongoPost.save();
  return mongoPost.comments;
};

export const reportPostService = async (postId, reporterName, reason, explanation) => {
  let mongoPost = null;
  if (isValidObjectId(postId)) {
    mongoPost = await Post.findById(postId);
  }
  if (!mongoPost) {
    mongoPost = await Post.findOne({ _id: postId }).catch(() => null);
  }

  let finalCount = 0;
  let postAuthor = 'Author';

  if (mongoPost) {
    postAuthor = mongoPost.authorName || 'Author';
    if (!mongoPost.reportedBy) mongoPost.reportedBy = [];
    const alreadyReported = mongoPost.reportedBy.some(r => r && (r.userName === reporterName || r === reporterName));
    if (!alreadyReported) {
      mongoPost.reportedBy.push({
        userName: reporterName,
        reason: reason || 'Inappropriate',
        explanation: explanation || '',
        createdAt: new Date()
      });
      mongoPost.reportCount = (mongoPost.reportCount || 0) + 1;
      await mongoPost.save();
    }
    finalCount = mongoPost.reportCount;
  }

  // Dual-sync to Supabase if configured
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data: post, error: fetchErr } = await supabase
        .from('posts')
        .select('reported_by, report_count')
        .or(`id.eq.${postId},mongo_id.eq.${postId}`)
        .single();

      if (!fetchErr && post) {
        const reportedBy = Array.isArray(post.reported_by) ? [...post.reported_by] : [];
        const alreadyReported = reportedBy.some(r => r.userName === reporterName);
        let count = post.report_count || 0;
        if (!alreadyReported) {
          reportedBy.push({
            userName: reporterName,
            reason: reason || 'Inappropriate',
            explanation: explanation || '',
            date: new Date().toISOString()
          });
          count += 1;
          await supabase
            .from('posts')
            .update({ reported_by: reportedBy, report_count: count })
            .or(`id.eq.${postId},mongo_id.eq.${postId}`);
        }
        if (!mongoPost) finalCount = count;
      }
    } catch (err) {
      console.warn(`[Supabase reportPostService Error]: ${err.message}`);
    }
  }

  // 2-Way Notifications
  try {
    const Notification = (await import('../models/Notification.js')).default;
    // 1. Notification to Reporter
    await Notification.create({
      userId: reporterName,
      type: 'system',
      message: `We received your report for the post by ${postAuthor}. Our moderation team is reviewing it.`
    });

    // 2. Notification to Post Author
    if (mongoPost?.authorName && mongoPost.authorName !== reporterName) {
      await Notification.create({
        userId: mongoPost.authorName,
        type: 'system',
        message: 'A post you shared was flagged by community members and is currently under review by moderators.'
      });
    }
  } catch (nErr) {
    console.warn('Report post notification warning:', nErr.message);
  }

  return { message: 'Post reported to moderators', reportCount: finalCount };
};

// ==============================================================================
// 2. EXERCISES SERVICE
// ==============================================================================

export const fetchAllExercises = async ({ search, category, equipment, status, includeArchived } = {}) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      let query = supabase.from('exercises').select('*');

      if (search) {
        query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
      }
      if (category && category !== 'All' && category !== 'Favorites') {
        query = query.contains('target_muscles', [category]);
      }
      if (equipment && equipment !== 'All') {
        if (equipment === 'No Equipment' || equipment === 'Bodyweight') {
          query = query.ilike('equipment_required', '%bodyweight%');
        } else if (equipment === 'With Equipment') {
          query = query.not('equipment_required', 'ilike', '%bodyweight%').not('equipment_required', 'ilike', '%none%');
        } else {
          query = query.ilike('equipment_required', `%${equipment}%`);
        }
      }
      if (status) {
        query = query.eq('status', status);
      } else if (!includeArchived) {
        query = query.neq('status', 'archived');
      }

      const { data, error } = await query.order('name', { ascending: true }).limit(800);

      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map(e => ({
          _id: e.id,
          id: e.id,
          exerciseId: e.exercise_id,
          name: e.name,
          category: e.category || 'Chest',
          targetMuscles: e.target_muscles || [],
          equipmentRequired: e.equipment_required,
          difficulty: e.difficulty,
          defaultSets: e.default_sets || 3,
          defaultReps: e.default_reps || 10,
          defaultDuration: e.default_duration || 0,
          instructions: e.instructions || '',
          fitnessPaths: e.fitness_paths || [],
          medicalAvoidIf: e.medical_avoid_if || [],
          jointPainAvoidIf: e.joint_pain_avoid_if || [],
          mediaUrl: e.media_url,
          description: e.description,
          status: e.status || 'active',
          isAiTrackable: e.is_ai_trackable,
          aiDetection: e.ai_detection || { enabled: false }
        }));
      }
    } catch (err) {
      console.warn(`[Supabase fetchAllExercises Error]: ${err.message}. Falling back to MongoDB.`);
    }
  }

  // MongoDB Fallback
  const mongoQuery = {};
  const andConditions = [];

  if (search && search.trim()) {
    const cleanSearch = search.trim();
    const sRegex = safeRegex(cleanSearch);
    const words = cleanSearch.split(/\s+/).filter(w => w.length > 2);
    const tokenRegexes = words.map(w => safeRegex(w.replace(/(es|s)$/i, ''))).filter(Boolean);

    const searchOr = [
      { name: sRegex },
      { targetMuscles: sRegex },
      { description: sRegex }
    ];

    if (tokenRegexes.length > 1) {
      searchOr.push({ $and: tokenRegexes.map(r => ({ name: r })) });
    }

    andConditions.push({ $or: searchOr });
  }

  if (category && category !== 'All' && category !== 'Favorites') {
    const cRegexExact = safeExactRegex(category);
    const cRegex = safeRegex(category);
    if (cRegexExact && cRegex) {
      andConditions.push({
        $or: [
          { category: cRegexExact },
          { targetMuscles: cRegex }
        ]
      });
    }
  }

  if (equipment && equipment !== 'All') {
    if (equipment === 'No Equipment' || equipment === 'Bodyweight') {
      mongoQuery.equipmentRequired = { $regex: 'bodyweight|none', $options: 'i' };
    } else if (equipment === 'With Equipment') {
      mongoQuery.equipmentRequired = { $not: /bodyweight|none/i, $nin: [null, ''] };
    } else {
      const eqRegex = safeRegex(equipment);
      if (eqRegex) mongoQuery.equipmentRequired = eqRegex;
    }
  }

  if (andConditions.length > 0) {
    mongoQuery.$and = andConditions;
  }

  if (status) {
    mongoQuery.status = status;
  } else if (!includeArchived) {
    mongoQuery.status = { $ne: 'archived' };
  }

  return await Exercise.find(mongoQuery).sort({ name: 1 }).limit(800);
};

export const insertExercise = async (exerciseData) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      const row = {
        exercise_id: exerciseData.exerciseId || `EX-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        name: exerciseData.name,
        category: exerciseData.category || 'Chest',
        target_muscles: exerciseData.targetMuscles || [],
        equipment_required: exerciseData.equipmentRequired || 'Bodyweight',
        difficulty: exerciseData.difficulty || 'Beginner',
        default_sets: exerciseData.defaultSets || 3,
        default_reps: exerciseData.defaultReps || 10,
        default_duration: exerciseData.defaultDuration || 0,
        instructions: exerciseData.instructions || '',
        fitness_paths: exerciseData.fitnessPaths || [],
        medical_avoid_if: exerciseData.medicalAvoidIf || [],
        joint_pain_avoid_if: exerciseData.jointPainAvoidIf || [],
        media_url: exerciseData.mediaUrl || '',
        description: exerciseData.description || '',
        status: exerciseData.status || 'active',
        is_ai_trackable: Boolean(exerciseData.aiDetection?.enabled),
        ai_detection: exerciseData.aiDetection || { enabled: false }
      };

      const { data, error } = await supabase.from('exercises').insert([row]).select().single();
      if (!error && data) {
        try {
          const mongoDoc = await Exercise.create({
            ...exerciseData,
            exerciseId: row.exercise_id
          });
          return mongoDoc;
        } catch (mErr) {
          console.warn('[MongoDB insertExercise sync error]:', mErr.message);
        }
        return {
          _id: data.id,
          id: data.id,
          ...exerciseData
        };
      }
    } catch (err) {
      console.warn(`[Supabase insertExercise Error]: ${err.message}. Saving to MongoDB.`);
    }
  }

  // MongoDB Fallback
  return await Exercise.create(exerciseData);
};

// ==============================================================================
// 3. USER WORKOUT RECORDS & PROGRESS SERVICE
// ==============================================================================

export const saveUserExerciseRecord = async (record) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      const row = {
        user_id: String(record.userId),
        exercise_id: String(record.exerciseId),
        exercise_name: record.exerciseName,
        day_number: record.dayNumber || 1,
        plan_id: record.planId || null,
        reps_completed: record.completedReps || record.repsCompleted || 0,
        target_reps: record.targetReps || 10,
        points_earned: record.pointsEarned || 1,
        mode: record.mode || 'manual',
        ai_confidence: record.aiResult?.confidence || null,
        ai_result: record.aiResult || {}
      };

      const { data, error } = await supabase
        .from('user_exercise_records')
        .insert([row])
        .select()
        .single();

      if (!error) return data;
    } catch (err) {
      console.warn(`[Supabase saveUserExerciseRecord Error]: ${err.message}`);
    }
  }
  return null;
};

export const fetchUserExerciseRecords = async (userId) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data, error } = await supabase
        .from('user_exercise_records')
        .select('*')
        .eq('user_id', String(userId))
        .order('completed_at', { ascending: false });

      if (!error && data) return data;
    } catch (err) {
      console.warn(`[Supabase fetchUserExerciseRecords Error]: ${err.message}`);
    }
  }
  return [];
};

export const upsertWorkoutProgress = async (userId, progressData) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      const row = {
        user_id: String(userId),
        plan_id: progressData.planId || null,
        completed_days: progressData.completedDays || [],
        last_workout_completion_time: progressData.lastWorkoutCompletionTime || new Date().toISOString(),
        streak: progressData.streak || 0,
        total_points: progressData.totalPoints || 0,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('user_workout_progress')
        .upsert(row, { onConflict: 'user_id' })
        .select()
        .single();

      if (!error) return data;
    } catch (err) {
      console.warn(`[Supabase upsertWorkoutProgress Error]: ${err.message}`);
    }
  }
  return null;
};

export const fetchWorkoutProgress = async (userId) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data, error } = await supabase
        .from('user_workout_progress')
        .select('*')
        .eq('user_id', String(userId))
        .single();

      if (!error && data) {
        return {
          planId: data.plan_id,
          completedDays: data.completed_days || [],
          lastWorkoutCompletionTime: data.last_workout_completion_time,
          streak: data.streak || 0,
          totalPoints: data.total_points || 0
        };
      }
    } catch (err) {
      console.warn(`[Supabase fetchWorkoutProgress Error]: ${err.message}`);
    }
  }
  return null;
};

// ==============================================================================
// 4. USER PROFILES SERVICE (Heavy Profile Data, Bio, Goals)
// ==============================================================================

export const upsertProfileToSupabase = async ({ userId, name, email, role, profilePic, bioData, stats }) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      const row = {
        user_id: String(userId),
        name,
        email: email || null,
        role: role || 'User',
        profile_pic: profilePic || '',
        bio_data: bioData || {},
        stats: stats || { points: 0, streak: 0 },
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('user_profiles')
        .upsert(row, { onConflict: 'user_id' })
        .select()
        .single();

      if (!error) return data;
    } catch (err) {
      console.warn(`[Supabase upsertProfile Error]: ${err.message}`);
    }
  }
  return null;
};

export const fetchProfileFromSupabase = async (userIdOrName) => {
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .or(`user_id.eq.${userIdOrName},name.eq.${userIdOrName}`)
        .single();

      if (!error && data) return data;
    } catch (err) {
      console.warn(`[Supabase fetchProfile Error]: ${err.message}`);
    }
  }
  return null;
};
