import { type ComponentProps, useState } from 'react';

import { CampoTexto } from './CampoTexto';

type Props = Omit<ComponentProps<typeof CampoTexto>, 'type' | 'action' | 'label'>;

export function CampoContrasena(props: Props) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <CampoTexto
      {...props}
      label="Contraseña"
      type={isVisible ? 'text' : 'password'}
      autoCapitalize="none"
      spellCheck={false}
      action={
        <button
          type="button"
          aria-label={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onClick={() => setIsVisible(!isVisible)}
          className="min-h-11 rounded-lg px-3 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          {isVisible ? 'Ocultar' : 'Mostrar'}
        </button>
      }
    />
  );
}
