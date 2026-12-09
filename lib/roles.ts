/** Parents (admin + partner_admin) edit household data; everyone else views. Client-safe. */
export const isParent = (role: string | undefined) => role === 'admin' || role === 'partner_admin'
