import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';

import { primaryButton, textButton } from '../../components/buttonStyles';
import { CampoContrasena } from '../../components/CampoContrasena';
import { CampoTexto } from '../../components/CampoTexto';
import { MensajeError } from '../../components/MensajeError';
import { showApiError } from '../../lib/formErrors';
import { REQUIRED_MESSAGE } from '../../lib/numberField';
import { useSession } from '../../lib/session';
import { useLogin } from './api';

const loginSchema = z.object({
  email: z.string().trim().min(1, REQUIRED_MESSAGE),
  password: z.string().min(1, REQUIRED_MESSAGE),
});

export function PaginaIniciarSesion() {
  const login = useLogin();
  const hasExpired = useSession().data?.status === 'expired';
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit((credentials) => {
    login.mutate(credentials, { onError: (error) => showApiError(form, error) });
  });

  return (
    <>
      <title>Iniciar sesión · ArkaFood</title>
      <h1 className="headline text-2xl">Iniciar sesión</h1>
      {hasExpired && (
        <p role="status" className="mt-4 border-l-4 border-accent py-1 pl-3">
          Tu sesión terminó. Inicia sesión de nuevo.
        </p>
      )}
      <form noValidate onSubmit={(event) => void submit(event)} className="mt-6 grid gap-5">
        <CampoTexto
          label="Correo"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          error={errors.email?.message}
          {...form.register('email')}
        />
        <CampoContrasena
          autoComplete="current-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
        {errors.root?.message && (
          <div role="alert">
            <MensajeError>{errors.root.message}</MensajeError>
          </div>
        )}
        <button type="submit" className={`${primaryButton} w-full`} disabled={login.isPending}>
          {login.isPending ? 'Iniciando sesión…' : 'Iniciar sesión'}
        </button>
      </form>
      <p className="mt-6 flex flex-wrap items-center gap-x-2 text-ink-soft">
        ¿Aún no tienes cuenta?
        <Link to="/registro" className={textButton}>
          Crear cuenta
        </Link>
      </p>
    </>
  );
}
