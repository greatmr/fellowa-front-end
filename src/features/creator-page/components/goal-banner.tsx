'use client'

import Image from 'next/image'
import { useState } from 'react'

/**
 * The goal's framed image (BE-USER-11; presentation `CreatorGoalCard`
 * :53-64 @ af4966f): a banner across the top of the card, gone if it fails
 * to load. Decorative: the goal's title follows it. Mount it with
 * `key={src}`, so a new image gets a fresh try.
 */
export function GoalBanner({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <div className="relative h-40 w-full overflow-hidden bg-muted">
      {/* The bucket host is not in `images.remotePatterns`; served as is. */}
      <Image
        src={src}
        alt=""
        fill
        unoptimized
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"
      />
    </div>
  )
}
