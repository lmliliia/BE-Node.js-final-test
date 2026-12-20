import { Router } from 'express';
import env from '../config/env';
import auth from './auth';
import users from './users';
import catalog from './catalog';
import currency from './currency';
import adverts from './adverts';

export interface AppModule { name: string; path: string; router: Router }

// Реєстр модулів. Додати новий = створити папку + рядок тут.
// Вимкнути = DISABLED_MODULES=name1,name2 у .env (без зміни коду).
const all: AppModule[] = [auth, users, catalog, currency, adverts];

export default (): AppModule[] => all.filter((m) => !env.disabledModules.includes(m.name));
