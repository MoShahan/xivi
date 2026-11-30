import { hasPostMediaUrl, parseMediaKind, parseMediaStatus } from "../lib/adminMedia.js"
import { parseAdminPagePagination } from "../lib/adminPagination.js"
import { DEFAULT_AVATAR_COLOR } from "../lib/profileColors.js"
import Post from "../models/Post.js"
import User from "../models/User.js"

const DESCRIPTION_PREVIEW = 160

/**
 * GET /admin/media?kind=&status=&page=&limit=
 * kind: image | video | gif | audio (required)
 * status: visible | hidden | all
 *
 * Only `image` returns rows today (non-empty Post.url). Other kinds return an empty page
 * until those upload types exist.
 */
export const listAdminMedia = async (req, res, next) => {
  try {
    const kind = parseMediaKind(req.query.kind)
    if (!kind) {
      return res.status(400).json({ error: "kind must be image, video, gif, or audio" })
    }

    const status = parseMediaStatus(req.query.status)
    const { limit, page, skip } = parseAdminPagePagination(req.query)

    if (kind !== "image") {
      return res.status(200).json({
        items: [],
        kind,
        status,
        page,
        hasMore: false,
      })
    }

    const filter = {
      url: { $exists: true, $nin: [null, ""] },
    }
    if (status === "visible") {
      filter.isHiddenByAdmin = { $ne: true }
    } else if (status === "hidden") {
      filter.isHiddenByAdmin = true
    }

    const docs = await Post.find(filter)
      .select("_id userId description url createdAt isHiddenByAdmin")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit + 1)
      .lean()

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
      items: pageDocs
        .filter(p => hasPostMediaUrl(p.url))
        .map(p => {
          const author = authorById[String(p.userId)]
          const description = typeof p.description === "string" ? p.description : ""
          return {
            _id: String(p._id),
            url: p.url || "",
            mediaKind: "image",
            description:
              description.length > DESCRIPTION_PREVIEW
                ? `${description.slice(0, DESCRIPTION_PREVIEW)}...`
                : description,
            createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
            isHiddenByAdmin: Boolean(p.isHiddenByAdmin),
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
      kind,
      status,
      page,
      hasMore,
    })
  } catch (e) {
    next(e)
  }
}
