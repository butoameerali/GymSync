import Post from '../models/Post.js';
import Notification from '../models/Notification.js';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  fetchAllPosts,
  insertPost,
  updatePostLikes,
  appendPostComment,
  addPostReply,
  editPostReply,
  deletePostReply,
  reportPostService,
  removePost,
  updatePostById
} from '../services/supabaseService.js';
import { uploadToSupabaseStorage } from '../config/supabase.js';

const stripEventTrigger = (text = '') =>
  String(text || '')
    .replace(/(^|\s)@event\b/gi, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../uploads');

// @desc    Get all posts
// @route   GET /api/posts
// @access  Public
export const getPosts = async (req, res) => {
  try {
    const posts = await fetchAllPosts();

    const sanitizedPosts = (posts || [])
      .filter(p => !p.isModerated && !p.is_moderated)
      .map(p => {
        if (p && p.mediaUrl && typeof p.mediaUrl === 'string' && p.mediaUrl.startsWith('/uploads/')) {
          try {
            const fileName = p.mediaUrl.replace('/uploads/', '');
            const localPath = path.join(uploadsDir, fileName);
            if (!fs.existsSync(localPath)) {
              p.mediaUrl = '';
            }
          } catch (fsErr) {
            p.mediaUrl = '';
          }
        }
        return p;
      });

    res.json(sanitizedPosts);
  } catch (error) {
    console.error('getPosts error:', error);
    res.status(500).json({ message: 'Failed to fetch posts' });
  }
};

// @desc    Get post by ID (publicly accessible)
// @route   GET /api/posts/:id
// @access  Public
export const getPostById = async (req, res) => {
  try {
    const { id } = req.params;
    let post = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      post = await Post.findById(id).populate('author', 'name profilePic role').lean();
    }
    if (!post) {
      post = await Post.findOne({ _id: id }).lean();
    }

    if (!post) {
      // Fallback: check Supabase fetchAllPosts
      try {
        const allPosts = await fetchAllPosts();
        post = (allPosts || []).find(p => String(p._id || p.id) === String(id));
      } catch (e) {
        // ignore
      }
    }

    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (post.isModerated) {
      return res.status(404).json({ message: 'This post has been temporarily held under moderation review' });
    }

    return res.json(post);
  } catch (error) {
    console.error('getPostById error:', error);
    return res.status(500).json({ message: 'Failed to retrieve post' });
  }
};

