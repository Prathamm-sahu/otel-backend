import { NextFunction, Request, Response } from "express";
import {  endContext, withRequestContext } from '@km/common';

export type RequestContextValue = {
    authorization: string;
    session: {
        sub: string;
        crm_hash: string;
        user_id: string;
        name: string;
        email: string;
    }
}

export function startRequestContext() {
    return (req: Request, res: Response, next: NextFunction) => {
        withRequestContext(() => {
            next();
        });
    };
}

export function endRequestContext() {
    return (req: Request, res: Response, next: NextFunction) => {
        endContext();
        next();
    };
}
