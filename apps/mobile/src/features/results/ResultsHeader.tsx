import { CATEGORIES, Header, pesos } from '../../components';
import { usePlan } from '../../plan';
import { useWaysBack } from './useWaysBack';
import { count } from './words';

export function ResultsHeader({ title, hasFilters = false }: { title: string; hasFilters?: boolean }) {
  const { travellers, category, budget, groupProblem } = usePlan();
  const { toChoose, toGroup } = useWaysBack();
  const limit = budget ? `, up to ${pesos(budget)}` : '';
  const people = count(travellers.length, 'person', 'people');
  return (
    <Header
      title={title}
      subtitle={category ? `${CATEGORIES[category].label}${limit} · ${people}` : undefined}
      onBack={groupProblem ? toGroup : toChoose}
      action={hasFilters ? { icon: 'tune-variant', label: 'Change filters', onPress: toChoose } : undefined}
    />
  );
}
