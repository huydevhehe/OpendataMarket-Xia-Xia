import bcrypt from 'bcrypt'
import { createToken } from '../utils/jwt'
import prisma from '../utils/prisma'
import { badRequest, conflict, optionalString, requireString } from '../utils/httpError'

export const registerService = async (data: any) => {
    const email = requireString(data?.email, 'Email', 200)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Email không hợp lệ')
    if (typeof data.password !== 'string' || data.password.length < 6) {
        throw badRequest('Mật khẩu phải có ít nhất 6 ký tự')
    }

    const phone_number = optionalString(data.phone_number, 'Số điện thoại', 30) ?? undefined
    const bank_account = optionalString(data.bank_account, 'Số tài khoản', 50) ?? undefined
    const bank_name = optionalString(data.bank_name, 'Tên ngân hàng', 100) ?? undefined
    const wallet_address = optionalString(data.wallet_address, 'Địa chỉ ví', 100) ?? undefined
    const full_name = optionalString(data.full_name, 'Họ tên', 100) ?? undefined

    if (await prisma.user.findUnique({ where: { email } })) throw conflict('Email đã tồn tại')
    if (phone_number && await prisma.user.findUnique({ where: { phone_number } })) {
        throw conflict('Số điện thoại đã tồn tại')
    }
    if (bank_account && await prisma.user.findUnique({ where: { bank_account } })) {
        throw conflict('Tài khoản ngân hàng đã tồn tại')
    }
    if (wallet_address && await prisma.user.findUnique({ where: { wallet_address } })) {
        throw conflict('Ví đã được đăng ký')
    }

    // Đăng ký công khai luôn là buyer. Muốn thành seller phải qua /seller/verification và được admin duyệt.
    const newUser = await prisma.user.create({
        data: {
            wallet_address,
            email,
            password: await bcrypt.hash(data.password, 10),
            phone_number,
            bank_account,
            bank_name,
            full_name,
            role: 'buyer',
            wallet: { create: {} },
        },
    })

    const token = createToken({
        user_id: newUser.user_id,
        role: newUser.role,
        wallet_address: newUser.wallet_address || undefined,
        email: newUser.email || undefined,
        name: newUser.full_name || undefined,
    })

    return { message: 'Đăng ký thành công', token }
}
