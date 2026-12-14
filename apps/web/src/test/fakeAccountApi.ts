import type { CustomTargets, ProfileUpdate, Targets, TargetsPreview } from '../features/perfil/api';
import type { Me } from '../lib/session';
import type { FetchHandler } from './mockFetch';
import { errorResponse, jsonResponse } from './responses';

export const PASSWORD = 'una clave larga';

const USER = {
  id: '8d6c8f0e-2c4f-4a7a-9d2e-3f1b6a5c9e10',
  email: 'arka@correo.com',
  display_name: 'Arka',
};

/** Case A of the spec (section 4.3). */
export const CASE_A_TARGETS: Targets = {
  effective_from: '2026-09-24',
  kcal: 3280,
  protein_g: 135,
  carbs_g: 480,
  fat_g: 91,
  fiber_g: 46,
  is_custom: false,
  floor_applied: false,
};

export const CASE_A_PREVIEW: TargetsPreview = {
  bmr: 1743.75,
  tdee: 3007.97,
  adjustment: 275,
  kcal: 3280,
  protein_g: 135,
  carbs_g: 480,
  fat_g: 91,
  fiber_g: 46,
  floor_applied: false,
  warning: null,
};

export const MEMBER: Me = {
  user: USER,
  profile: {
    sex: 'male',
    birth_date: '2005-03-10',
    height_cm: 175,
    activity_level: 'high',
    goal: 'gain',
    goal_rate_kg_week: 0.25,
    protein_g_per_kg: 1.8,
    fat_pct: 25,
    timezone: 'America/Lima',
    weight_kg: 75,
  },
  current_targets: CASE_A_TARGETS,
  onboarding_completed: true,
};

export const NEWCOMER: Me = {
  user: USER,
  profile: null,
  current_targets: null,
  onboarding_completed: false,
};

function unauthorized(): Response {
  return errorResponse(401, 'unauthorized', 'Inicia sesión para continuar.');
}

function saveProfile(me: Me, { weight_kg, ...profile }: ProfileUpdate): Me {
  const weight = weight_kg ?? me.profile?.weight_kg ?? null;
  return {
    ...me,
    profile: { ...profile, timezone: 'America/Lima', weight_kg: weight } as Me['profile'],
    current_targets: me.current_targets?.is_custom ? me.current_targets : CASE_A_TARGETS,
    onboarding_completed: true,
  };
}

function customize(targets: CustomTargets): Targets {
  return {
    ...CASE_A_TARGETS,
    ...targets,
    fiber_g: Math.round((targets.kcal * 14) / 1000),
    is_custom: true,
  };
}

/**
 * Answers like the account endpoints and remembers the session, so a test can go from the
 * login to the profile. `initialMe` is who is signed in at the start; null is nobody.
 */
export function createAccountApi(initialMe: Me | null): FetchHandler {
  let me = initialMe;

  return (url, { method, body }) => {
    const endpoint = `${method} ${url.pathname.replace('/api/v1', '')}`;
    if (endpoint === 'POST /auth/login') {
      const { email, password } = body as { email: string; password: string };
      if (email !== USER.email || password !== PASSWORD) {
        return errorResponse(401, 'unauthorized', 'Correo o contraseña incorrectos.');
      }
      me = MEMBER;
      return jsonResponse({ user: me.user });
    }
    if (endpoint === 'POST /auth/register') {
      const { email, display_name } = body as { email: string; display_name: string };
      if (email === USER.email) {
        const message = 'Ya existe una cuenta con ese correo.';
        return errorResponse(409, 'conflict', message, { email: message });
      }
      me = { ...NEWCOMER, user: { ...USER, email, display_name } };
      return jsonResponse({ user: me.user }, 201);
    }
    if (!/^\w+ \/(auth|profile|targets)\b/.test(endpoint)) {
      return undefined;
    }
    if (!me) {
      return unauthorized();
    }
    switch (endpoint) {
      case 'GET /auth/me':
        return jsonResponse(me);
      case 'POST /auth/logout':
        me = null;
        return new Response(null, { status: 204 });
      case 'PUT /profile':
        me = saveProfile(me, body as ProfileUpdate);
        return jsonResponse(me.profile);
      case 'POST /targets/preview':
        return jsonResponse(CASE_A_PREVIEW);
      case 'PUT /targets/current':
        me = { ...me, current_targets: customize(body as CustomTargets) };
        return jsonResponse(me.current_targets);
      case 'POST /targets/reset':
        me = { ...me, current_targets: CASE_A_TARGETS };
        return jsonResponse(me.current_targets);
    }
  };
}
