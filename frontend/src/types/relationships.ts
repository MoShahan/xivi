export type UserRelationship = {
  isSelf?: boolean
  isFriend: boolean
  isFollowing: boolean
  outgoingRequestId: string | null
  incomingRequestId: string | null
  blockedByMe?: boolean
}

/** Effective privacy permissions for the viewer toward a target user. */
export type RelationshipPermissions = {
  canSeeFriendsCount: boolean
  canSeeFriendsList: boolean
  canSeeFollowersCount: boolean
  canSeeFollowersList: boolean
  canSeeFollowingCount: boolean
  canSeeFollowingList: boolean
  canSeeLastSeen: boolean
  canMessage: boolean
  canComment: boolean
  canMention: boolean
}

export type FriendRequestUser = {
  _id: string
  firstName?: string
  lastName?: string
  picturePath?: string
  avatarColor?: string
}

export type FriendRequestItem = {
  _id: string
  from: string
  to: string
  status: string
  createdAt?: string
  user: FriendRequestUser | null
}
