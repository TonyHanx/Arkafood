import { zodResolver } from '@hookform/resolvers/zod';
import { type FormEvent, useLayoutEffect, useRef } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router';

import { primaryButton, secondaryButton } from '../../components/buttonStyles';
import { BotonCerrarSesion } from '../acceso/BotonCerrarSesion';
import {
  EMPTY_PROFILE,
  type ProfileFormInput,
  type ProfileFormOutput,
  profileSchema,
} from '../perfil/profileForm';
import { ProgresoPasos } from './ProgresoPasos';
import { ResumenMetas } from './ResumenMetas';
import { furthestStep, STEPS } from './steps';

const STEP_PARAM = 'paso';

function stepPath(step: number): string {
  return step === 1 ? '/bienvenida' : `/bienvenida?${STEP_PARAM}=${step}`;
}

/**
 * One form for every step, so going back never loses an answer. The step lives in the URL
 * for the phone's back button; the answers stay in memory only, so a reload starts over.
 */
export function PaginaBienvenida() {
  const form = useForm<ProfileFormInput, unknown, ProfileFormOutput>({
    resolver: zodResolver(profileSchema),
    defaultValues: EMPTY_PROFILE,
  });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedStep = Number(searchParams.get(STEP_PARAM) ?? 1);
  const answers = form.getValues();
  const step = Math.min(Math.max(Math.trunc(requestedStep), 1) || 1, furthestStep(answers));
  const current = STEPS[step - 1];
  const title = current?.title ?? 'Tus metas diarias';

  const headingRef = useRef<HTMLHeadingElement>(null);
  const announcedStep = useRef(step);
  // A layout effect, so the focus moves together with the new title and not a moment later.
  useLayoutEffect(() => {
    if (announcedStep.current !== step) {
      announcedStep.current = step;
      headingRef.current?.focus();
    }
  }, [step]);

  if (step !== requestedStep) {
    return <Navigate to={stepPath(step)} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (current && (await form.trigger(current.fields, { shouldFocus: true }))) {
      await navigate(stepPath(step + 1));
    }
  }

  const backButton = (
    <button type="button" className={secondaryButton} onClick={() => void navigate(-1)}>
      Volver
    </button>
  );

  return (
    <>
      <title>{`${title} · ArkaFood`}</title>
      {current && <ProgresoPasos step={step} total={STEPS.length} />}
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="headline text-2xl leading-tight text-balance outline-none"
      >
        {title}
      </h1>
      {current ? (
        <FormProvider {...form}>
          <form noValidate onSubmit={(event) => void handleSubmit(event)}>
            <p className="mt-2 text-ink-soft">{current.intro}</p>
            <div className="mt-6 grid gap-6">
              <current.Campos />
            </div>
            <div className="mt-8 grid gap-3">
              <button type="submit" className={primaryButton}>
                {step === STEPS.length ? 'Ver mis metas' : 'Continuar'}
              </button>
              {step > 1 && backButton}
            </div>
          </form>
        </FormProvider>
      ) : (
        <ResumenMetas answers={profileSchema.parse(answers)} backButton={backButton} />
      )}
      {step === 1 && (
        <div className="mt-10 border-t border-line pt-6">
          <BotonCerrarSesion />
        </div>
      )}
    </>
  );
}
