import Message from '../models/Message.js';
import User from '../models/User.js';
import { findAccountById, findAccountByName } from '../utils/accountResolver.js';
import Complaint from '../models/Complaint.js';
import { executeCoachPipeline } from './aiController.js';
import { isValidObjectId } from '../utils/validation.js';

// 'GymSync AI' is the unified system contact for Workout Coaching, Nutrition, and Gym Support.
// Legacy names ('AI Workout Coach', 'AI Nutritionist', 'AI Trainer', 'Gym Support') are preserved for backward compatibility.
const ALL_SYSTEM_NAMES = [
  'GymSync AI',
  'AI Workout Coach',
  'AI Nutritionist',
  'AI Trainer',
  'Gym Support'
];

const SYSTEM_CONTACTS = new Set(ALL_SYSTEM_NAMES);

const normalizeContact = (c) => {
  if (!c) return '';
  const lower = String(c).toLowerCase().trim();
  if (
    lower === 'gymsync_ai' ||
    lower === 'gymsync ai' ||
    lower === 'gymsync' ||
    lower === 'ai' ||
    lower === 'ai trainer' ||
    lower === 'ai workout coach' ||
    lower === 'workout coach' ||
    lower === 'diet_ai' ||
    lower === 'ai nutritionist' ||
    lower === 'nutritionist' ||
    lower === 'diet coach' ||
    lower === 'diet ai' ||
    lower === 'gym' ||
    lower === 'gym support' ||
    lower === 'gymsupport' ||
    lower === 'support desk' ||
    lower === 'ai assistant'
  ) {
    return 'GymSync AI';
  }
  return c;
};

// Resolves a chat participant (a name OR an ObjectId string) into a stable identity.
// Real users are matched by ObjectId going forward, so a user's conversation history
// survives being renamed by an admin. System contacts have no ObjectId and stay name-only.
const resolveParticipant = async (identifier) => {
  const normalized = normalizeContact(identifier);
  if (SYSTEM_CONTACTS.has(normalized)) {
    return { name: normalized, id: null, isSystem: true };
  }
  if (isValidObjectId(normalized)) {
    const u = await findAccountById(normalized, { select: 'name', includeAdmin: true });
    if (u) return { name: u.name, id: u._id, isSystem: false };
  }
  const u = await findAccountByName(normalized, { select: 'name', includeAdmin: true, lean: true });
  return { name: u ? u.name : normalized, id: u ? u._id : null, isSystem: false };
};

// Match clause for messages sent FROM `from` TO `to`.
// Uses ObjectId matching whenever the participant resolved to a real user (rename-safe).
// Falls back to name matching only for system contacts, or legacy rows / unresolvable
// users where an id genuinely isn't available.
const oneWay = (from, to) => {
  const isFromSystem = SYSTEM_CONTACTS.has(from.name) || ALL_SYSTEM_NAMES.includes(from.name);
  const isToSystem = SYSTEM_CONTACTS.has(to.name) || ALL_SYSTEM_NAMES.includes(to.name);

  const fromNames = isFromSystem ? ALL_SYSTEM_NAMES : [from.name];
  const toNames = isToSystem ? ALL_SYSTEM_NAMES : [to.name];

  const senderClause = from.id
    ? { $or: [{ senderId: from.id }, { sender: { $in: fromNames }, senderId: null }] }
    : { sender: { $in: fromNames } };
  const receiverClause = to.id
    ? { $or: [{ receiverId: to.id }, { receiver: { $in: toNames }, receiverId: null }] }
    : { receiver: { $in: toNames } };
  return { $and: [senderClause, receiverClause] };
};

const isSameParticipant = (p, currentUserId, currentUserName) =>
  (p.id && currentUserId && String(p.id) === String(currentUserId)) || (!p.id && p.name === currentUserName);

// @desc    Get total unread messages/conversations count for current user
// @route   GET /api/chat/unread-count
// @access  Private
export const getUnreadChatCount = async (req, res) => {
  try {
    const currentUserId = req.user?._id;
    const currentUserName = req.user?.name;
    if (!currentUserId && !currentUserName) return res.json({ unreadCount: 0 });

    const match = {
      isRead: false,
      $or: [{ receiverId: currentUserId || null }, { receiverId: null, receiver: currentUserName }]
    };

    const unreadMessagesCount = await Message.countDocuments(match);
    const idConversations = await Message.distinct('senderId', { ...match, senderId: { $ne: null } });
    const legacyConversations = await Message.distinct('sender', { ...match, senderId: null });

    res.json({
      unreadCount: idConversations.length + legacyConversations.length,
      totalUnreadMessages: unreadMessagesCount
    });
  } catch (error) {
    console.error('getUnreadChatCount error:', error);
    res.status(500).json({ message: 'Failed to retrieve unread chat count' });
  }
};

