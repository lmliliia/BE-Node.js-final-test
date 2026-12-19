import { UserDoc } from '../models/User';

declare global {
    namespace Express {
        interface Request {
            /** Встановлюється authenticate. Після optionalAuth може бути відсутнім — перевіряйте перед використанням. */
            user: UserDoc;
            permissions: string[];
            can: (permission: string) => boolean;
        }
    }
}
export {};
