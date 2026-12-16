import bcrypt from 'bcrypt'
import { createToken } from '../utils/jwt'
import prisma from '../utils/prisma'
import { badRequest, forbidden, HttpError } from '../utils/httpError'

const WRONG_CREDENTIALS = 'Email hoặc mật khẩu không đúng'

export const loginService = async (email: unknown, password: unknown) => {
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
        throw badRequest('Vui lòng nhập email và mật khẩu')
    }

    const user = await prisma.user.findUnique({ where: { email: email.trim() } })
    // Cùng một thông báo cho "không có email" và "sai mật khẩu" để không lộ tài khoản nào tồn tại
    if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
        throw new HttpError(401, WRONG_CREDENTIALS)
    }
    if (!user.is_active) {
        throw forbidden('Tài khoản đã bị khoá')
    }

    return createToken({
        user_id: user.user_id,
        role: user.role,
        wallet_address: user.wallet_address || undefined,
        email: user.email || undefined,
        name: user.full_name || undefined,
    })
}
