// utils/jwt.ts

import jwt from 'jsonwebtoken'
import { JWT_SECRET } from './env'

export function createToken(user: {
    user_id: string
    role: string
    wallet_address?: string
    email?: string
    name?: string
}) {
    const payload: any = {
        user_id: user.user_id,
        role: user.role
    }

    if (user.wallet_address) payload.wallet_address = user.wallet_address
    if (user.email) payload.email = user.email
    if (user.name) payload.name = user.name

    return jwt.sign(payload, JWT_SECRET, {
        expiresIn: '24h' // Token có hiệu lực 24 giờ
    })
}
