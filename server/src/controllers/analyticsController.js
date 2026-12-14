import { Bug } from '../models/Bug.js';

export const getAnalyticsSummary = async (req, res, next) => {
  try {
    const matchStage =
      req.user.role === 'reporter' ? [{ $match: { reporter: req.user._id } }] : [];
    const baseFilter = req.user.role === 'reporter' ? { reporter: req.user._id } : {};

    const [totalBugs, byStatus, bySeverity, byCategory, resolvedDocs, recentBugs] =
      await Promise.all([
        Bug.countDocuments(baseFilter),
        Bug.aggregate([
          ...matchStage,
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        Bug.aggregate([
          ...matchStage,
          { $group: { _id: '$severity', count: { $sum: 1 } } },
        ]),
        Bug.aggregate([
          ...matchStage,
          { $group: { _id: '$category', count: { $sum: 1 } } },
        ]),
        Bug.find({
          ...baseFilter,
          resolvedAt: { $ne: null },
        }).select('createdAt resolvedAt'),
        Bug.find(baseFilter)
          .populate('reporter', 'name email role')
          .populate('assignee', 'name email role')
          .sort({ createdAt: -1 })
          .limit(5),
      ]);

    const resolvedCount =
      (byStatus.find((s) => s._id === 'resolved')?.count || 0) +
      (byStatus.find((s) => s._id === 'closed')?.count || 0);

    const openCriticalCount = await Bug.countDocuments({
      ...baseFilter,
      severity: 'critical',
      status: { $nin: ['resolved', 'closed'] },
    });

    const avgResolutionHours =
      resolvedDocs.length > 0
        ? Math.round(
            (resolvedDocs.reduce(
              (acc, doc) => acc + (doc.resolvedAt - doc.createdAt) / 3600000,
              0
            ) /
              resolvedDocs.length) *
              10
          ) / 10
        : 0;

    res.json({
      success: true,
      analytics: {
        totalBugs,
        resolvedCount,
        openCriticalCount,
        avgResolutionHours,
        resolutionRate: totalBugs ? Math.round((resolvedCount / totalBugs) * 100) : 0,
        byStatus,
        bySeverity,
        byCategory,
        recentBugs,
      },
    });
  } catch (error) {
    next(error);
  }
};
