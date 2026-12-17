import { Hoja } from '../../components/Hoja';
import { useNotify } from '../../components/notices';
import { FormularioNombreComida } from './FormularioNombreComida';
import { type Meal, mealName } from './meals';
import { useSaveMeal } from './savedMeals';
import { MEAL_SAVED, SAVE_MEAL_LEAD, SAVE_MEAL_SUBMIT, SAVE_MEAL_TITLE } from './texts';

type Props = {
  date: string;
  meal: Meal;
  onClose: () => void;
};

export function HojaGuardarComida({ date, meal, onClose }: Props) {
  const notify = useNotify();
  const { mutateAsync: saveMeal } = useSaveMeal();

  async function save(name: string) {
    await saveMeal({ name, date, meal });
    notify({ message: MEAL_SAVED });
    onClose();
  }

  return (
    <Hoja title={SAVE_MEAL_TITLE} onClose={onClose}>
      <p className="mt-1 text-ink-soft">{SAVE_MEAL_LEAD}</p>
      <FormularioNombreComida
        initialName={mealName(meal)}
        submitLabel={SAVE_MEAL_SUBMIT}
        onSubmit={save}
      />
    </Hoja>
  );
}