// @desc    Get conversation between two users (and mark incoming messages as read)
// @route   GET /api/chat/:user1/:user2
// @access  Private
export const getConversation = async (req, res) => {
  const p1 = await resolveParticipant(req.params.user1);
  const p2 = await resolveParticipant(req.params.user2);
  const currentUserId = req.user?._id;
  const currentUserName = req.user?.name;
  const isAdmin = ['Admin', 'SuperAdmin', 'ComplaintModerator'].includes(req.user?.role);

  const meIsP1 = isSameParticipant(p1, currentUserId, currentUserName);
  const meIsP2 = isSameParticipant(p2, currentUserId, currentUserName);

  if (!isAdmin && !meIsP1 && !meIsP2) {
    return res.status(403).json({ message: 'Not authorized to view this private conversation' });
  }

  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const before = req.query.before;

    const query = { $or: [oneWay(p1, p2), oneWay(p2, p1)] };

    if (before) {
      if (isValidObjectId(before)) {
        query._id = { $lt: before };
      } else if (!isNaN(new Date(before).getTime())) {
        query.createdAt = { $lt: new Date(before) };
      }
    }

    const rawMessages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = rawMessages.length > limit;
    const items = hasMore ? rawMessages.slice(0, limit) : rawMessages;
    items.reverse();

    // Auto-mark incoming messages to current user as read when opening conversation
    if (currentUserId || currentUserName) {
      const me = meIsP1 ? p1 : p2;
      const other = meIsP1 ? p2 : p1;
      Message.updateMany({ ...oneWay(other, me), isRead: false }, {
        isRead: true,
        readAt: new Date()
      }).catch(() => {});
    }

    if (req.query.paginated === 'true') {
      return res.json({
        messages: items,
        hasMore,
        nextCursor: hasMore && items.length > 0 ? items[0]._id : null
      });
    }

    return res.json(items);
  } catch (error) {
    console.error('getConversation error:', error);
    res.status(500).json({ message: 'Failed to retrieve conversation' });
  }
};

// @desc    Mark conversation with contact as read (with IDOR protection)
// @route   PATCH /api/chat/read/:contactName
// @access  Private
export const markConversationRead = async (req, res) => {
  const contact = await resolveParticipant(req.params.contactName);
  const currentUserId = req.user?._id;
  const currentUserName = req.user?.name;

  if (!currentUserId && !currentUserName) {
    return res.status(400).json({ message: 'Not authorized' });
  }
  if (!contact.name && !contact.id) {
    return res.status(400).json({ message: 'Contact name is required' });
  }

  try {
    const me = { id: currentUserId || null, name: currentUserName };
    await Message.updateMany({ ...oneWay(contact, me), isRead: false }, {
      isRead: true,
      readAt: new Date()
    });

    res.json({ message: `Messages from ${contact.name} marked as read` });
  } catch (error) {
    console.error('markConversationRead error:', error);
    res.status(500).json({ message: 'Failed to mark conversation as read' });
  }
};

