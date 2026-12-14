import { Comment } from '../models/Comment.js';
import { Bug } from '../models/Bug.js';
import { DebugHistory } from '../models/DebugHistory.js';
import { ApiError } from '../utils/ApiError.js';
import { getIO } from '../config/socket.js';
import { sendBugNotificationEmail } from '../services/emailService.js';

const verifyBugAccess = async (bugId, user) => {
  const bug = await Bug.findById(bugId)
    .populate('reporter', 'name email')
    .populate('assignee', 'name email');
  if (!bug) {
    throw new ApiError(404, 'Bug not found');
  }
  if (
    user.role === 'reporter' &&
    String(bug.reporter?._id || bug.reporter) !== String(user._id)
  ) {
    throw new ApiError(403, 'You do not have access to this bug thread');
  }
  return bug;
};

export const getCommentsByBug = async (req, res, next) => {
  try {
    await verifyBugAccess(req.params.bugId, req.user);

    const comments = await Comment.find({ bug: req.params.bugId })
      .populate('author', 'name email role')
      .sort({ createdAt: 1 });

    res.json({ success: true, comments });
  } catch (error) {
    next(error);
  }
};

export const addComment = async (req, res, next) => {
  try {
    const { body } = req.body;
    const { bugId } = req.params;

    if (!body || !body.trim()) {
      return next(new ApiError(400, 'Comment body is required'));
    }

    const bug = await verifyBugAccess(bugId, req.user);

    const comment = await Comment.create({
      bug: bugId,
      author: req.user._id,
      body: body.trim(),
    });

    const populated = await comment.populate('author', 'name email role');

    const historyEntry = await DebugHistory.create({
      bug: bugId,
      actor: req.user._id,
      action: 'comment_added',
      details: `${req.user.name} added a comment`,
    });
    const populatedHistory = await historyEntry.populate('actor', 'name email role');

    const io = getIO();
    if (io) {
      io.to(`bug:${bugId}`).emit('comment:created', populated);
      io.to(`bug:${bugId}`).emit('bug:history', populatedHistory);
    }

    const notifyTarget =
      req.user.role === 'reporter' ? bug.assignee : bug.reporter;
    if (notifyTarget?.email && String(notifyTarget._id) !== String(req.user._id)) {
      sendBugNotificationEmail({
        to: notifyTarget.email,
        subject: `[New Comment] ${bug.title}`,
        html: `<p>Hi ${notifyTarget.name},</p><p><strong>${req.user.name}</strong> commented on <strong>${bug.title}</strong>:</p><blockquote>${body.trim()}</blockquote>`,
      }).catch(() => {});
    }

    res.status(201).json({ success: true, comment: populated });
  } catch (error) {
    next(error);
  }
};
