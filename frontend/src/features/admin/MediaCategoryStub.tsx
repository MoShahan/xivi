"use client"

import { Box } from "@mui/material"

import EmptyState from "@/components/EmptyState"

type MediaCategoryStubProps = {
  kindLabel: string
}

const MediaCategoryStub = ({ kindLabel }: MediaCategoryStubProps) => {
  return (
    <Box sx={{ pt: 1 }}>
      <EmptyState
        title={`${kindLabel} not available yet`}
        description="Uploads of this type are not enabled yet. When they are, they will appear here for moderation."
      />
    </Box>
  )
}

export default MediaCategoryStub
