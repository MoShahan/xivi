import { escapeRegex, parseAdminPagePagination } from "../lib/adminPagination.js"
import { adminPostSortSpec, parseAdminPostSort } from "../lib/adminSort.js"
import { DEFAULT_AVATAR_COLOR } from "../lib/profileColors.js"
import Post from "../models/Post.js"
import User from "../models/User.js"

const DESCRIPTION_PREVIEW = 160

/**
 * GET /admin/posts?q=&sort=&order=&page=&limit=
 * sort: createdAt | likes | comments
 * order: asc | desc
 */
export const listAdminPosts = async (req, res, next) => {
  try {
    const { limit, page, skip } = parseAdminPagePagination(req.query)
    const { sort, order } = parseAdminPostSort(req.query)
    const q = typeof req.query.q === "string" ? req.query.q.trim() : ""

    const filter = { isHiddenByAdmin: { $ne: true } }
    if (q) {
      filter.description = new RegExp(escapeRegex(q), "i")
    }

    const docs = await Post.aggregate([
      { $match: filter },
      {
        $addFields: {
          likeCount: {
            $size: {
              $objectToArray: { $ifNull: ["$likes", {}] },
            },
          },
          commentCount: {
            $size: {
              $filter: {
                input: { $ifNull: ["$comments", []] },
                as: "c",
                cond: { $ne: ["$$c.isHiddenByAdmin", true] },
              },
            },
          },
        },
      },
      { $sort: adminPostSortSpec(sort, order) },
      { $skip: skip },
      { $limit: limit + 1 },
      {
        $project: {
          userId: 1,
          description: 1,
          url: 1,
          createdAt: 1,
          likeCount: 1,
          commentCount: 1,
        },
      },
    ])

    const hasMore = docs.length > limit
    const pageDocs = hasMore ? docs.slice(0, limit) : docs

    const authorIds = [...new Set(pageDocs.map(p => String(p.userId)).filter(Boolean))]
    const authors = authorIds.length
      ? await User.find({ _id: { $in: authorIds } })
          .select("_id firstName lastName picturePath avatarColor")
          .lean()
      : []
    const authorById = Object.fromEntries(authors.map(u => [String(u._id), u]))

    res.status(200).json({
      posts: pageDocs.map(p => {
        const author = authorById[String(p.userId)]
        const description = typeof p.description === "string" ? p.description : ""
        return {
          _id: String(p._id),
          userId: String(p.userId),
          description:
            description.length > DESCRIPTION_PREVIEW
              ? `${description.slice(0, DESCRIPTION_PREVIEW)}...`
              : description,
          url: p.url || "",
          createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
          likeCount: p.likeCount || 0,
          commentCount: p.commentCount || 0,
          user: author
            ? {
                _id: String(author._id),
                firstName: author.firstName,
                lastName: author.lastName,
                picturePath: author.picturePath || "",
                avatarColor: author.avatarColor || DEFAULT_AVATAR_COLOR,
              }
            : null,
        }
      }),
      page,
      hasMore,
      sort,
      order,
    })
  } catch (e) {
    next(e)
  }
}