// @desc    Create a post
// @route   POST /api/posts
// @access  Private
export const createPost = async (req, res) => {
  const {
    content,
    gymId,
    gymName,
    postType,
    title,
    tags,
    locationTag,
    eventStart,
    eventEnd,
    eventLocation,
    eventStatus
  } = req.body;
  let mediaUrl = '';
  
  if (req.file) {
    let supaUrl = null;
    if (req.file.buffer) {
      supaUrl = await uploadToSupabaseStorage({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        originalName: req.file.originalname,
        folder: 'posts'
      });
    } else if (req.file.path && fs.existsSync(req.file.path)) {
      const buffer = fs.readFileSync(req.file.path);
      supaUrl = await uploadToSupabaseStorage({
        buffer,
        mimeType: req.file.mimetype,
        originalName: req.file.originalname || req.file.filename,
        folder: 'posts'
      });
    }

    if (supaUrl) {
      mediaUrl = supaUrl;
    } else if (req.file.buffer) {
      mediaUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    } else {
      mediaUrl = `/uploads/${req.file.filename}`;
    }
  } else if (req.body.mediaUrl) {
    mediaUrl = req.body.mediaUrl;
  }

  try {
    const rawContent = content?.trim() || '';
    const isEventMention = /(^|\s)@event\b/i.test(rawContent);
    const resolvedPostType = (isEventMention || postType === 'event') ? 'event' : (postType || 'announcement');
    const contentText = stripEventTrigger(rawContent);

    if (!contentText && !mediaUrl && !title?.trim() && !(resolvedPostType === 'event' && eventLocation?.trim())) {
      return res.status(400).json({ message: 'Add text, title, or media before publishing.' });
    }

    const authorId = req.user?._id || new mongoose.Types.ObjectId();
    const authorName = (req.body.authorName && req.body.authorName.trim()) || req.user?.name || 'User';
    const authorRole = (req.body.authorRole && req.body.authorRole.trim()) || req.user?.role || 'User';

    let parsedTags = [];
    if (Array.isArray(tags)) {
      parsedTags = tags.map(t => String(t).trim()).filter(Boolean);
    } else if (typeof tags === 'string' && tags.trim()) {
      try {
        const maybeJson = JSON.parse(tags);
        if (Array.isArray(maybeJson)) {
          parsedTags = maybeJson.map(t => String(t).trim()).filter(Boolean);
        } else {
          parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);
        }
      } catch {
        parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);
      }
    }

    // Extract #hashtags from cleaned post content automatically
    const inlineHashtags = contentText.match(/#[a-zA-Z0-9_]+/g) || [];
    inlineHashtags.forEach((rawTag) => {
      const cleanTag = rawTag.slice(1);
      if (cleanTag && !parsedTags.some((t) => t.toLowerCase() === cleanTag.toLowerCase())) {
        parsedTags.push(cleanTag);
      }
    });

    const createdPost = await insertPost({
      authorId,
      authorName,
      authorRole,
      title: title?.trim() || '',
      tags: parsedTags,
      locationTag: locationTag?.trim() || '',
      content: contentText,
      mediaUrl,
      gymId: gymId || null,
      gymName: gymName || '',
      isGymPost: Boolean(gymId),
      postType: resolvedPostType,
      eventStart: resolvedPostType === 'event' ? (eventStart || null) : null,
      eventEnd: resolvedPostType === 'event' ? (eventEnd || null) : null,
      eventLocation: resolvedPostType === 'event' ? (eventLocation?.trim() || '') : '',
      eventStatus: resolvedPostType === 'event' && eventStatus === 'ended' ? 'ended' : 'active'
    });

    res.status(201).json(createdPost);
  } catch (error) {
    console.error('Error creating post:', error);
    res.status(500).json({ message: 'Failed to create post' });
  }
};

// @desc    Toggle Like on a post
// @route   PUT /api/posts/:id/like
// @access  Private
export const toggleLike = async (req, res) => {
  const userId = req.user.name;
  
  try {
    const result = await updatePostLikes(req.params.id, userId);
    if (!result) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const isLiked = (result.likes || []).includes(userId);
    if (isLiked) {
      const post = await Post.findById(req.params.id).lean().catch(() => null);
      if (post && post.authorName && post.authorName !== userId) {
        await Notification.findOneAndUpdate(
          { eventKey: `post-like:${post._id}:${userId}` },
          {
            $set: {
              userId: post.authorName,
              type: 'like',
              message: `${userId} liked your post.`,
              link: '/home',
              isRead: false
            },
            $setOnInsert: { eventKey: `post-like:${post._id}:${userId}` }
          },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        ).catch(() => {});
      }
    } else {
      await Notification.deleteMany({ eventKey: `post-like:${req.params.id}:${userId}` }).catch(() => {});
    }

    res.json({ likes: result.likes });
  } catch (error) {
    console.error('toggleLike error:', error);
    res.status(500).json({ message: 'Failed to update like status' });
  }
};

// @desc    Add a comment to a post
// @route   POST /api/posts/:id/comment
// @access  Private
export const addComment = async (req, res) => {
  const { text } = req.body;
  try {
    if (!text?.trim()) return res.status(400).json({ message: 'Comment cannot be empty.' });
    const authorName = req.user.name || 'User';
    const authorPic = req.user.profilePic || '';
    const newComment = { text: text.trim(), author: authorName, authorName, authorPic, date: new Date(), replies: [] };
    const comments = await appendPostComment(req.params.id, newComment);
    if (!comments) return res.status(404).json({ message: 'Post not found' });

    res.json(comments);
  } catch (err) {
    console.error('addComment error:', err);
    res.status(500).json({ message: 'Failed to add comment' });
  }
};

