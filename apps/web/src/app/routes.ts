import type { RouteObject } from 'react-router';

import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { TodayPage } from '../features/diary/TodayPage';
import { AddFoodPage } from '../features/foods/AddFoodPage';
import { FoodDetailPage } from '../features/foods/FoodDetailPage';
import { NewFoodPage } from '../features/foods/NewFoodPage';
import { WelcomePage } from '../features/onboarding/WelcomePage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { ProgressPage } from '../features/progress/ProgressPage';
import { AppLayout } from './AppLayout';
import { NotFoundPage } from './NotFoundPage';
import { PublicLayout } from './PublicLayout';

// Spec section 8.1. Access screens go without the navigation bar.
export const routes: RouteObject[] = [
  {
    Component: PublicLayout,
    children: [
      { path: '/login', Component: LoginPage },
      { path: '/registro', Component: RegisterPage },
      { path: '/bienvenida', Component: WelcomePage },
    ],
  },
  {
    Component: AppLayout,
    children: [
      { path: '/', Component: TodayPage },
      { path: '/agregar', Component: AddFoodPage },
      { path: '/alimentos/nuevo', Component: NewFoodPage },
      { path: '/alimentos/:id', Component: FoodDetailPage },
      { path: '/progreso', Component: ProgressPage },
      { path: '/perfil', Component: ProfilePage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
