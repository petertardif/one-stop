import { Gift } from 'lucide-react'

/** Christmas › Wishlist: placeholder until the feature is built. */
export function Wishlist() {
  return (
    <div className="empty-state wishlist-placeholder">
      <Gift size={40} />
      <p className="empty-state__text">Wishlists are coming soon 🎁</p>
    </div>
  )
}
