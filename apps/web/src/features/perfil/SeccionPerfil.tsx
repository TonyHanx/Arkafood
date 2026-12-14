import { type ReactNode, type RefObject, useId } from 'react';

type Props = {
  title: string;
  /** Takes the focus when the section opens or closes its form, next to the notice. */
  headingRef: RefObject<HTMLHeadingElement | null>;
  notice?: string;
  children: ReactNode;
};

export function SeccionPerfil({ title, headingRef, notice, children }: Props) {
  const id = useId();

  return (
    <section aria-labelledby={id}>
      <h2 id={id} ref={headingRef} tabIndex={-1} className="headline text-xl outline-none">
        {title}
      </h2>
      <p role="status" className="font-medium">
        {notice}
      </p>
      {children}
    </section>
  );
}
