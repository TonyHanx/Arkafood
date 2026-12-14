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
import { useRegister } from './api';

const registerSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, REQUIRED_MESSAGE)
    .max(50, 'Debe tener como máximo 50 caracteres.'),
  email: z
    .string()
    .trim()
    .min(1, REQUIRED_MESSAGE)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Escribe un correo válido, como nombre@correo.com.'),
  password: z
    .string()
    .min(1, REQUIRED_MESSAGE)
    .min(8, 'Debe tener al menos 8 caracteres.')
    .max(128, 'Debe tener como máximo 128 caracteres.'),
});

export function PaginaCrearCuenta() {
  const registerAccount = useRegister();
  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { display_name: '', email: '', password: '' },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit((account) => {
    registerAccount.mutate(account, { onError: (error) => showApiError(form, error) });
  });

  return (
    <>
      <title>Crear cuenta · ArkaFood</title>
      <h1 className="headline text-2xl">Crear cuenta</h1>
      <p className="mt-2 text-ink-soft">
        Registra lo que comes en tu día a día y mira tus kcal, tus macros y de dónde viene tu
        proteína.
      </p>
      <form noValidate onSubmit={(event) => void submit(event)} className="mt-6 grid gap-5">
        <CampoTexto
          label="¿Cómo te llamas?"
          autoComplete="given-name"
          error={errors.display_name?.message}
          {...form.register('display_name')}
        />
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
          autoComplete="new-password"
          hint="Al menos 8 caracteres."
          error={errors.password?.message}
          {...form.register('password')}
        />
        {errors.root?.message && (
          <div role="alert">
            <MensajeError>{errors.root.message}</MensajeError>
          </div>
        )}
        <button
          type="submit"
          className={`${primaryButton} w-full`}
          disabled={registerAccount.isPending}
        >
          {registerAccount.isPending ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>
      <p className="mt-6 flex flex-wrap items-center gap-x-2 text-ink-soft">
        ¿Ya tienes cuenta?
        <Link to="/login" className={textButton}>
          Iniciar sesión
        </Link>
      </p>
    </>
  );
}