// @desc    Add a reply to a comment
// @route   POST /api/posts/:id/comment/:commentId/reply
// @access  Private
export const addReply = async (req, res) => {
  const { text } = req.body;
  try {
    if (!text?.trim()) return res.status(400).json({ message: 'Reply text is required' });
    const authorName = req.user.name || 'User';
    const authorPic = req.user.profilePic || '';
    const newReply = { text: text.trim(), author: authorName, authorName, authorPic, date: new Date() };

    const comments = await addPostReply(req.params.id, req.params.commentId, newReply);
    if (!comments) return res.status(404).json({ message: 'Post or comment not found' });

    res.json(comments);
  } catch (err) {
    console.error('addReply error:', err);
    res.status(500).json({ message: 'Failed to add reply' });
  }
};

// @desc    Delete a reply
// @route   DELETE /api/posts/:id/comment/:commentId/reply/:replyId
// @access  Private
export const deleteReply = async (req, res) => {
  try {
    const isModerator = ['Admin', 'SuperAdmin', 'ComplaintModerator'].includes(req.user.role);
    const comments = await deletePostReply(req.params.id, req.params.commentId, req.params.replyId, req.user.name, isModerator);
    if (!comments) return res.status(404).json({ message: 'Post, comment, or reply not found' });

    res.json(comments);
  } catch (err) {
    if (err.message === 'Unauthorized') {
      return res.status(403).json({ message: 'You can only delete your own replies.' });
    }
    console.error('deleteReply error:', err);
    res.status(500).json({ message: 'Failed to delete reply' });
  }
};

// @desc    Edit a reply
// @route   PUT /api/posts/:id/comment/:commentId/reply/:replyId
// @access  Private
export const editReply = async (req, res) => {
  const { text } = req.body;
  try {
    if (!text?.trim()) return res.status(400).json({ message: 'Reply text is required' });
    const isModerator = ['Admin', 'SuperAdmin', 'ComplaintModerator'].includes(req.user.role);
    const comments = await editPostReply(req.params.id, req.params.commentId, req.params.replyId, text.trim(), req.user.name, isModerator);
    if (!comments) return res.status(404).json({ message: 'Post, comment, or reply not found' });

    res.json(comments);
  } catch (err) {
    if (err.message === 'Unauthorized') {
      return res.status(403).json({ message: 'You can only edit your own replies.' });
    }
    console.error('editReply error:', err);
    res.status(500).json({ message: 'Failed to edit reply' });
  }
};

// @desc    Report a post (Community moderation)
// @route   POST /api/posts/:id/report
// @access  Public / User
export const reportPost = async (req, res) => {
  try {
    const { reason, explanation } = req.body;
    const reporterName = req.user.name;
    const result = await reportPostService(req.params.id, reporterName, reason, explanation);
    if (!result) return res.status(404).json({ message: 'Post not found' });

    res.json(result);
  } catch (error) {
    console.error('reportPost error:', error);
    res.status(500).json({ message: 'Failed to report post' });
  }
};

// @desc    Delete a post
// @route   DELETE /api/posts/:id
// @access  Private
export const deletePost = async (req, res) => {
  try {
    const isModerator = ['Admin', 'SuperAdmin', 'ComplaintModerator'].includes(req.user.role);
    const removed = await removePost(req.params.id, req.user.name, isModerator);
    if (!removed) {
      return res.status(404).json({ message: 'Post not found' });
    }
    res.json({ message: 'Post removed' });
  } catch (error) {
    if (error.message === 'Unauthorized') {
      return res.status(403).json({ message: 'You can only delete your own posts.' });
    }
    console.error('deletePost error:', error);
    res.status(500).json({ message: 'Failed to delete post' });
  }
};

