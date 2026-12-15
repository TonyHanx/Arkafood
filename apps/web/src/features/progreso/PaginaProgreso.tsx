import { useToday } from '../../lib/useToday';
import { SeccionConsumo } from './SeccionConsumo';
import { SeccionPeso } from './SeccionPeso';

export function PaginaProgreso() {
  const today = useToday();

  return (
    <>
      <title>Progreso · ArkaFood</title>
      <h1 className="headline text-2xl">Progreso</h1>
      <div className="mt-6 grid gap-12 lg:grid-cols-2 lg:gap-16">
        <SeccionPeso today={today} />
        <SeccionConsumo today={today} />
      </div>
    </>
  );
}
