import { Request, Response } from 'express'
import { registerService } from '../services/register.service'
import { sendError } from '../utils/httpError'

export const registerController = async (req: Request, res: Response) => {
    try {
        const result = await registerService(req.body ?? {})
        res.status(201).json(result)
    } catch (err) {
        sendError(res, err)
    }
}