// @desc    Update a post or event (edit details, start/end times, location, or mark ended)
// @route   PUT /api/posts/:id
// @access  Private
export const updatePost = async (req, res) => {
  try {
    const isModerator = ['Admin', 'SuperAdmin', 'ComplaintModerator'].includes(req.user.role);
    const { content, eventStart, eventEnd, eventLocation, eventStatus, postType } = req.body;

    const updates = {};
    if (typeof content === 'string') {
      updates.content = stripEventTrigger(content);
      const inlineHashtags = updates.content.match(/#[a-zA-Z0-9_]+/g) || [];
      if (inlineHashtags.length > 0) {
        updates.tags = Array.from(new Set(inlineHashtags.map(t => t.slice(1))));
      }
    }
    if (typeof postType === 'string') updates.postType = postType;
    if (eventStart !== undefined) updates.eventStart = eventStart;
    if (eventEnd !== undefined) updates.eventEnd = eventEnd;
    if (eventLocation !== undefined) updates.eventLocation = eventLocation;
    if (eventStatus !== undefined) updates.eventStatus = eventStatus;

    const updated = await updatePostById(req.params.id, updates, req.user.name, isModerator);
    if (!updated) {
      return res.status(404).json({ message: 'Post not found' });
    }
    res.json(updated);
  } catch (error) {
    if (error.message === 'Unauthorized') {
      return res.status(403).json({ message: 'You can only edit your own posts.' });
    }
    console.error('updatePost error:', error);
    res.status(500).json({ message: 'Failed to update post' });
  }
};

// @desc    Submit user appeal for a moderated/removed post
// @route   PUT /api/posts/:id/appeal
// @access  Private
export const submitPostAppeal = async (req, res) => {
  try {
    const { id } = req.params;
    const { appealReason } = req.body;
    const currentUserName = req.user.name;

    if (!appealReason || !appealReason.trim()) {
      return res.status(400).json({ message: 'Please provide an explanation for your appeal review.' });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    // Verify ownership
    const isOwner = post.authorName === currentUserName || (post.author && String(post.author) === String(req.user._id));
    if (!isOwner) {
      return res.status(403).json({ message: 'You are not authorized to appeal this post.' });
    }

    if (!post.isModerated) {
      return res.status(400).json({ message: 'This post is currently active and not removed by moderation.' });
    }

    // Check 15-day hold period
    if (post.appealDeadline && new Date() > new Date(post.appealDeadline)) {
      return res.status(400).json({ message: 'The 15-day appeal window has expired for this post.' });
    }

    post.isAppealSubmitted = true;
    post.moderationStatus = 'UnderReview';
    post.appealReason = appealReason.trim();
    post.appealedAt = new Date();
    await post.save();

    // Notification confirmation for author
    try {
      await Notification.create({
        userId: currentUserName,
        type: 'system',
        message: `Your appeal for your removed post has been submitted. Our moderation desk will review your statement shortly.`
      });
    } catch (nErr) {}

    return res.json({
      message: 'Your appeal has been successfully submitted and forwarded to our moderation team.',
      post
    });
  } catch (error) {
    console.error('submitPostAppeal error:', error);
    res.status(500).json({ message: 'Failed to submit post appeal' });
  }
};

// @desc    Get user's posts currently in moderation hold (for appeal view)
// @route   GET /api/posts/my-moderated
// @access  Private
export const getMyModeratedPosts = async (req, res) => {
  try {
    const currentUserName = req.user.name;
    const posts = await Post.find({
      $or: [
        { authorName: currentUserName },
        { author: req.user._id }
      ],
      isModerated: true
    }).sort({ updatedAt: -1 });

    return res.json(posts || []);
  } catch (error) {
    console.error('getMyModeratedPosts error:', error);
    res.status(500).json({ message: 'Failed to retrieve moderated posts' });
  }
};