// @desc    Clear / delete conversation history with a contact (with IDOR protection)
// @route   DELETE /api/chat/conversation/:contactName
// @access  Private
export const clearConversation = async (req, res) => {
  const contact = await resolveParticipant(req.params.contactName);
  const currentUserId = req.user?._id;
  const currentUserName = req.user?.name;

  if (!currentUserId && !currentUserName) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  try {
    const p1 = { id: currentUserId || null, name: currentUserName };
    const p2 = contact;
    const query = { $or: [oneWay(p1, p2), oneWay(p2, p1)] };

    const result = await Message.deleteMany(query);
    res.json({
      success: true,
      message: `Conversation with ${contact.name || req.params.contactName} cleared`,
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error('clearConversation error:', error);
    res.status(500).json({ message: 'Failed to clear conversation history' });
  }
};

// @desc    Get all unique conversations for a user with last message & unread count
// @route   GET /api/chat/conversations/:userName
// @access  Private
export const getConversations = async (req, res) => {
  const currentUserId = req.user?._id;
  const currentUserName = req.user?.name;
  const currentUserRole = req.user?.role || 'User';
  const isAdmin = ['Admin', 'SuperAdmin', 'ComplaintModerator'].includes(currentUserRole);

  const target = await resolveParticipant(req.params.userName || currentUserName);
  const isSelf = isSameParticipant(target, currentUserId, currentUserName);

  if (!isAdmin && !isSelf) {
    return res.status(403).json({ message: 'Not authorized to view these conversations' });
  }

  // Determine whether target participant is a consumer trainee / member
  let targetRole = currentUserRole;
  if (!isSelf && target.id) {
    const targetDoc = await findAccountById(target.id, { select: 'role', includeAdmin: true });
    if (targetDoc?.role) targetRole = targetDoc.role;
  }
  const isConsumer = String(targetRole || '').trim().toLowerCase() === 'user' || String(targetRole || '').trim().toLowerCase() === 'member';

  try {
    const matchMine = target.id
      ? { $or: [{ senderId: target.id }, { receiverId: target.id }] }
      : { $or: [{ sender: target.name }, { receiver: target.name }] };

    const messages = await Message.find(matchMine).sort({ createdAt: -1 }).lean();

    const conversationMap = new Map();

    for (const msg of messages) {
      const iAmSender = target.id
        ? String(msg.senderId) === String(target.id)
        : msg.sender === target.name;

      let counterpartId = iAmSender ? msg.receiverId : msg.senderId;
      let counterpartName = iAmSender ? msg.receiver : msg.sender;
      if (!counterpartName && !counterpartId) continue;

      const lowerName = String(counterpartName || '').toLowerCase().trim();
      const isSystemBot = SYSTEM_CONTACTS.has(counterpartName) || ALL_SYSTEM_NAMES.includes(counterpartName) || [
        'ai', 'diet_ai', 'ai workout coach', 'ai nutritionist', 'workout coach', 'nutritionist',
        'ai trainer', 'gym support', 'gymsupport', 'support desk', 'gymsync ai', 'gymsync_ai'
      ].includes(lowerName);

      // Unify all past or current bot messages under 'GymSync AI'
      if (isSystemBot) {
        counterpartName = 'GymSync AI';
        counterpartId = null;
      }

      const key = counterpartId ? String(counterpartId) : counterpartName;
      if (!key) continue;

      if (!conversationMap.has(key)) {
        conversationMap.set(key, {
          id: counterpartId ? String(counterpartId) : counterpartName,
          name: counterpartName,
          role: counterpartName === 'GymSync AI' ? 'Coach, Nutrition & Gym Support' : (iAmSender ? '' : 'Member'),
          lastMessage: msg.text,
          lastMessageTime: msg.createdAt,
          isRead: iAmSender ? true : msg.isRead,
          unreadCount: 0
        });
      }
      if (!iAmSender && !msg.isRead) {
        conversationMap.get(key).unreadCount += 1;
      }
    }

    // Unified virtual assistant bot (GymSync AI) permanently visible
    if (!conversationMap.has('GymSync AI')) {
      conversationMap.set('GymSync AI', {
        id: 'GymSync AI',
        name: 'GymSync AI',
        role: 'Coach, Nutrition & Gym Support',
        lastMessage: 'Ask me anything about workouts, diet, or gym support!',
        lastMessageTime: new Date(),
        isRead: true,
        unreadCount: 0
      });
    }

    res.json(Array.from(conversationMap.values()));
  } catch (error) {
    console.error('getConversations error:', error);
    res.status(500).json({ message: 'Failed to fetch conversations' });
  }
};

// @desc    Send a message (Supports P2P, unified GymSync AI, and Gym Support)
// @route   POST /api/chat
// @access  Private
export const sendMessage = async (req, res) => {
  const { receiver, text, userContext = {}, currentPlan = null, currentWorkout = null } = req.body;
  const sender = req.user?.name;

  if (!receiver || !text?.trim()) {
    return res.status(400).json({ message: 'Receiver and text message are required' });
  }

  const rawText = text.trim();
  const normalizedReceiver = normalizeContact(receiver);
  const isGymSyncAi = normalizedReceiver === 'GymSync AI' || SYSTEM_CONTACTS.has(normalizedReceiver) || ALL_SYSTEM_NAMES.includes(normalizedReceiver);

  try {
    if (isGymSyncAi) {
      const userRole = req.user?.role || 'User';
      const normalizedRole = String(userRole).trim().toLowerCase();
      const isConsumer = ['user', 'member', 'guest'].includes(normalizedRole) || !userRole;

      // ROLE-BASED ACCESS CONTROL (RBAC) SECURITY GATE:
      // Prevent trainees/members from asking for or accessing gym owner/admin internal confidential data.
      const isAdminInternalQuery = (txt) => {
        const t = txt.toLowerCase();
        // 1. Admin/Superadmin credentials, passwords, backend access
        if (/\b(?:admin\s*(?:password|credential|secret|token|login|key|access|panel|portal)|superadmin|sudo|db\s*access|api\s*key)\b/i.test(t)) return true;
        // 2. Gym financials, revenue, owner earnings, profit margin, total collection
        if (/\b(?:revenue|turnover|profit\s*margin|kitna\s*kamata|kitna\s*munafa)\b/i.test(t) ||
            (/\b(?:gym|owner)\b/i.test(t) && /\b(?:earning|earnings|income|profit|profits|revenue|salary|finances|financials|bank\s*details|accounts?)\b/i.test(t))) return true;
        // 3. Other members' private data, user list, passwords, phone numbers, emails
        if (/\b(?:other\s*members?|all\s*users?|members?\s*list|user\s*database|dusre\s*(?:members|users)|phone\s*numbers?|email\s*list|users?\s*passwords?)\b/i.test(t)) return true;
        // 4. Confidential complaints or moderation records of other members
        if (/\b(?:all\s*complaints|other\s*(?:users'|people's)?\s*complaints|moderation\s*logs?|moderator\s*notes)\b/i.test(t)) return true;
        return false;
      };

      if (isConsumer && isAdminInternalQuery(rawText)) {
        const isUrdu = /\b(?:kya|hai|batao|apna|mujhe|kaise|nahi|nhi|chahiye|kitna|kamata|karta|mein|ko|aur|se)\b/i.test(rawText);
        const refusalText = isUrdu
          ? `🔒 **رسائی محدود ہے (Role-Based Restriction)**:\n\nAap **Gym Member / Trainee** k tor par logged in hain. Aap ko sirf apnay workouts, exercise guidance, diet/macros tracking, gym timings, aur personal support tickets ki maloomat dastiyab hain.\n\nGym ki internal administration, financial revenue, doosray members ka data, aur admin controls sirf authorized gym management k liye hain.`
          : `🔒 **Access Restricted (Role-Based Access Control)**:\n\nYou are logged in with the **Gym Member / Trainee** role. Your access is restricted to trainee features including workout routines, exercise technique guidance, diet & macro tracking, public gym amenities/timings, and your personal support inquiries.\n\nInternal gym management data, revenue figures, member directories, and administrative controls are restricted to authorized gym management and administrators.`;

        const userMessage = await Message.create({
          sender,
          senderId: req.user?._id || null,
          receiver: 'GymSync AI',
          text: rawText,
          isRead: true
        });

        const aiMessage = await Message.create({
          sender: 'GymSync AI',
          receiver: sender,
          receiverId: req.user?._id || null,
          text: refusalText,
          suggestions: ['🏋️ Today\'s Workout', '🥗 Check Diet & Macros', '🏢 Gym Timings & Amenities'],
          structuredAction: { type: 'ACCESS_RESTRICTED', role: userRole },
          isRead: false
        });

        return res.status(201).json({
          ...userMessage.toObject(),
          aiReply: aiMessage,
          content: refusalText,
          suggestions: ['🏋️ Today\'s Workout', '🥗 Check Diet & Macros', '🏢 Gym Timings & Amenities'],
          structuredAction: { type: 'ACCESS_RESTRICTED', role: userRole }
        });
      }

      // Check if user specifically asks to file a complaint / lodge a support ticket or target Gym Support
      const rawReceiverLower = String(receiver || '').toLowerCase().trim();
      const isExplicitGymSupport = rawReceiverLower === 'gym support' || rawReceiverLower === 'gym' || rawReceiverLower === 'gymsupport';
      const isComplaintOrTicket = isExplicitGymSupport ||
        /\b(?:complaint|shikayat|ticket|helpdesk|broken|damaged|kharab|kharaab|repair|masla|treadmill|display\s*is\s*flickering|emergency\s*stop)\b/i.test(rawText);

      if (isComplaintOrTicket && isConsumer) {
        let complaint = await Complaint.findOne({
          reporterName: sender,
          status: 'Pending'
        });

        if (!complaint) {
          const ticketId = `TICKET-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
          complaint = await Complaint.create({
            complaintId: ticketId,
            reporterName: sender,
            reporterId: req.user?._id || new (await import('mongoose')).default.Types.ObjectId(),
            reporterEmail: req.user?.email || '',
            category: 'General Support',
            reason: 'Support Inquiry via GymSync AI',
            description: rawText,
            status: 'Pending',
            chatMessages: [{
              senderName: sender,
              role: userRole,
              text: rawText,
              timestamp: new Date()
            }]
          });
        } else {
          complaint.chatMessages.push({
            senderName: sender,
            role: userRole,
            text: rawText,
            timestamp: new Date()
          });
          await complaint.save();
        }

        const replyText = `🎫 **Support Ticket #${complaint.complaintId} Registered**\n\nI have registered your support inquiry with the gym team. You will receive updates directly here or in the Complaints section.\n\nMeanwhile, feel free to ask me anything about your workouts, nutrition, or gym amenities!`;

        const supportSystemName = isExplicitGymSupport ? 'Gym Support' : 'GymSync AI';

        const userMessage = await Message.create({
          sender,
          senderId: req.user?._id || null,
          receiver: supportSystemName,
          text: rawText,
          isRead: true
        });

        const supportReply = await Message.create({
          sender: supportSystemName,
          receiver: sender,
          receiverId: req.user?._id || null,
          text: replyText,
          suggestions: ['🏋️ Today\'s Workout', '🥗 Check Diet & Macros', '📋 View My Complaints'],
          structuredAction: { type: 'TICKET_CREATED', ticketId: complaint.complaintId },
          isRead: false
        });

        return res.status(201).json({
          ...userMessage.toObject(),
          ticketId: complaint.complaintId,
          content: replyText,
          aiReply: supportReply,
          supportReply,
          suggestions: ['🏋️ Today\'s Workout', '🥗 Check Diet & Macros', '📋 View My Complaints'],
          structuredAction: { type: 'TICKET_CREATED', ticketId: complaint.complaintId }
        });
      }

      // Fetch recent history before saving new turn
      const pastMessages = await Message.find({
        $or: [
          { senderId: req.user?._id || null, receiver: { $in: ALL_SYSTEM_NAMES } },
          { sender: { $in: ALL_SYSTEM_NAMES }, receiverId: req.user?._id || null },
          { sender: sender, receiver: { $in: ALL_SYSTEM_NAMES } },
          { sender: { $in: ALL_SYSTEM_NAMES }, receiver: sender }
        ]
      }).sort({ createdAt: -1 }).limit(12).lean();

      pastMessages.reverse();

      const historyFormatted = pastMessages.map(m => ({
        role: ALL_SYSTEM_NAMES.includes(m.sender) ? 'assistant' : 'user',
        content: m.text
      }));

      const userMessage = await Message.create({
        sender,
        senderId: req.user?._id || null,
        receiver: 'GymSync AI',
        text: rawText,
        isRead: true
      });

      const mergedContext = {
        name: req.user?.name,
        email: req.user?.email,
        role: userRole,
        ...userContext
      };

      const aiResult = await executeCoachPipeline({
        userId: req.user?._id || null,
        message: rawText,
        assistantPersona: 'unified',
        userContext: mergedContext,
        history: historyFormatted,
        currentPlan,
        currentWorkout
      });

      const suggestions = aiResult.suggestions || aiResult.structuredAction?.suggestions || [];

      const aiMessage = await Message.create({
        sender: 'GymSync AI',
        receiver: sender,
        receiverId: req.user?._id || null,
        text: aiResult.content,
        suggestions,
        structuredAction: aiResult.structuredAction || null,
        isRead: false
      });

      return res.status(201).json({
        ...userMessage.toObject(),
        aiReply: aiMessage,
        content: aiResult.content,
        suggestions,
        structuredAction: aiResult.structuredAction
      });
    }

    // Standard peer-to-peer message — resolve the recipient's ObjectId so the
    // conversation stays intact even if either party is renamed later.
    const recipientUser = await findAccountByName(normalizedReceiver, { select: '_id', includeAdmin: true, lean: true });

    if (!recipientUser) {
      return res.status(404).json({ message: 'Recipient not found' });
    }

    const message = await Message.create({
      sender,
      senderId: req.user?._id || null,
      receiver: normalizedReceiver,
      receiverId: recipientUser._id,
      text: rawText,
      isRead: false
    });

    res.status(201).json(message);
  } catch (error) {
    console.error('sendMessage error:', error);
    res.status(500).json({ message: 'Failed to send message' });
  }
};

export default {
  getUnreadChatCount,
  getConversation,
  markConversationRead,
  getConversations,
  sendMessage
};
