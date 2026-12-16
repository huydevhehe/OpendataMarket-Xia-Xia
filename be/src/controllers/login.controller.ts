import { Request, Response } from 'express'
import { loginService } from '../services/login.service'
import { sendError } from '../utils/httpError'

export const loginController = async (req: Request, res: Response) => {
    const { email, password } = req.body ?? {}

    try {
        const token = await loginService(email, password)
        res.json({ token })
    } catch (err) {
        sendError(res, err)
    }
}
